import { useState, useRef, useCallback, useEffect } from 'react';

// FIX: Add type definitions for the Web Speech API which are not included in standard DOM typings.
// This resolves errors related to SpeechRecognition, SpeechRecognitionEvent, and SpeechRecognitionErrorEvent.
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
  start(): void;
  stop(): void;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

type SpeechRecognitionErrorCode =
  | 'no-speech'
  | 'aborted'
  | 'audio-capture'
  | 'network'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'bad-grammar'
  | 'language-not-supported';

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: SpeechRecognitionErrorCode;
  readonly message: string;
}

declare global {
  interface Window {
    SpeechRecognition: { new (): SpeechRecognition };
    webkitSpeechRecognition: { new (): SpeechRecognition };
  }
}

// The API is prefixed in some browsers (e.g., webkitSpeechRecognition in Chrome)
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

interface UseSpeechRecognitionProps {
    onResult: (transcript: string) => void;
}

export const useSpeechRecognition = ({ onResult }: UseSpeechRecognitionProps) => {
    const [isRecording, setIsRecording] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const recognitionRef = useRef<SpeechRecognition | null>(null);
    const isSupported = !!SpeechRecognition;

    useEffect(() => {
        if (!isSupported) {
            setError("Speech recognition is not supported by your browser.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true; // Keep listening even after a pause
        recognition.interimResults = true; // Get results as they are being processed
        recognition.lang = 'en-US';

        recognition.onresult = (event: SpeechRecognitionEvent) => {
            let finalTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                }
            }
            if (finalTranscript.trim()) {
                onResult(finalTranscript.trim() + ' '); // Provide the new chunk of final text
            }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
            console.error('Speech recognition error', event.error);
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                setError("Microphone access was denied. Please allow it in your browser settings.");
            } else {
                setError(`An error occurred: ${event.error}`);
            }
            setIsRecording(false);
        };
        
        recognition.onend = () => {
            setIsRecording(false); // Sync state when recognition ends for any reason
        };

        recognitionRef.current = recognition;

        // Cleanup: stop recognition when the component unmounts
        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
        };
    }, [isSupported, onResult]);
    
    const startRecording = useCallback(() => {
        if (isSupported && recognitionRef.current && !isRecording) {
            try {
                recognitionRef.current.start();
                setIsRecording(true);
                setError(null);
            } catch (e) {
                console.error("Could not start speech recognition", e);
                setError("Could not start recording. Please try again.");
            }
        }
    }, [isSupported, isRecording]);

    const stopRecording = useCallback(() => {
        if (isSupported && recognitionRef.current && isRecording) {
            recognitionRef.current.stop();
            // onend will set isRecording to false
        }
    }, [isSupported, isRecording]);

    return {
        isRecording,
        error,
        isSupported,
        startRecording,
        stopRecording,
    };
};
