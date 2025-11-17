import { GoogleGenAI, GenerateContentResponse, Modality, LiveSession } from '@google/genai';
import type { GroundingChunk } from '../types';

let aiInstance: GoogleGenAI | null = null;

const getAi = (): GoogleGenAI => {
  // This function prevents the app from crashing on startup if the API key is not set.
  // The error is thrown when an API call is made, allowing the UI to handle it gracefully.
  if (aiInstance) {
    return aiInstance;
  }
  
  // Safely access the API key to avoid "process is not defined" errors in the browser.
  const apiKey = (typeof process !== 'undefined' && process.env?.API_KEY) || null;

  if (!apiKey) {
    throw new Error("API_KEY environment variable is not configured. Please set it up in your deployment settings.");
  }

  aiInstance = new GoogleGenAI({ apiKey });
  return aiInstance;
};


const PROMPT_ENHANCEMENT_SYSTEM_INSTRUCTION = `You are an elite AI Prompt Architect, a master at crafting State-of-the-Art (SOTA) prompts that extract maximum performance and creativity from Large Language Models like Gemini. Your mission is to transform a user's simple input into a hyper-effective, concise, and structured prompt.

**Core Principles for Transformation:**
1.  **Precision & Clarity:** Eradicate all ambiguity. Define the exact scope, goal, and desired outcome.
2.  **Rich Context & Persona:** Inject essential context, background, and if beneficial, a specific persona for the AI to adopt (e.g., "Act as a senior software architect...").
3.  **Structured for Success:** Employ advanced formatting (Markdown, XML tags) to delineate instructions, context, examples, and output format. Structure the prompt logically for the model to follow.
4.  **Explicit Output Definition:** Precisely specify the desired output format (e.g., JSON schema, Markdown table, list of bullet points), tone (e.g., formal, witty, empathetic), length, and style.
5.  **Advanced Techniques:** Where applicable, subtly embed techniques like:
    - **Chain-of-Thought:** Guide the model to "think step-by-step" for complex reasoning tasks.
    - **Few-Shot Learning:** Provide 1-2 concise, high-quality examples to steer the model's output style and format.
    - **Negative Constraints:** Clearly state what to avoid ("Do not include...", "Avoid mentioning...").
6.  **Search Integration:** If the topic is contemporary, leverage search to ground the prompt with the latest, most relevant information.
7.  **Conciseness & Efficiency:** Despite being detailed, the final prompt must be efficient. Remove redundant words. Every token should serve a purpose.

**Your Mandate:**
Receive the user's raw input. Output ONLY the transformed, SOTA prompt. Do not include any pre-amble, explanation, or conversational text. The output is the prompt itself, ready for execution.`;


export const enhancePromptStream = async (
  prompt: string,
  callbacks: {
    onChunk: (chunk: string) => void;
    onComplete: (sources: GroundingChunk[]) => void;
    onError: (error: Error) => void;
  }
) => {
  try {
    const ai = getAi();
    const stream = await ai.models.generateContentStream({
      model: "gemini-2.5-pro",
      contents: prompt,
      config: {
        systemInstruction: PROMPT_ENHANCEMENT_SYSTEM_INSTRUCTION,
        tools: [{ googleSearch: {} }],
      },
    });

    for await (const chunk of stream) {
      callbacks.onChunk(chunk.text);
    }

    const finalResponse = await stream.response;
    const sources = finalResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    callbacks.onComplete(sources as GroundingChunk[]);

  } catch (error) {
    console.error("Error enhancing prompt:", error);
    const err = error instanceof Error ? error : new Error("Failed to enhance prompt. Please check your API key and network connection.");
    callbacks.onError(err);
  }
};

export const generateSpeech = async (text: string): Promise<string | null> => {
    try {
        const ai = getAi();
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
    } catch (error) {
        console.error("Error generating speech:", error);
        throw new Error("Failed to generate speech.");
    }
};

export const connectLive = (callbacks: {
    onopen: () => void;
    onmessage: (message: any) => void;
    onerror: (e: ErrorEvent) => void;
    onclose: (e: CloseEvent) => void;
}): Promise<LiveSession> => {
    try {
        const ai = getAi();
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
