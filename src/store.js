// Tiny JSON-file store for lore + per-channel chaos settings. Lives in ./data (git-ignored).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.env.DATA_DIR || 'data';
const file = join(dir, 'state.json');
let state = { nextId: 1, lore: [], chaos: {}, watch: {} };
try { state = { ...state, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { /* first run */ }

function save() {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(state, null, 2));
}

export const MAX_LORE = 60;
export const MAX_LORE_CHARS = 300;

export function addLore(text, by) {
  if (state.lore.length >= MAX_LORE) throw new Error('lore full');
  const entry = { id: state.nextId++, text: text.slice(0, MAX_LORE_CHARS), by, at: new Date().toISOString() };
  state.lore.push(entry);
  save();
  return entry;
}
export function removeLore(id) {
  const before = state.lore.length;
  state.lore = state.lore.filter((e) => e.id !== id);
  if (state.lore.length === before) return false;
  save();
  return true;
}
export const listLore = () => state.lore;
export const loreText = () => state.lore.map((e) => `- ${e.text}`).join('\n');

export const getChaos = (channelId) => state.chaos[channelId];
export function setChaos(channelId, level) { state.chaos[channelId] = level; save(); }

// Per-repo watcher cursor: { sha, releaseId } so restarts never re-announce old pushes.
export const getWatch = (repo) => state.watch?.[repo];
export function setWatch(repo, cursor) {
  state.watch = { ...(state.watch ?? {}), [repo]: cursor };
  save();
}
