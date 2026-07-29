import 'dotenv/config';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Message,
  type ModalSubmitInteraction
} from 'discord.js';
import Groq from 'groq-sdk';
import { aiConfig, discordConfig, env } from './config.js';
import { loadConfig, saveConfig } from './store.js';
import { logger } from './utils/logger.js';
import { buildSafeHistory, splitLongMessage, trimText } from './utils/text.js';
import {
  activeJobs,
  cooldowns,
  createCooldownKey,
  createJobKey,
  createUserKey,
  processedMessages,
  userHistory
} from './state.js';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

const groq = new Groq({ apiKey: env.groqApiKey });
let config = loadConfig();

function syncConfig() {
  saveConfig(config);
}

function isEnabledGuild(guildId: string) {
  return config.enabledGuilds.includes(guildId);
}

function isAllowedChannel(channelId: string) {
  return config.allowedChannels.includes(channelId);
}

function getGuildPrompt(guildId: string) {
  return config.guildPrompts[guildId] || aiConfig.fallbackPrompt;
}

async function replySafe(
  interaction: ChatInputCommandInteraction | ButtonInteraction | ModalSubmitInteraction,
  payload: any
) {
  if (interaction.replied || interaction.deferred) return interaction.followUp(payload);
  return interaction.reply(payload);
}

function setupButtons(guildId: string) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`setup_channel_${guildId}`)
      .setLabel('Set Channel Ini')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`setup_prompt_${guildId}`)
      .setLabel('Isi Prompt Server')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`setup_finish_${guildId}`)
      .setLabel('Selesaikan Setup')
      .setStyle(ButtonStyle.Success)
  );
}

