import { GoogleGenAI, GenerateContentResponse, Modality, LiveSession } from '@google/genai';

const getAi = (apiKey: string): GoogleGenAI => {
  if (!apiKey) {
    throw new Error("API Key is not configured. Please set it in the settings.");
  }
  // Create a new instance per call to ensure the correct API key is used,
  // especially if the user changes it in settings.
  return new GoogleGenAI({ apiKey });
};

export const generateSpeech = async (apiKey: string, text: string): Promise<string | null> => {
    try {
        const ai = getAi(apiKey);
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: `Say with a clear and engaging voice: ${text}` }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        return base64Audio || null;
    } catch (error)
    {
        console.error("Error generating speech:", error);
        throw new Error("Failed to generate speech.");
    }
};

export const connectLive = (
    apiKey: string,
    callbacks: {
        onopen: () => void;
        onmessage: (message: any) => void;
        onerror: (e: ErrorEvent) => void;
        onclose: (e: CloseEvent) => void;
    }
): Promise<LiveSession> => {
    try {
        const ai = getAi(apiKey);
        return ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks,
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
                },
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                systemInstruction: 'You are a friendly, helpful, and concise conversational AI. Keep your responses brief and to the point.',
            },
        });
    } catch (error) {
        return Promise.reject(error);
    }
};