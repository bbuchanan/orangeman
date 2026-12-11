import { readFileSync } from 'node:fs';

const file = new URL('./deep-thoughts.txt', import.meta.url);
const thoughts = readFileSync(file, 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
  .map((l) => l.replace(/^#\d+:\s*/, ''));

// Shuffle-bag: every thought appears once before any repeats.
let bag = [];
export function deepThought() {
  if (!bag.length) {
    bag = [...thoughts];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop();
}
export const deepCount = thoughts.length;
