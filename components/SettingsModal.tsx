import React, { useState, useEffect, ChangeEvent } from 'react';
import { useLLMProvider, LLMConfig, Provider } from '../contexts/LLMProviderContext';
import { EyeIcon, EyeOffIcon, LinkIcon } from './Icons';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const providerDetails: Record<Provider, { name: string; models: string[]; getApiKeyUrl: string; }> = {
    gemini: {
        name: "Google Gemini",
        models: ["gemini-2.5-pro", "gemini-2.5-flash"],
        getApiKeyUrl: "https://ai.google.dev/"
    },
    openai: {
        name: "OpenAI",
        models: ["gpt-4o", "gpt-4-turbo", "gpt-3.5-turbo"],
        getApiKeyUrl: "https://platform.openai.com/api-keys"
    },
    anthropic: {
        name: "Anthropic",
        models: ["claude-3-5-sonnet-20240620", "claude-3-opus-20240229", "claude-3-haiku-20240307"],
        getApiKeyUrl: "https://console.anthropic.com/"
    },
    groq: {
        name: "Groq",
        models: ["llama3-70b-8192", "llama3-8b-8192", "mixtral-8x7b-32768", "gemma-7b-it"],
        getApiKeyUrl: "https://console.groq.com/keys"
    },
    openrouter: {
        name: "OpenRouter",
        models: ["google/gemini-pro", "openai/gpt-4o", "anthropic/claude-3.5-sonnet"],
        getApiKeyUrl: "https://openrouter.ai/keys"
    }
};

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
    const { config, setConfig, clearConfig } = useLLMProvider();
    const [localConfig, setLocalConfig] = useState<LLMConfig>(config);
    const [showApiKey, setShowApiKey] = useState(false);

    useEffect(() => {
        setLocalConfig(config);
    }, [config, isOpen]);
    
    if (!isOpen) return null;

    const handleProviderChange = (e: ChangeEvent<HTMLSelectElement>) => {
        const newProvider = e.target.value as Provider;
        const isNewProviderCustom = newProvider === 'openrouter' || newProvider === 'groq';
        setLocalConfig({
            ...localConfig,
            provider: newProvider,
            // If switching to a provider with custom models, clear the model field to prompt user input.
            // Otherwise, default to the first model in the predefined list.
            model: isNewProviderCustom ? '' : providerDetails[newProvider].models[0]
        });
    };

    const handleSave = () => {
        setConfig(localConfig);
        onClose();
    };
    
    const handleDisconnect = () => {
        if(window.confirm("Are you sure you want to disconnect? This will remove your stored API key.")) {
            clearConfig();
            onClose();
        }
    };

    const isCustomModelProvider = localConfig.provider === 'openrouter' || localConfig.provider === 'groq';

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
            <div className="relative bg-white dark:bg-[#111] w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 p-6 md:p-8" onClick={e => e.stopPropagation()}>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">API Provider Settings</h2>

                <div className="space-y-6">
                    <div>
                        <label htmlFor="provider" className="block text-sm font-medium text-slate-700 dark:text-gray-300 mb-1">AI Provider</label>
                        <select
                            id="provider"
                            value={localConfig.provider}
                            onChange={handleProviderChange}
                            className="w-full p-2 bg-slate-100 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-lg focus:ring-2 focus:ring-purple-500 focus:outline-none"
                        >
                            {Object.entries(providerDetails).map(([key, { name }]) => (
                                <option key={key} value={key}>{name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label htmlFor="apiKey" className="block text-sm font-medium text-slate-700 dark:text-gray-300 mb-1">API Key</label>
                        <div className="relative">
                            <input
                                id="apiKey"
                                type={showApiKey ? 'text' : 'password'}
                                value={localConfig.apiKey}
                                onChange={e => setLocalConfig({ ...localConfig, apiKey: e.target.value })}
                                placeholder={`Your ${providerDetails[localConfig.provider].name} API Key`}
                                className="w-full p-2 pr-10 bg-slate-100 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-lg focus:ring-2 focus:ring-purple-500 focus:outline-none"
                            />
                            <button
                                onClick={() => setShowApiKey(!showApiKey)}
                                className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200"
                                aria-label={showApiKey ? "Hide API key" : "Show API key"}
                            >
                                {showApiKey ? <EyeOffIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                            </button>
                        </div>
                        <a href={providerDetails[localConfig.provider].getApiKeyUrl} target="_blank" rel="noopener noreferrer" className="mt-1.5 text-xs text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1">
                            <LinkIcon className="w-3 h-3" />
                            Get your API key here
                        </a>
                    </div>
                    
                    <div>
                        <label htmlFor="model" className="block text-sm font-medium text-slate-700 dark:text-gray-300 mb-1">Model</label>
                        {isCustomModelProvider ? (
                            <>
                                <input
                                    id="model"
                                    type="text"
                                    value={localConfig.model}
                                    onChange={e => setLocalConfig({ ...localConfig, model: e.target.value })}
                                    placeholder="e.g., meta-llama/llama-3-70b-instruct"
                                    className="w-full p-2 bg-slate-100 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-lg focus:ring-2 focus:ring-purple-500 focus:outline-none"
                                />
                                <p className="mt-1.5 text-xs text-slate-500 dark:text-gray-500">
                                    Enter any model identifier supported by {providerDetails[localConfig.provider].name}.
                                </p>
                            </>
                        ) : (
                            <select
                                id="model"
                                value={localConfig.model}
                                onChange={e => setLocalConfig({ ...localConfig, model: e.target.value })}
                                className="w-full p-2 bg-slate-100 dark:bg-black/50 border border-slate-300 dark:border-white/10 rounded-lg focus:ring-2 focus:ring-purple-500 focus:outline-none"
                            >
                                {providerDetails[localConfig.provider].models.map(model => (
                                    <option key={model} value={model}>{model}</option>
                                ))}
                            </select>
                        )}
                         <p className="mt-1.5 text-xs text-slate-500 dark:text-gray-500">
                           Note: Advanced features like Live Chat and Text-to-Speech currently only support Gemini models.
                        </p>
                    </div>
                </div>

                <div className="mt-8 flex justify-between items-center">
                    <button
                        onClick={handleDisconnect}
                        className="px-4 py-2 text-sm text-red-700 dark:text-red-300 bg-red-100 dark:bg-red-900/50 rounded-lg hover:bg-red-200 dark:hover:bg-red-900/80 transition-colors"
                    >
                        Disconnect
                    </button>
                    <div className="flex gap-2">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-semibold text-slate-800 dark:text-gray-200 bg-slate-200 dark:bg-slate-700/60 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600/60 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            className="px-6 py-2 text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-pink-600 rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all transform hover:scale-105"
                        >
                            Save Settings
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsModal;