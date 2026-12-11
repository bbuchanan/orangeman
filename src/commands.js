import { SlashCommandBuilder } from 'discord.js';

export const commands = [
  new SlashCommandBuilder()
    .setName('roast')
    .setDescription('Roast someone (or yourself)')
    .addUserOption((o) => o.setName('target').setDescription('Who to roast (default: you)')),
  new SlashCommandBuilder()
    .setName('ask')
    .setDescription('Ask RoastBot anything')
    .addStringOption((o) => o.setName('question').setDescription('Your question').setRequired(true)),
  new SlashCommandBuilder()
    .setName('verdict')
    .setDescription('Settle a debate with a ruling')
    .addStringOption((o) => o.setName('debate').setDescription('What are you arguing about?').setRequired(true)),
  new SlashCommandBuilder().setName('deep').setDescription('A random deep thought'),
  new SlashCommandBuilder().setName('forget').setDescription('Wipe RoastBot\'s memory of this channel'),
].map((c) => c.toJSON());
