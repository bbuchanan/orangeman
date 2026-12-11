// Remembers each person's recent messages (RAM only, wiped on restart) so /impersonate can mimic their style.
const MAX_SAMPLES = 40;
const samples = new Map(); // userId -> string[]

export function recordVoice(userId, content) {
  const text = content.replace(/<@!?&?\d+>/g, '').replace(/https?:\/\/\S+/g, '').trim();
  if (text.length < 4 || text.startsWith('/')) return;
  const list = samples.get(userId) ?? [];
  list.push(text.slice(0, 300));
  if (list.length > MAX_SAMPLES) list.shift();
  samples.set(userId, list);
}
export const getVoice = (userId) => samples.get(userId) ?? [];
export const clearVoice = (userId) => samples.delete(userId);
