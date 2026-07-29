export interface BotConfigFile {
  enabledGuilds: string[];
  allowedChannels: string[];
  guildPrompts: Record<string, string>;
}

export interface HistoryItem {
  role: 'user' | 'assistant';
  content: string;
}
