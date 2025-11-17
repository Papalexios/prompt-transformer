import React, { createContext, useState, useEffect, useContext, ReactNode, useMemo, useCallback } from 'react';

export type Provider = 'gemini' | 'openai' | 'anthropic' | 'groq' | 'openrouter';

export interface LLMConfig {
  provider: Provider;
  apiKey: string;
  model: string;
}

interface LLMProviderContextType {
  config: LLMConfig;
  setConfig: (config: LLMConfig) => void;
  clearConfig: () => void;
}

const LLMProviderContext = createContext<LLMProviderContextType | undefined>(undefined);

const STORAGE_KEY = 'sota-llm-config';

const defaultConfig: LLMConfig = {
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-2.5-pro'
};

export const LLMProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [config, setConfigState] = useState<LLMConfig>(() => {
    try {
      const storedConfig = localStorage.getItem(STORAGE_KEY);
      return storedConfig ? JSON.parse(storedConfig) : defaultConfig;
    } catch (error) {
      console.error("Failed to parse LLM config from localStorage", error);
      localStorage.removeItem(STORAGE_KEY);
      return defaultConfig;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (error) {
      console.error("Failed to save LLM config to localStorage", error);
    }
  }, [config]);
  
  const setConfig = useCallback((newConfig: LLMConfig) => {
    setConfigState(newConfig);
  }, []);

  const clearConfig = useCallback(() => {
    setConfigState(defaultConfig);
    localStorage.removeItem(STORAGE_KEY);
  }, []);


  const value = useMemo(() => ({ config, setConfig, clearConfig }), [config, setConfig, clearConfig]);

  return (
    <LLMProviderContext.Provider value={value}>
      {children}
    </LLMProviderContext.Provider>
  );
};

export const useLLMProvider = (): LLMProviderContextType => {
  const context = useContext(LLMProviderContext);
  if (context === undefined) {
    throw new Error('useLLMProvider must be used within a LLMProvider');
  }
  return context;
};