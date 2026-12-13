import { Client, GatewayIntentBits, MessageFlags, Partials } from 'discord.js';
import { chat } from './ai.js';
import { deepThought } from './deep.js';
import { handleGithubCommand, handleButton } from './githubCommands.js';
import { addLore, removeLore, listLore, setChaos, MAX_LORE } from './store.js';
import { createChaos, LEVELS } from './chaos.js';
import { recordVoice, clearVoice } from './voices.js';
import { impersonate } from './impersonate.js';
import { startWatcher } from './watcher.js';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // privileged: enable in the Developer Portal
  ],
  partials: [Partials.Channel],
});

// --- per-channel short-term memory -------------------------------------
const HISTORY_LIMIT = 20;
const history = new Map(); // channelId -> [{role, content}]

function remember(channelId, role, content) {
  const h = history.get(channelId) ?? [];
  const last = h[h.length - 1];
  if (last && last.role === role) last.content += `\n${content}`; // API needs alternating roles
  else h.push({ role, content });
  while (h.length > HISTORY_LIMIT) h.shift();
  if (h[0]?.role === 'assistant') h.shift();
  history.set(channelId, h);
}

// --- simple per-user cooldown to protect your API bill -----------------
const COOLDOWN_MS = Number(process.env.COOLDOWN_MS || 4000);
const lastUse = new Map();
function onCooldown(userId) {
  const now = Date.now();
  if (now - (lastUse.get(userId) ?? 0) < COOLDOWN_MS) return true;
  lastUse.set(userId, now);
  return false;
}

const maybeChaos = createChaos({
  chat,
  getHistory: (id) => history.get(id) ?? [],
  remember,
  deepThought,
});

const clip = (s) => (s.length > 1900 ? s.slice(0, 1897) + '...' : s);
const fallback = 'My brain just buffered. Try again, genius.';

client.once('clientReady', (c) => {
  console.log(`Logged in as ${c.user.tag}`);
  startWatcher(c);
});

// @mention or reply-to-bot -> respond in conversation
client.on('messageCreate', async (msg) => {
  if (msg.author.bot || !msg.guild) return;
  recordVoice(msg.author.id, msg.content);
  const mentioned = msg.mentions.has(client.user, { ignoreEveryone: true, ignoreRoles: true });
  const isReplyToBot = msg.reference && (await msg.fetchReference().catch(() => null))?.author?.id === client.user.id;
  if (!mentioned && !isReplyToBot) {
    // Not addressed to us: keep it as context, and maybe butt in on our own.
    if (msg.content.trim()) remember(msg.channelId, 'user', `${msg.member?.displayName ?? msg.author.username}: ${msg.content}`);
    return maybeChaos(msg);
  }
  if (onCooldown(msg.author.id)) return;

  const text = msg.content.replaceAll(`<@${client.user.id}>`, '').trim() || '(says nothing)';
  remember(msg.channelId, 'user', `${msg.member?.displayName ?? msg.author.username}: ${text}`);

  try {
    await msg.channel.sendTyping();
    const reply = await chat(history.get(msg.channelId));
    remember(msg.channelId, 'assistant', reply);
    await msg.reply({ content: clip(reply), allowedMentions: { repliedUser: false, parse: [] }, flags: MessageFlags.SuppressEmbeds });
  } catch (err) {
    console.error(err);
    await msg.reply(fallback).catch(() => {});
  }
});

// slash commands
const GH_COMMANDS = new Set(['issue', 'issues', 'prs', 'review']);
const DEV_CHANNEL = process.env.DEV_CHANNEL_ID; // optional: restrict GitHub commands to one channel

