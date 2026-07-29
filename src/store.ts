import fs from 'node:fs';
import path from 'node:path';
import type { BotConfigFile } from './types.js';
import { logger } from './utils/logger.js';

const CONFIG_FILE = path.join(process.cwd(), 'bot-config.json');

export function ensureConfigFile(): void {
  if (!fs.existsSync(CONFIG_FILE)) {
    fs.writeFileSync(
      CONFIG_FILE,
      JSON.stringify({ enabledGuilds: [], allowedChannels: [], guildPrompts: {} }, null, 2),
      'utf8'
    );
  }
}

export function loadConfig(): BotConfigFile {
  try {
    ensureConfigFile();
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    const clean = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
    const data = JSON.parse(clean) as BotConfigFile;

    return {
      enabledGuilds: Array.isArray(data.enabledGuilds) ? [...new Set(data.enabledGuilds.map(String))] : [],
      allowedChannels: Array.isArray(data.allowedChannels) ? [...new Set(data.allowedChannels.map(String))] : [],
      guildPrompts: data.guildPrompts && typeof data.guildPrompts === 'object' ? data.guildPrompts : {}
    };
  } catch (error) {
    logger.error('Gagal membaca bot-config.json:', error);
    return { enabledGuilds: [], allowedChannels: [], guildPrompts: {} };
  }
}

export function saveConfig(config: BotConfigFile): boolean {
  try {
    const safe: BotConfigFile = {
      enabledGuilds: [...new Set((config.enabledGuilds || []).map(String))],
      allowedChannels: [...new Set((config.allowedChannels || []).map(String))],
      guildPrompts: config.guildPrompts || {}
    };

    fs.writeFileSync(CONFIG_FILE, JSON.stringify(safe, null, 2), 'utf8');
    return true;
  } catch (error) {
    logger.error('Gagal menyimpan bot-config.json:', error);
    return false;
  }
}
