
export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
  maps?: {
    uri: string;
    title: string;
  };
}

export interface PromptHistoryEntry {
  id: string;
  userInput: string;
  enhancedPrompt: string;
  sources?: GroundingChunk[];
  timestamp: number;
}
