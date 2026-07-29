import type { HistoryItem } from '../types.js';

export function sanitizeContent(text: unknown): string {
  if (!text) return '';
  return String(text).replace(/\u0000/g, '').replace(/\r/g, ' ').replace(/\t/g, ' ').trim();
}

export function trimText(text: unknown, max = 1500): string {
  return sanitizeContent(text).slice(0, max);
}

export function splitLongMessage(text: string, limit = 1900): string[] {
  const parts: string[] = [];
  let remaining = text;

  while (remaining.length > limit) {
    let cut = remaining.lastIndexOf('\n', limit);
    if (cut < limit / 2) cut = remaining.lastIndexOf(' ', limit);
    if (cut < limit / 2) cut = limit;
    parts.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }

  if (remaining) parts.push(remaining);
  return parts;
}

export function buildSafeHistory(
  history: HistoryItem[],
  maxPairs = 5,
  maxChars = 5000
): HistoryItem[] {
  const clean = (history || [])
    .filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string')
    .map((item) => ({ role: item.role, content: trimText(item.content, 900) }))
    .slice(-(maxPairs * 2)) as HistoryItem[];

  let total = 0;
  const result: HistoryItem[] = [];

  for (let i = clean.length - 1; i >= 0; i--) {
    total += clean[i].content.length;
    if (total > maxChars) break;
    result.unshift(clean[i]);
  }

  return result;
}
