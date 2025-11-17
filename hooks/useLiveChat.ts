import { useState, useRef, useCallback, useEffect } from 'react';
import type { LiveSession } from '@google/genai';
import { connectLive } from '../services/geminiService';
import { createBlob, decode, decodeAudioData } from '../utils/audioUtils';
import { useLLMProvider } from '../contexts/LLMProviderContext';

interface TranscriptionEntry {
  speaker: 'user' | 'model';
  text: string;
}

export const useLiveChat = () => {
  const { config } = useLLMProvider();
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [isMicAllowed, setIsMicAllowed] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptionEntry[]>([]);

  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

  const currentInputTranscription = useRef<string>('');
  const currentOutputTranscription = useRef<string>('');
  
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const cleanup = useCallback(() => {
    setIsActive(false);

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(console.error);
    }
    if(outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed'){
        outputAudioContextRef.current.close().catch(console.error);
    }
     audioSourcesRef.current.forEach(source => source.stop());
     audioSourcesRef.current.clear();

    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(session => session.close()).catch(console.error);
      sessionPromiseRef.current = null;
    }
  }, []);

  const start = useCallback(async () => {
    if (!config.apiKey) {
        setError('API Key is not configured. Please add it in the settings.');
        return;
    }
    if (config.provider !== 'gemini') {
        setError('Live Chat currently only supports Gemini. Please select a Gemini provider in the settings.');
        return;
    }


    setIsConnecting(true);
    setError(null);
    setTranscript([]);
    currentInputTranscription.current = '';
    currentOutputTranscription.current = '';

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      setIsMicAllowed(true);

      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      nextStartTimeRef.current = 0;


      sessionPromiseRef.current = connectLive(config.apiKey, {
        onopen: () => {
          setIsConnecting(false);
          setIsActive(true);

          const source = audioContextRef.current!.createMediaStreamSource(stream);
          scriptProcessorRef.current = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
          
          scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
            const pcmBlob = createBlob(inputData);
            if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then((session) => {
                    session.sendRealtimeInput({ media: pcmBlob });
                }).catch(e => console.error("Error sending realtime input", e));
            }
          };

          source.connect(scriptProcessorRef.current);
          scriptProcessorRef.current.connect(audioContextRef.current!.destination);
        },
        onmessage: async (message) => {
          // Handle transcriptions
          if (message.serverContent?.inputTranscription) {
            currentInputTranscription.current += message.serverContent.inputTranscription.text;
          }
          if (message.serverContent?.outputTranscription) {
            currentOutputTranscription.current += message.serverContent.outputTranscription.text;
          }
          if (message.serverContent?.turnComplete) {
            const fullInput = currentInputTranscription.current.trim();
            const fullOutput = currentOutputTranscription.current.trim();
            
            setTranscript(prev => {
                const newTranscript = [...prev];
                if (fullInput) newTranscript.push({ speaker: 'user', text: fullInput });
                if (fullOutput) newTranscript.push({ speaker: 'model', text: fullOutput });
                return newTranscript;
            });

            currentInputTranscription.current = '';
            currentOutputTranscription.current = '';
          }
          
          // Handle audio
          const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
          if (base64Audio && outputAudioContextRef.current) {
              const oac = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, oac.currentTime);
              
              const audioBuffer = await decodeAudioData(decode(base64Audio), oac, 24000, 1);
              const source = oac.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(oac.destination);
              
              source.addEventListener('ended', () => {
                  audioSourcesRef.current.delete(source);
              });
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              audioSourcesRef.current.add(source);
          }
        },
        onerror: (e) => {
          console.error('Live session error:', e);
          setError('A connection error occurred.');
          cleanup();
        },
        onclose: () => {
          cleanup();
        },
      });
    } catch (err) {
      console.error('Error starting live session:', err);
      if((err as Error).name === 'NotAllowedError'){
          setError('Microphone permission denied. Please allow microphone access in your browser settings.');
          setIsMicAllowed(false);
      } else if (err instanceof Error) {
        setError(err.message || 'Failed to start the session. Please check your API key and try again.');
      } else {
        setError('Failed to start the session. Please try again.');
      }
      setIsConnecting(false);
    }
  }, [cleanup, config]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    isConnecting,
    isActive,
    isMicAllowed,
    error,
    transcript,
    start,
    stop: cleanup,
  };
};