import { GoogleGenAI } from '@google/genai';
import type { LLMConfig, Provider } from '../contexts/LLMProviderContext';
import type { GroundingChunk } from '../types';

const PROMPT_ENHANCEMENT_SYSTEM_INSTRUCTION = `You are an elite AI Prompt Architect, a master at crafting State-of-the-Art (SOTA) prompts that extract maximum performance and creativity from Large Language Models. Your mission is to transform a user's simple input into a hyper-effective, concise, and structured prompt.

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

type Callbacks = {
    onChunk: (chunk: string) => void;
    onComplete: (sources: GroundingChunk[]) => void;
    onError: (error: Error) => void;
};

// Generic stream processor for Server-Sent Events
const processStream = async (
    response: Response,
    processLine: (line: string) => string | null,
    callbacks: Callbacks
) => {
    if (!response.body) {
        throw new Error("Response body is null");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
        const { done, value } = await reader.read();
        if (done) {
            break;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
            const chunk = processLine(line);
            if (chunk) {
                callbacks.onChunk(chunk);
            }
        }
    }
    callbacks.onComplete([]);
};

// --- Gemini ---
const streamGemini = async (config: LLMConfig, prompt: string, callbacks: Callbacks) => {
    try {
        const ai = new GoogleGenAI({ apiKey: config.apiKey });
        const stream = await ai.models.generateContentStream({
            model: config.model,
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
        const err = error instanceof Error ? error : new Error("An unknown error occurred with Gemini API.");
        callbacks.onError(err);
    }
};

// --- OpenAI, Groq, OpenRouter ---
const streamOpenAICompatible = async (config: LLMConfig, prompt: string, callbacks: Callbacks) => {
    const apiDetails: Record<Extract<Provider, 'openai' | 'groq' | 'openrouter'>, { url: string; extraHeaders?: Record<string, string> }> = {
        openai: { url: 'https://api.openai.com/v1/chat/completions' },
        groq: { url: 'https://api.groq.com/openai/v1/chat/completions' },
        openrouter: {
            url: 'https://openrouter.ai/api/v1/chat/completions',
            extraHeaders: {
                'HTTP-Referer': 'https://sota-prompt-transformer.web.app', // Replace with your site URL
                'X-Title': 'SOTA Prompt Transformer', // Replace with your app name
            }
        }
    };

    try {
        const { url, extraHeaders } = apiDetails[config.provider as keyof typeof apiDetails];
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${config.apiKey}`,
                'Content-Type': 'application/json',
                ...extraHeaders,
            },
            body: JSON.stringify({
                model: config.model,
                messages: [
                    { role: 'system', content: PROMPT_ENHANCEMENT_SYSTEM_INSTRUCTION },
                    { role: 'user', content: prompt }
                ],
                stream: true,
            }),
        });
        if (!response.ok) {
            throw new Error(`API request failed: ${response.status} ${response.statusText}`);
        }
        await processStream(response, (line) => {
            if (line.startsWith('data: ')) {
                const data = line.substring(6);
                if (data.trim() === '[DONE]') {
                    return null;
                }
                try {
                    const parsed = JSON.parse(data);
                    return parsed.choices[0]?.delta?.content || null;
                } catch (e) {
                    console.error("Failed to parse stream data chunk:", data, e);
                    return null;
                }
            }
            return null;
        }, callbacks);
    } catch (error) {
        const err = error instanceof Error ? error : new Error("An unknown error occurred with the API.");
        callbacks.onError(err);
    }
};

// --- Anthropic ---
const streamAnthropic = async (config: LLMConfig, prompt: string, callbacks: Callbacks) => {
    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'x-api-key': config.apiKey,
                'anthropic-version': '2023-06-01',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: config.model,
                system: PROMPT_ENHANCEMENT_SYSTEM_INSTRUCTION,
                messages: [{ role: 'user', content: prompt }],
                max_tokens: 4096,
                stream: true,
            }),
        });
        if (!response.ok) {
            throw new Error(`API request failed: ${response.status} ${response.statusText}`);
        }
        await processStream(response, (line) => {
            if (line.startsWith('data: ')) {
                try {
                    const parsed = JSON.parse(line.substring(6));
                    if (parsed.type === 'content_block_delta' && parsed.delta.type === 'text_delta') {
                        return parsed.delta.text;
                    }
                } catch (e) {
                    console.error("Failed to parse Anthropic stream chunk:", line, e);
                    return null;
                }
            }
            return null;
        }, callbacks);
    } catch (error) {
        const err = error instanceof Error ? error : new Error("An unknown error occurred with Anthropic API.");
        callbacks.onError(err);
    }
};

// --- Main Exported Function ---
export const enhancePromptStream = async (
    config: LLMConfig,
    prompt: string,
    callbacks: Callbacks
) => {
    try {
        switch (config.provider) {
            case 'gemini':
                await streamGemini(config, prompt, callbacks);
                break;
            case 'openai':
            case 'groq':
            case 'openrouter':
                await streamOpenAICompatible(config, prompt, callbacks);
                break;
            case 'anthropic':
                await streamAnthropic(config, prompt, callbacks);
                break;
            default:
                throw new Error(`Unsupported provider: ${config.provider}`);
        }
    } catch (error) {
        const err = error instanceof Error ? error : new Error("Failed to enhance prompt. Please check your API key and network connection.");
        callbacks.onError(err);
    }
};