import Anthropic from '@anthropic-ai/sdk';
import { SYSTEM_PROMPT } from './persona.js';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY
const MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-5-5';

export async function chat(messages, extraSystem = '') {
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 400,
    system: SYSTEM_PROMPT + (extraSystem ? `\n\n${extraSystem}` : ''),
    messages,
  });
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  return text || '...I got nothing. Lucky you.';
}
