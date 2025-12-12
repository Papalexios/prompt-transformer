
import { useState, useEffect, useCallback } from 'react';
import type { PromptHistoryEntry } from '../types';

const STORAGE_KEY = 'sota-prompt-history';
const MAX_HISTORY_ITEMS = 50;

export const usePromptHistory = () => {
    const [history, setHistory] = useState<PromptHistoryEntry[]>(() => {
        try {
            const storedHistory = localStorage.getItem(STORAGE_KEY);
            return storedHistory ? JSON.parse(storedHistory) : [];
        } catch (error) {
            console.error("Failed to parse history from localStorage", error);
            // In case of error, clear corrupted storage
            localStorage.removeItem(STORAGE_KEY);
            return [];
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
        } catch (error) {
            console.error("Failed to save history to localStorage", error);
        }
    }, [history]);

    const addHistoryEntry = useCallback((entryData: Omit<PromptHistoryEntry, 'id' | 'timestamp'>) => {
        const newEntry: PromptHistoryEntry = {
            id: new Date().toISOString() + Math.random().toString(36).substring(2, 9),
            timestamp: Date.now(),
            ...entryData,
        };
        
        setHistory(prev => {
            // Avoid adding duplicate of the most recent entry
            if(prev[0]?.userInput === entryData.userInput && prev[0]?.enhancedPrompt === entryData.enhancedPrompt) {
                return prev;
            }
            return [newEntry, ...prev].slice(0, MAX_HISTORY_ITEMS);
        });
    }, []);

    const removeHistoryEntry = useCallback((id: string) => {
        setHistory(prev => prev.filter(entry => entry.id !== id));
    }, []);

    const clearHistory = useCallback(() => {
        setHistory([]);
    }, []);

    return { history, addHistoryEntry, removeHistoryEntry, clearHistory };
};
