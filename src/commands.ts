import { ChannelType, SlashCommandBuilder } from 'discord.js';

export const commandBuilders = [
  new SlashCommandBuilder()
    .setName('bot')
    .setDescription('Command umum bot')
    .addSubcommand((sub) =>
      sub.setName('info').setDescription('Menampilkan info bot')
    )
    .addSubcommand((sub) =>
      sub.setName('ping').setDescription('Cek respon bot')
    ),

  new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Setup server bot')
    .addSubcommand((sub) =>
      sub.setName('start').setDescription('Mulai setup wizard')
    )
    .addSubcommand((sub) =>
      sub.setName('status').setDescription('Lihat status setup')
    )
    .addSubcommand((sub) =>
      sub.setName('reset').setDescription('Reset setup server')
    ),

  new SlashCommandBuilder()
    .setName('channel')
    .setDescription('Atur channel AI')
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Tambah channel AI')
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('remove')
        .setDescription('Hapus channel AI')
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('Lihat daftar channel AI')
    ),

  new SlashCommandBuilder()
    .setName('ai')
    .setDescription('Command AI')
    .addSubcommand((sub) =>
      sub
        .setName('draw')
        .setDescription('Generate gambar dari prompt')
        .addStringOption((o) =>
          o.setName('prompt').setDescription('Prompt gambar').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('prompt').setDescription('Lihat prompt server aktif')
    )
    .addSubcommand((sub) =>
      sub.setName('test').setDescription('Tes apakah AI aktif di server ini')
    )
];

export const commandsJson = commandBuilders.map((command) => command.toJSON());