client.once('ready', () => {
  logger.info(`Bot login sebagai ${client.user?.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      const guildId = interaction.guildId;
      if (!guildId) {
        return replySafe(interaction, {
          content: 'Command ini hanya bisa dipakai di server.',
          ephemeral: true
        });
      }

      const cmd = interaction.commandName;

      if (cmd === 'bot') {
        const sub = interaction.options.getSubcommand();

        if (sub === 'ping') {
          return replySafe(interaction, {
            content: `Pong! ${client.ws.ping}ms`
          });
        }

        if (sub === 'info') {
          const activeChannels = config.allowedChannels.length
            ? config.allowedChannels.map((id) => `<#${id}>`).join('\n')
            : 'Belum ada channel aktif';

          const embed = new EmbedBuilder()
            .setTitle('Info Bot')
            .setDescription('Bot AI server aktif dan siap dipakai.')
            .setColor('#5865F2')
            .addFields(
              { name: 'Model', value: aiConfig.model, inline: true },
              { name: 'Guild aktif', value: String(config.enabledGuilds.length), inline: true },
              { name: 'Channel AI aktif', value: String(config.allowedChannels.length), inline: true },
              { name: 'Daftar channel', value: activeChannels, inline: false }
            )
            .setTimestamp();

          return replySafe(interaction, { embeds: [embed] });
        }
      }

      if (cmd === 'setup') {
        const sub = interaction.options.getSubcommand();

        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
          return replySafe(interaction, {
            content: 'Kamu butuh izin **Manage Server** untuk setup bot.',
            ephemeral: true
          });
        }

        if (sub === 'start') {
          const embed = new EmbedBuilder()
            .setTitle('Setup Wizard')
            .setColor('#43b581')
            .setDescription(
              'Gunakan tombol di bawah ini untuk setup bot.\n\n1. Klik **Set Channel Ini**\n2. Klik **Isi Prompt Server**\n3. Klik **Selesaikan Setup**'
            )
            .setFooter({ text: 'Prompt server bisa kamu atur sendiri.' })
            .setTimestamp();

          return replySafe(interaction, {
            embeds: [embed],
            components: [setupButtons(guildId)],
            ephemeral: true
          });
        }

        if (sub === 'status') {
          const prompt = getGuildPrompt(guildId);
          const channelList = config.allowedChannels.length
            ? config.allowedChannels.map((id) => `<#${id}>`).join('\n')
            : 'Belum ada channel';

          const embed = new EmbedBuilder()
            .setTitle('Status Setup')
            .setColor('#5865F2')
            .addFields(
              { name: 'Guild aktif', value: isEnabledGuild(guildId) ? 'Ya' : 'Belum', inline: true },
              { name: 'Prompt server', value: trimText(prompt, 800), inline: false },
              { name: 'Channel AI', value: channelList, inline: false }
            )
            .setTimestamp();

          return replySafe(interaction, { embeds: [embed], ephemeral: true });
        }

        if (sub === 'reset') {
          config.enabledGuilds = config.enabledGuilds.filter((id) => id !== guildId);
          config.allowedChannels = config.allowedChannels.filter((id) => id !== interaction.channelId);
          delete config.guildPrompts[guildId];
          syncConfig();

          return replySafe(interaction, {
            content: 'Setup server berhasil direset.',
            ephemeral: true
          });
        }
      }

      if (cmd === 'channel') {
        if (!isEnabledGuild(guildId)) {
          return replySafe(interaction, {
            content: 'Server ini belum di-setup. Jalankan `/setup start` dulu.',
            ephemeral: true
          });
        }

        const sub = interaction.options.getSubcommand();

        if (sub === 'list') {
          const items = config.allowedChannels.length
            ? config.allowedChannels.map((id, i) => `${i + 1}. <#${id}>`).join('\n')
            : 'Belum ada channel aktif.';

          return replySafe(interaction, {
            content: `**Daftar Channel AI**\n${items}`,
            ephemeral: true
          });
        }

        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
          return replySafe(interaction, {
            content: 'Kamu butuh izin **Manage Channels**.',
            ephemeral: true
          });
        }

        const channel = interaction.options.getChannel('channel') || interaction.channel;

        if (!channel || channel.type !== ChannelType.GuildText) {
          return replySafe(interaction, {
            content: 'Pilih text channel biasa.',
            ephemeral: true
          });
        }

        const channelId = String(channel.id);

        if (sub === 'add') {
          if (!config.allowedChannels.includes(channelId)) {
            config.allowedChannels.push(channelId);
            syncConfig();
          }

          return replySafe(interaction, {
            content: `Channel <#${channelId}> ditambahkan ke daftar AI.`,
            ephemeral: true
          });
        }

        if (sub === 'remove') {
          config.allowedChannels = config.allowedChannels.filter((id) => id !== channelId);
          syncConfig();

          return replySafe(interaction, {
            content: `Channel <#${channelId}> dihapus dari daftar AI.`,
            ephemeral: true
          });
        }
      }

      if (cmd === 'ai') {
        if (!isEnabledGuild(guildId)) {
          return replySafe(interaction, {
            content: 'Server ini belum di-setup. Jalankan `/setup start` dulu.',
            ephemeral: true
          });
        }

        const sub = interaction.options.getSubcommand();

        if (sub === 'prompt') {
          const prompt = getGuildPrompt(guildId);

          return replySafe(interaction, {
            content: `**Prompt server aktif:**\n${trimText(prompt, 1800)}`,
            ephemeral: true
          });
        }

        if (sub === 'test') {
          return replySafe(interaction, {
            content: `AI aktif di server ini.\nGuild aktif: **${isEnabledGuild(guildId) ? 'Ya' : 'Tidak'}**\nChannel ini diizinkan: **${isAllowedChannel(interaction.channelId) ? 'Ya' : 'Tidak'}**`,
            ephemeral: true
          });
        }

        if (sub === 'draw') {
          if (!isAllowedChannel(interaction.channelId)) {
            return replySafe(interaction, {
              content: 'Channel ini belum masuk daftar AI.',
              ephemeral: true
            });
          }

          const prompt = trimText(interaction.options.getString('prompt', true), 500);
          const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true`;

          const embed = new EmbedBuilder()
            .setTitle('Hasil AI Image')
            .setDescription(`Prompt: ${prompt}`)
            .setImage(imageUrl)
            .setColor('#0099ff')
            .setTimestamp();

          return replySafe(interaction, { embeds: [embed] });
        }
      }
    }

    if (interaction.isButton()) {
      const customId = interaction.customId;
      if (!customId.startsWith('setup_')) return;

      const parts = customId.split('_');
      const action = parts[1];
      const guildId = parts.slice(2).join('_');

      if (!interaction.guildId || interaction.guildId !== guildId) {
        return replySafe(interaction, {
          content: 'Tombol setup ini bukan untuk server ini.',
          ephemeral: true
        });
      }

      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
        return replySafe(interaction, {
          content: 'Kamu butuh izin **Manage Server** untuk memakai tombol setup ini.',
          ephemeral: true
        });
      }

      if (action === 'channel') {
        const channel = interaction.channel;

        if (!channel || channel.type !== ChannelType.GuildText) {
          return replySafe(interaction, {
            content: 'Setup channel hanya bisa dilakukan di text channel biasa.',
            ephemeral: true
          });
        }

        if (!config.allowedChannels.includes(channel.id)) {
          config.allowedChannels.push(channel.id);
        }
        syncConfig();

        return replySafe(interaction, {
          content: `Channel <#${channel.id}> berhasil dijadikan channel AI.`,
          ephemeral: true
        });
      }

      if (action === 'prompt') {
        const modal = new ModalBuilder()
          .setCustomId(`setup_prompt_modal_${guildId}`)
          .setTitle('Setup - Prompt Server');

        const input = new TextInputBuilder()
          .setCustomId('server_prompt')
          .setLabel('Masukkan prompt server kamu')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMinLength(20)
          .setMaxLength(4000)
          .setPlaceholder('Contoh: Kamu adalah asisten server komunitas kami...');

        const row = new ActionRowBuilder<TextInputBuilder>().addComponents(input);
        modal.addComponents(row);

        return interaction.showModal(modal);
      }

      if (action === 'finish') {
        if (!config.enabledGuilds.includes(guildId)) {
          config.enabledGuilds.push(guildId);
        }
        syncConfig();

        const embed = new EmbedBuilder()
          .setTitle('Setup Selesai')
          .setColor('#43b581')
          .setDescription('Server berhasil diaktifkan.')
          .addFields(
            { name: 'Guild', value: guildId, inline: true },
            {
              name: 'Prompt Server',
              value: config.guildPrompts[guildId] ? 'Sudah diisi' : 'Belum diisi',
              inline: true
            }
          )
          .setTimestamp();

        return replySafe(interaction, { embeds: [embed], ephemeral: true });
      }
    }

    if (interaction.isModalSubmit()) {
      if (!interaction.customId.startsWith('setup_prompt_modal_')) return;

      const guildId = interaction.customId.replace('setup_prompt_modal_', '');
      const prompt = trimText(interaction.fields.getTextInputValue('server_prompt'), 4000);

      config.guildPrompts[guildId] = prompt;
      syncConfig();

      return replySafe(interaction, {
        content: 'Prompt server berhasil disimpan. Lanjut klik **Selesaikan Setup**.',
        ephemeral: true
      });
    }
  } catch (error) {
    logger.error('ERROR INTERACTION:', error);

    if (interaction.isRepliable()) {
      if (interaction.replied || interaction.deferred) {
        return interaction.followUp({
          content: 'Terjadi error saat memproses interaction.',
          ephemeral: true
        });
      }

      return interaction.reply({
        content: 'Terjadi error saat memproses interaction.',
        ephemeral: true
      });
    }
  }
});