client.on('interactionCreate', async (i) => {
  if (i.isButton()) return handleButton(i).catch((e) => console.error(e));
  if (!i.isChatInputCommand()) return;
  if (GH_COMMANDS.has(i.commandName)) {
    if (DEV_CHANNEL && i.channelId !== DEV_CHANNEL) {
      return i.reply({ content: `GitHub commands only work in <#${DEV_CHANNEL}>.`, ephemeral: true });
    }
    if (onCooldown(i.user.id)) return i.reply({ content: 'Slow down, champ.', ephemeral: true });
    return handleGithubCommand(i).catch((e) => {
      console.error(e);
      (i.deferred ? i.editReply('GitHub or the AI choked. Check the logs.') : i.reply('Something broke.')).catch(() => {});
    });
  }
  if (i.commandName === 'forget') {
    history.delete(i.channelId);
    return i.reply('Memory wiped. I still remember who you are, though.');
  }
  if (i.commandName === 'remember') {
    const about = i.options.getUser('about');
    const aboutName = about ? ((await i.guild?.members.fetch(about.id).catch(() => null))?.displayName ?? about.username) : null;
    const fact = i.options.getString('fact');
    try {
      const e = addLore(aboutName ? `About ${aboutName}: ${fact}` : fact, i.user.id);
      return i.reply({ content: `Noted (#${e.id}). I will absolutely use this against you.`, allowedMentions: { parse: [] }, flags: MessageFlags.SuppressEmbeds });
    } catch {
      return i.reply({ content: `Lore is full (${MAX_LORE} max). Use /forgetlore to make room.`, ephemeral: true });
    }
  }
  if (i.commandName === 'lore') {
    const l = listLore();
    const text = l.length ? l.map((e) => `**${e.id}.** ${e.text}`).join('\n') : 'Nothing yet. Use /remember.';
    return i.reply({ content: clip(text), allowedMentions: { parse: [] }, flags: MessageFlags.SuppressEmbeds });
  }
  if (i.commandName === 'forgetlore') {
    return i.reply(removeLore(i.options.getInteger('id')) ? 'Gone. Plausible deniability restored.' : 'No lore with that number.');
  }
  if (i.commandName === 'chaos') {
    const level = i.options.getString('level');
    if (!(level in LEVELS)) return i.reply({ content: 'Bad level.', ephemeral: true });
    setChaos(i.channelId, level);
    return i.reply(level === 'off' ? 'Fine. I will behave in this channel.' : `Chaos set to **${level}** in this channel.`);
  }
  if (i.commandName === 'forgetme') {
    clearVoice(i.user.id);
    return i.reply({ content: 'Wiped everything I had stored about how you talk.', ephemeral: true });
  }
  if (i.commandName === 'impersonate') {
    if (onCooldown(i.user.id)) return i.reply({ content: 'Slow down, champ.', ephemeral: true });
    return impersonate(i).catch((e) => {
      console.error(e);
      (i.deferred ? i.editReply('The impression fell flat. Try again.') : i.reply('Something broke.')).catch(() => {});
    });
  }
  if (i.commandName === 'deep') return i.reply({ content: `> ${deepThought()}`, allowedMentions: { parse: [] }, flags: MessageFlags.SuppressEmbeds });
  if (onCooldown(i.user.id)) return i.reply({ content: 'Slow down, champ.', ephemeral: true });

  await i.deferReply();
  try {
    let prompt;
    if (i.commandName === 'roast') {
      const t = i.options.getUser('target') ?? i.user;
      const member = await i.guild?.members.fetch(t.id).catch(() => null);
      const name = member?.displayName ?? t.username;
      prompt = `${i.member?.displayName ?? i.user.username} wants you to roast ${name}. Give one sharp, funny roast of ${name}. Use only what you know from the chat history, otherwise be creative and keep it lighthearted.`;
    } else if (i.commandName === 'ask') {
      prompt = `${i.member?.displayName ?? i.user.username} asks: ${i.options.getString('question')}`;
    } else if (i.commandName === 'verdict') {
      prompt = `Settle this debate with a decisive, funny ruling. Pick a side. Debate: ${i.options.getString('debate')}`;
    }
    const base = [...(history.get(i.channelId) ?? [])];
    const msgs = base.length && base[base.length - 1].role === 'user'
      ? [...base.slice(0, -1), { role: 'user', content: `${base[base.length - 1].content}\n${prompt}` }]
      : [...base, { role: 'user', content: prompt }];
    const reply = await chat(msgs);
    await i.editReply({ content: clip(reply), allowedMentions: { parse: [] }, flags: MessageFlags.SuppressEmbeds });
  } catch (err) {
    console.error(err);
    await i.editReply(fallback).catch(() => {});
  }
});

process.on('unhandledRejection', (e) => console.error('unhandledRejection', e));
client.login(process.env.DISCORD_TOKEN);
