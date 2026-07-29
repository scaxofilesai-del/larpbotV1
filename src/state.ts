import type { HistoryItem } from './types.js';

export const processedMessages = new Map<string, number>();
export const activeJobs = new Set<string>();
export const cooldowns = new Map<string, number>();
export const userHistory = new Map<string, HistoryItem[]>();

export function createUserKey(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}

export function createJobKey(guildId: string, channelId: string, userId: string, messageId: string): string {
  return `${guildId}:${channelId}:${userId}:${messageId}`;
}

export function createCooldownKey(guildId: string, channelId: string, userId: string): string {
  return `${guildId}:${channelId}:${userId}`;
}