client.on('messageCreate', async (message: Message) => {
  try {
    if (message.author.bot || !message.guild) return;
    if (!isEnabledGuild(message.guild.id) || !isAllowedChannel(message.channel.id)) return;

    const content = trimText(message.content, discordConfig.maxUserMessageLength);
    if (!content) return;

    const userKey = createUserKey(message.guild.id, message.author.id);
    const jobKey = createJobKey(message.guild.id, message.channel.id, message.author.id, message.id);
    const cooldownKey = createCooldownKey(message.guild.id, message.channel.id, message.author.id);

    if (processedMessages.has(message.id) || activeJobs.has(jobKey) || cooldowns.has(cooldownKey)) return;

    processedMessages.set(message.id, Date.now());
    activeJobs.add(jobKey);
    cooldowns.set(cooldownKey, Date.now() + discordConfig.cooldown);

    setTimeout(() => processedMessages.delete(message.id), 15000);
    setTimeout(() => cooldowns.delete(cooldownKey), discordConfig.cooldown);

    const systemPrompt = getGuildPrompt(message.guild.id);
    const history = buildSafeHistory(userHistory.get(userKey) || [], discordConfig.maxHistory, 5000);

    await message.channel.sendTyping();

    const aiPromise = groq.chat.completions.create({
      model: aiConfig.model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content }
      ],
      temperature: 0.7,
      max_completion_tokens: 900
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('GROQ_TIMEOUT')), discordConfig.groqTimeout)
    );

    const completion = (await Promise.race([aiPromise, timeoutPromise])) as any;
    const reply = trimText(completion?.choices?.[0]?.message?.content, discordConfig.maxAiReplyLength);

    if (!reply) {
      return message.reply('AI tidak memberi jawaban yang valid.');
    }

    const parts = splitLongMessage(reply);
    await message.reply(parts[0]);

    for (const part of parts.slice(1)) {
      if ('send' in message.channel) {
        await message.channel.send(part);
      } else {
        await message.reply(part);
      }
    }

    userHistory.set(
      userKey,
      buildSafeHistory(
        [...history, { role: 'user', content }, { role: 'assistant', content: reply }],
        discordConfig.maxHistory,
        5000
      )
    );
  } catch (error: any) {
    logger.error('ERROR MESSAGE:', error);

    if (error?.message === 'GROQ_TIMEOUT') {
      await message.reply('AI terlalu lama merespon. Coba lagi sebentar.');
    } else if (error?.status === 429) {
      await message.reply('Kena rate limit. Coba lagi nanti.');
    } else if (error?.status === 401) {
      await message.reply('API key Groq tidak valid.');
    } else {
      await message.reply('Terjadi error saat memproses pesan.');
    }
  } finally {
    activeJobs.delete(
      createJobKey(message.guild?.id ?? '', message.channel.id, message.author.id, message.id)
    );
  }
});

process.on('unhandledRejection', (error) => logger.error('UNHANDLED REJECTION:', error));
process.on('uncaughtException', (error) => logger.error('UNCAUGHT EXCEPTION:', error));

void client.login(env.discordToken);