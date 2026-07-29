import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { env } from './config.js';

const rest = new REST({ version: '10' }).setToken(env.discordToken);

async function main(): Promise<void> {
  try {
    for (const guildId of env.guildIds) {
      await rest.put(
        Routes.applicationGuildCommands(env.clientId, guildId),
        { body: [] }
      );
      console.log(`Guild commands dihapus untuk ${guildId}`);
    }

    await rest.put(
      Routes.applicationCommands(env.clientId),
      { body: [] }
    );
    console.log('Global commands dihapus');
  } catch (error) {
    console.error('Gagal clear command:', error);
  }
}

void main();
