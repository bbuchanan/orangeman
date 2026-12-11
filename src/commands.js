import { SlashCommandBuilder } from 'discord.js';
import { repos } from './github.js';

const withRepo = (b) => (repos.length > 1
  ? b.addStringOption((o) => o.setName('repo').setDescription('Which repo (default: first)')
      .addChoices(...repos.slice(0, 25).map((r) => ({ name: r, value: r }))))
  : b);

const github = !!process.env.GITHUB_TOKEN && repos.length > 0;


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
  new SlashCommandBuilder().setName('remember').setDescription('Teach RoastBot a fact or inside joke about the group')
    .addStringOption((o) => o.setName('fact').setDescription('e.g. Dave is terrified of geese').setRequired(true).setMaxLength(300))
    .addUserOption((o) => o.setName('about').setDescription('Who is it about? (optional)')),
  new SlashCommandBuilder().setName('lore').setDescription('Show everything RoastBot has been taught'),
  new SlashCommandBuilder().setName('forgetlore').setDescription('Delete a lore entry')
    .addIntegerOption((o) => o.setName('id').setDescription('Entry number from /lore').setRequired(true)),
  new SlashCommandBuilder().setName('chaos').setDescription('How often RoastBot butts in uninvited, in this channel')
    .addStringOption((o) => o.setName('level').setDescription('Chaos level').setRequired(true)
      .addChoices(...['off', 'low', 'medium', 'high'].map((v) => ({ name: v, value: v })))),
  new SlashCommandBuilder().setName('impersonate').setDescription('Parody impression of anyone: a celebrity, a character, or a friend here')
    .addStringOption((o) => o.setName('who').setDescription('e.g. Donald Trump, Gordon Ramsay, or a friend\'s name').setRequired(true).setMaxLength(60))
    .addStringOption((o) => o.setName('prompt').setDescription('What should they talk about?').setRequired(true).setMaxLength(300)),
  new SlashCommandBuilder().setName('forgetme').setDescription('Wipe the messages RoastBot has stored to mimic YOUR style'),
  new SlashCommandBuilder().setName('forget').setDescription('Wipe RoastBot\'s memory of this channel'),
  ...(github ? [
    withRepo(new SlashCommandBuilder().setName('issue').setDescription('File a GitHub issue from a rough description')
      .addStringOption((o) => o.setName('description').setDescription('What is wrong / what do you want?').setRequired(true))),
    withRepo(new SlashCommandBuilder().setName('issues').setDescription('List open GitHub issues')),
    withRepo(new SlashCommandBuilder().setName('review').setDescription('Get an AI code review of a pull request')
      .addIntegerOption((o) => o.setName('number').setDescription('PR number').setRequired(true).setMinValue(1))),
    withRepo(new SlashCommandBuilder().setName('prs').setDescription('List open pull requests')),
  ] : []),
].map((c) => c.toJSON());
