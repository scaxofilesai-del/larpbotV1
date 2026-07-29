import 'dotenv/config';

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  return trimmed;
}

function required(name: string): string {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} belum diisi`);

  const value = stripQuotes(raw);
  if (!value) throw new Error(`${name} belum diisi`);

  return value;
}

export const env = {
  discordToken: required('DISCORD_TOKEN'),
  groqApiKey: required('GROQ_API_KEY'),
  clientId: required('CLIENT_ID'),
  guildIds: required('GUILD_IDS')
    .split(',')
    .map((id) => stripQuotes(id).trim())
    .filter(Boolean)
};

export const discordConfig = {
  cooldown: 5000,
  maxHistory: 5,
  maxUserMessageLength: 1200,
  maxAiReplyLength: 5000,
  groqTimeout: 30000
};

export const aiConfig = {
  model: 'llama-3.3-70b-versatile',
  fallbackPrompt: `Kamu adalah asisten pribadi yang berbicara dalam Bahasa Indonesia.
- Jawab jelas, natural, akurat, dan langsung ke inti.
- Jangan mengarang fakta.
- Jika konteks kurang jelas, minta klarifikasi singkat.
- Jika ditanya hal teknis, berikan solusi runtut dan praktis.`
};
