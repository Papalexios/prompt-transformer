import React, { useState, useCallback, useReducer, useEffect } from 'react';
import { enhancePromptStream } from '../services/llmService';
import { generateSpeech } from '../services/geminiService';
import { decode, decodeAudioData } from '../utils/audioUtils';
import { SparklesIcon, CopyIcon, VolumeUpIcon, CheckIcon, LinkIcon, MicrophoneIcon, TrashIcon, BrainCircuitIcon, GlobeIcon, AudioWaveIcon } from './Icons';
import type { GroundingChunk, PromptHistoryEntry } from '../types';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { usePromptHistory } from '../hooks/usePromptHistory';
import { useLLMProvider } from '../contexts/LLMProviderContext';
import { parse } from 'marked';
import DOMPurify from 'dompurify';


type State = {
  status: 'idle' | 'loading' | 'streaming' | 'success' | 'error';
  enhancedPrompt: string;
  sources: GroundingChunk[];
  error: string | null;
};

type Action =
  | { type: 'START_TRANSFORM' }
  | { type: 'STREAM_CHUNK'; payload: string }
  | { type: 'STREAM_COMPLETE'; payload: GroundingChunk[] }
  | { type: 'SET_ERROR'; payload: string }
  | { type: 'RESET' }
  | { type: 'LOAD_FROM_HISTORY'; payload: { enhancedPrompt: string; sources?: GroundingChunk[] } };

const initialState: State = {
  status: 'idle',
  enhancedPrompt: '',
  sources: [],
  error: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'START_TRANSFORM':
      return {
        ...initialState,
        status: 'loading',
      };
    case 'STREAM_CHUNK':
      return {
        ...state,
        status: 'streaming',
        enhancedPrompt: state.enhancedPrompt + action.payload,
      };
    case 'STREAM_COMPLETE':
      return {
        ...state,
        status: 'success',
        sources: action.payload,
      };
    case 'SET_ERROR':
      return {
        ...state,
        status: 'error',
        error: action.payload,
      };
    case 'RESET':
      return initialState;
    case 'LOAD_FROM_HISTORY':
      return {
        ...initialState,
        status: 'success',
        enhancedPrompt: action.payload.enhancedPrompt,
        sources: action.payload.sources || [],
      };
    default:
      return state;
  }
}

