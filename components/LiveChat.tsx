import React, { useRef, useEffect } from 'react';
import { useLiveChat } from '../hooks/useLiveChat';
import { MicrophoneIcon, StopIcon } from './Icons';

export const LiveChat: React.FC = () => {
  const { 
    isConnecting, 
    isActive, 
    isMicAllowed, 
    error, 
    transcript, 
    start, 
    stop 
  } = useLiveChat();
  
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  return (
    <div className="flex flex-col items-center justify-center h-full">
      <div className="w-full max-w-2xl bg-white dark:bg-[#111] rounded-2xl shadow-2xl shadow-blue-500/10 p-6 md:p-8 border border-slate-200 dark:border-white/10">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-blue-500">Live Conversation</h2>
          <p className="text-slate-600 dark:text-gray-400">Speak with Gemini in real-time.</p>
        </div>

        <div className="mb-6 flex justify-center">
            {!isActive ? (
                <button
                    onClick={start}
                    disabled={isConnecting}
                    className={`flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-green-500 to-teal-500 text-white font-bold rounded-full text-lg hover:from-green-600 hover:to-teal-600 disabled:from-gray-500 disabled:to-gray-600 dark:disabled:from-gray-600 dark:disabled:to-gray-700 disabled:cursor-wait transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-black focus:ring-green-500 ${!isConnecting && 'animate-pulse-green'}`}
                >
                    {isConnecting ? (
                    <>
                        <div className="w-6 h-6 border-t-2 border-b-2 border-white rounded-full animate-spin"></div>
                        <span>Connecting...</span>
                    </>
                    ) : (
                    <>
                        <MicrophoneIcon className="w-6 h-6" />
                        <span>Start Conversation</span>
                    </>
                    )}
                </button>
            ) : (
                <button
                    onClick={stop}
                    className="flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-red-500 to-pink-500 text-white font-bold rounded-full text-lg hover:from-red-600 hover:to-pink-600 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-black focus:ring-red-500"
                >
                    <StopIcon className="w-6 h-6" />
                    <span>Stop Conversation</span>
                </button>
            )}
        </div>
        
        {isActive && (
          <div className="flex items-center justify-center gap-2 text-green-500 dark:text-green-400 mb-4 animate-fade-in">
            <div className="w-2.5 h-2.5 bg-green-500 dark:bg-green-400 rounded-full animate-pulse"></div>
            <span>Listening...</span>
          </div>
        )}

        {error && <div className="p-4 bg-red-100 dark:bg-red-900/50 border border-red-300 dark:border-red-700 text-red-800 dark:text-red-300 rounded-lg text-center mb-4">{error}</div>}
        {isMicAllowed === false && !error && <div className="p-4 bg-yellow-100 dark:bg-yellow-900/50 border border-yellow-300 dark:border-yellow-700 text-yellow-800 dark:text-yellow-300 rounded-lg text-center mb-4">Microphone access is required for Live Chat.</div>}

        <div className="h-72 bg-slate-100 dark:bg-black/50 rounded-lg p-4 overflow-y-auto space-y-4 border border-slate-200 dark:border-white/10">
          {transcript.length === 0 && (
            <div className="flex h-full items-center justify-center">
                <p className="text-slate-500 dark:text-gray-500 text-center">{isActive ? 'Start speaking...' : 'Conversation will appear here.'}</p>
            </div>
          )}
          {transcript.map((entry, index) => (
            <div key={index} className={`flex flex-col animate-fade-in ${entry.speaker === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[80%] p-3 px-4 rounded-2xl ${entry.speaker === 'user' ? 'bg-gradient-to-br from-purple-600 to-blue-600 text-white rounded-br-none' : 'bg-slate-200 dark:bg-gray-800 text-slate-800 dark:text-gray-200 rounded-bl-none'}`}>
                <p>{entry.text}</p>
              </div>
            </div>
          ))}
          <div ref={transcriptEndRef} />
        </div>
      </div>
    </div>
  );
};