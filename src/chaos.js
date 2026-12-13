import { MessageFlags } from 'discord.js';
// Random, unprompted interjections. Cheap gating first, AI call only when an event fires.
import { getChaos } from './store.js';

export const LEVELS = { off: 0, low: 0.015, medium: 0.04, high: 0.1 };
const DEFAULT_LEVEL = process.env.CHAOS_DEFAULT || 'medium';
const COOLDOWN_MS = Number(process.env.CHAOS_COOLDOWN_MS || 5 * 60 * 1000);
const DAILY_AI_CAP = Number(process.env.CHAOS_DAILY_CAP || 40);
const EMOJI = ['💀', '🤡', '👀', '😬', '🔥', '🍆', '🫡', '🤨'];

const INTERJECT = `You are butting into the conversation uninvited, like the drunk friend at a party who has opinions.
React to the most recent message(s) with a crude, profane, hilarious interjection. 1-2 sentences, under 250 characters.
Don't introduce yourself or explain that you're interrupting.
If the recent chat is serious (someone is sad, sick, grieving or in a real conflict), reply with exactly SKIP.`;

export function createChaos({ chat, getHistory, remember, deepThought }) {
  const lastFired = new Map(); // channelId -> ms
  let day = '', aiToday = 0;

  return async function maybeChaos(msg) {
    const level = getChaos(msg.channelId) ?? DEFAULT_LEVEL;
    const chance = LEVELS[level] ?? 0;
    if (!chance || msg.content.trim().length < 10) return;
    if (Date.now() - (lastFired.get(msg.channelId) ?? 0) < COOLDOWN_MS) return;
    if (Math.random() >= chance) return;
    lastFired.set(msg.channelId, Date.now());

    const today = new Date().toISOString().slice(0, 10);
    if (day !== today) { day = today; aiToday = 0; }

    let roll = Math.random();
    if (aiToday >= DAILY_AI_CAP && roll >= 0.5) roll = 0; // over budget: emoji only
    try {
      if (roll < 0.3) {
        await msg.react(EMOJI[Math.floor(Math.random() * EMOJI.length)]);
      } else if (roll < 0.5) {
        await msg.channel.send({ content: `> ${deepThought()}`, allowedMentions: { parse: [] }, flags: MessageFlags.SuppressEmbeds });
      } else {
        aiToday++;
        const reply = await chat(getHistory(msg.channelId), INTERJECT);
        if (/^skip\b/i.test(reply)) return;
        remember(msg.channelId, 'assistant', reply);
        const out = { content: reply.slice(0, 1900), allowedMentions: { parse: [] }, flags: MessageFlags.SuppressEmbeds };
        if (Math.random() < 0.5) await msg.reply(out); else await msg.channel.send(out);
      }
    } catch (err) {
      console.error('chaos event failed:', err.message); // e.g. missing Add Reactions permission
    }
  };
}