export const PromptOptimizer: React.FC = () => {
  const [userInput, setUserInput] = useState<string>('');
  const [state, dispatch] = useReducer(reducer, initialState);
  const { config } = useLLMProvider();
  const { status, enhancedPrompt, sources, error: apiError } = state;
  const { history, addHistoryEntry, clearHistory, removeHistoryEntry } = usePromptHistory();

  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const {
    isRecording,
    error: speechError,
    isSupported,
    startRecording,
    stopRecording,
  } = useSpeechRecognition({
    onResult: (result) => {
      setUserInput((prev) => prev + result);
    },
  });

  const isLoading = status === 'loading' || status === 'streaming';

  const handleTransform = useCallback(async () => {
    if (!userInput.trim() || !config.apiKey) {
        if (!config.apiKey) {
            dispatch({ type: 'SET_ERROR', payload: 'API Key is not configured. Please add it in the settings.' });
        }
        return;
    };

    // Capture current input to ensure history matches what was sent
    const currentInput = userInput;
    // Accumulate the prompt locally to save to history upon completion
    let currentEnhancedPrompt = '';

    dispatch({ type: 'START_TRANSFORM' });
    setIsCopied(false);

    await enhancePromptStream(config, userInput, {
      onChunk: (chunk) => {
        currentEnhancedPrompt += chunk;
        dispatch({ type: 'STREAM_CHUNK', payload: chunk });
      },
      onComplete: (newSources) => {
        dispatch({ type: 'STREAM_COMPLETE', payload: newSources });
        if (currentInput.trim() && currentEnhancedPrompt.trim()) {
            addHistoryEntry({ 
                userInput: currentInput, 
                enhancedPrompt: currentEnhancedPrompt,
                sources: newSources 
            });
        }
      },
      onError: (err) => {
        dispatch({ type: 'SET_ERROR', payload: err.message || 'An unknown error occurred.' });
      },
    });
  }, [userInput, config, addHistoryEntry]);
  
  const handleMicClick = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleCopyToClipboard = useCallback(() => {
    if (!enhancedPrompt) return;
    navigator.clipboard.writeText(enhancedPrompt);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  }, [enhancedPrompt]);

  const handleSpeak = useCallback(async () => {
    if (!enhancedPrompt || isSpeaking || !config.apiKey) return;
    
    // Text-to-speech currently only supports Gemini
    if (config.provider !== 'gemini') {
        dispatch({ type: 'SET_ERROR', payload: `Text-to-speech currently only supports Gemini. Please select a Gemini model in the settings.` });
        return;
    }

    setIsSpeaking(true);
    try {
      const base64Audio = await generateSpeech(config.apiKey, enhancedPrompt);
      if (base64Audio) {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const decodedBytes = decode(base64Audio);
        const audioBuffer = await decodeAudioData(decodedBytes, audioContext, 24000, 1);
        const source = audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContext.destination);
        source.start();
        source.onended = () => setIsSpeaking(false);
      } else {
          setIsSpeaking(false);
      }
    } catch (err) {
      console.error("Speech generation failed:", err);
      dispatch({ type: 'SET_ERROR', payload: "Could not generate audio for this prompt." });
      setIsSpeaking(false);
    }
  }, [enhancedPrompt, isSpeaking, config]);
  
  const handleSelectHistory = (entry: PromptHistoryEntry) => {
      setUserInput(entry.userInput);
      dispatch({ 
          type: 'LOAD_FROM_HISTORY', 
          payload: { 
              enhancedPrompt: entry.enhancedPrompt,
              sources: entry.sources 
          } 
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderEnhancedPrompt = () => {
    const rawHtml = parse(enhancedPrompt + (status === 'streaming' ? ' ❚' : ''));
    const sanitizedHtml = DOMPurify.sanitize(rawHtml as string);
    return { __html: sanitizedHtml };
  };

  return (
    <div className="flex flex-col gap-8 max-w-4xl mx-auto w-full">
      <div className="p-6 md:p-8 bg-white dark:bg-[#111] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl shadow-purple-500/10 animate-fade-in">
        <h2 className="text-center text-3xl font-bold mb-6 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500">
          Transform Simple Ideas into SOTA Prompts
        </h2>
        <p className="text-center text-lg text-slate-600 dark:text-gray-400 mb-8 max-w-3xl mx-auto">
          SOTA Prompt Transformer bridges the gap between your ideas and exceptional AI-generated content. It transforms simple thoughts into powerful, State-of-the-Art (SOTA) prompts, ensuring you get the best possible results from your chosen AI provider.
        </p>
        <div className="grid md:grid-cols-3 gap-6 text-center">
          <div className="bg-slate-100 dark:bg-black/50 p-6 rounded-lg border border-slate-200 dark:border-white/10">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-gradient-to-br from-purple-600 to-blue-600 rounded-full">
                <BrainCircuitIcon className="w-8 h-8 text-white" />
              </div>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">SOTA Transformation</h3>
            <p className="text-slate-600 dark:text-gray-400 text-sm">
              Our AI Prompt Architect analyzes your input and rebuilds it into a highly-detailed, structured prompt using advanced techniques like few-shot learning and chain-of-thought.
            </p>
          </div>
          <div className="bg-slate-100 dark:bg-black/50 p-6 rounded-lg border border-slate-200 dark:border-white/10">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-gradient-to-br from-green-500 to-teal-500 rounded-full">
                <GlobeIcon className="w-8 h-8 text-white" />
              </div>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Live Search Grounding</h3>
            <p className="text-slate-600 dark:text-gray-400 text-sm">
              For contemporary topics, your prompts are automatically enriched with the latest information from Google Search, guaranteeing timely, accurate, and relevant AI responses.
            </p>
          </div>
          <div className="bg-slate-100 dark:bg-black/50 p-6 rounded-lg border border-slate-200 dark:border-white/10">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-gradient-to-br from-pink-500 to-red-500 rounded-full">
                <AudioWaveIcon className="w-8 h-8 text-white" />
              </div>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Advanced Voice Suite</h3>
            <p className="text-slate-600 dark:text-gray-400 text-sm">
              From hands-free voice-to-text input to text-to-speech output for reviewing prompts and a full-duplex live conversation mode, we offer a complete audio experience.
            </p>
          </div>
        </div>
      </div>

      <div className="relative p-6 md:p-8 bg-white dark:bg-[#111] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl shadow-purple-500/10">
        <h2 className="text-2xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">1. Enter Your Idea</h2>
        <div className="relative">
          <textarea
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder={
              isRecording 
                ? "Listening..." 
                : "e.g., 'a blog post about remote work trends' or speak your idea"
            }
            className={`w-full h-32 p-4 pr-14 bg-slate-100 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-lg focus:ring-2 focus:ring-purple-500 focus:outline-none transition-all duration-200 text-slate-900 dark:text-gray-200 placeholder-slate-500 dark:placeholder-gray-500 resize-none ${isRecording ? 'border-red-500 ring-2 ring-red-500/50' : ''}`}
            disabled={isLoading}
          />
          {isSupported && (
             <button
              onClick={handleMicClick}
              disabled={isLoading}
              className={`absolute bottom-3 right-3 p-2 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-black/50 focus:ring-purple-500 disabled:opacity-50 ${
                isRecording
                  ? 'bg-red-600 text-white animate-pulse'
                  : 'bg-slate-200 dark:bg-gray-700/80 text-slate-700 dark:text-gray-300 hover:bg-slate-300 dark:hover:bg-gray-600/80'
              }`}
              aria-label={isRecording ? 'Stop recording' : 'Start recording'}
            >
              <MicrophoneIcon className="w-6 h-6" />
            </button>
          )}
        </div>
        {speechError && <p className="text-red-600 dark:text-red-400 text-sm mt-2">{speechError}</p>}
        {!isSupported && <p className="text-yellow-600 dark:text-yellow-400 text-sm mt-2">Voice input is not supported by your browser.</p>}

        <button
          onClick={handleTransform}
          disabled={isLoading || !userInput.trim() || !config.apiKey}
          className="mt-4 w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold rounded-lg hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:bg-gradient-to-r disabled:from-gray-500 disabled:to-gray-600 dark:disabled:from-gray-600 dark:disabled:to-gray-700 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-black focus:ring-purple-500"
        >
          {status === 'loading' || status === 'streaming' ? (
            <>
              <div className="w-5 h-5 border-t-2 border-b-2 border-white rounded-full animate-spin"></div>
              <span>{status === 'loading' ? 'Initializing...' : 'Transforming...'}</span>
            </>
          ) : (
            <>
              <SparklesIcon className="w-6 h-6" />
              <span>Transform Prompt</span>
            </>
          )}
        </button>
      </div>

      {apiError && <div className="p-4 bg-red-100 dark:bg-red-900/50 border border-red-300 dark:border-red-700 text-red-800 dark:text-red-300 rounded-lg">{apiError}</div>}

      {(isLoading || enhancedPrompt) && (
        <div className="p-6 md:p-8 bg-white dark:bg-[#111] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl shadow-green-500/10 animate-fade-in">
          <h2 className="text-2xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-blue-500">2. SOTA Enhanced Prompt</h2>
          {status === 'loading' && !enhancedPrompt ? (
            <div className="space-y-3 pt-4">
              <div className="h-4 bg-slate-200 dark:bg-gray-700/50 rounded w-3/4 animate-pulse"></div>
              <div className="h-4 bg-slate-200 dark:bg-gray-700/50 rounded w-full animate-pulse"></div>
              <div className="h-4 bg-slate-200 dark:bg-gray-700/50 rounded w-5/6 animate-pulse"></div>
            </div>
          ) : (
            <>
              <div className="relative">
                <div 
                  className="prose prose-sm sm:prose-base dark:prose-invert max-w-none p-6 bg-slate-50 dark:bg-black/50 border border-slate-200 dark:border-white/10 rounded-lg text-slate-800 dark:text-gray-200 max-h-[32rem] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-400 dark:scrollbar-thumb-slate-600"
                  dangerouslySetInnerHTML={renderEnhancedPrompt()}
                />
                <div className="absolute top-3 right-3 flex gap-2">
                  <button onClick={handleSpeak} disabled={isSpeaking || status !== 'success' || config.provider !== 'gemini'} className="p-2 bg-slate-200/80 dark:bg-gray-800/80 rounded-md hover:bg-slate-300/80 dark:hover:bg-gray-700/80 disabled:opacity-50 transition-colors z-10" aria-label="Read prompt aloud">
                    <VolumeUpIcon className="w-5 h-5 text-slate-700 dark:text-gray-300" />
                  </button>
                  <button onClick={handleCopyToClipboard} disabled={status !== 'success'} className="p-2 bg-slate-200/80 dark:bg-gray-800/80 rounded-md hover:bg-slate-300/80 dark:hover:bg-gray-700/80 disabled:opacity-50 transition-colors z-10" aria-label="Copy prompt">
                    {isCopied ? <CheckIcon className="w-5 h-5 text-green-500" /> : <CopyIcon className="w-5 h-5 text-slate-700 dark:text-gray-300" />}
                  </button>
                </div>
              </div>
              {(sources.length > 0 && config.provider === 'gemini') && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2 text-slate-600 dark:text-gray-400"><LinkIcon className="w-5 h-5" /> Grounding Sources</h3>
                  <ul className="space-y-2">
                    {sources.map((source, index) => (
                      <li key={index}>
                        <a href={source.web?.uri} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 hover:underline transition-colors group">
                          {source.web?.title || source.web?.uri}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
      
      {history.length > 0 && (
        <div className="p-6 md:p-8 bg-white dark:bg-[#111] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl shadow-purple-500/10 animate-fade-in">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">History</h2>
                <button 
                    onClick={() => {
                        if (window.confirm("Are you sure you want to clear your prompt history? This action cannot be undone.")) {
                            clearHistory();
                        }
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 border border-red-300/50 dark:border-red-700/50 rounded-lg hover:bg-red-200/70 dark:hover:bg-red-900/80 transition-colors focus:outline-none focus:ring-2 focus:ring-red-600"
                    aria-label="Clear all history"
                >
                    <TrashIcon className="w-4 h-4" />
                    <span>Clear All</span>
                </button>
            </div>
            <ul className="space-y-2 max-h-72 overflow-y-auto pr-2">
                {history.map(entry => (
                    <li key={entry.id} className="group relative bg-slate-100 dark:bg-black/50 hover:bg-slate-200/70 dark:hover:bg-white/10 rounded-lg transition-colors">
                        <button
                            onClick={() => handleSelectHistory(entry)}
                            className="w-full text-left p-3 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-purple-500 rounded-lg"
                        >
                            <div className="flex justify-between items-start pr-8">
                                <p className="text-slate-800 dark:text-gray-200 truncate font-medium flex-1">{entry.userInput}</p>
                                {entry.sources && entry.sources.length > 0 && (
                                    <span className="ml-2 text-purple-500 flex-shrink-0" title="Has grounded sources">
                                        <LinkIcon className="w-4 h-4" />
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-gray-500 mt-1">{new Date(entry.timestamp).toLocaleString()}</p>
                        </button>
                        <button
                            onClick={() => removeHistoryEntry(entry.id)}
                            className="absolute top-1/2 -translate-y-1/2 right-2 p-1.5 rounded-full text-slate-500 dark:text-gray-500 hover:bg-red-200/50 dark:hover:bg-red-900/50 hover:text-red-700 dark:hover:text-red-300 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-red-600"
                            aria-label="Delete entry"
                        >
                            <TrashIcon className="w-4 h-4" />
                        </button>
                    </li>
                ))}
            </ul>
        </div>
      )}
    </div>
  );
};