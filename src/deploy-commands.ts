import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { commandsJson } from './commands.js';
import { env } from './config.js';

const rest = new REST({ version: '10' }).setToken(env.discordToken);

async function main(): Promise<void> {
  try {
    for (const guildId of env.guildIds) {
      await rest.put(Routes.applicationGuildCommands(env.clientId, guildId), {
        body: commandsJson
      });
      console.log(`Command terpasang di guild ${guildId}`);
    }

    console.log('Semua guild berhasil dipasang command.');
  } catch (error) {
    console.error('Gagal deploy command:', error);
  }
}

void main();
