import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classical, completeWorks } from '../parent-pwa/saucer-classical.js';
import { Midi } from '../parent-pwa/vendor/tonejs-midi-2.0.28.js';

const read = path => readFileSync(new URL('../parent-pwa/' + path, import.meta.url));
const shell = read('sw.js').toString();
const credits = read('missions/README.md') + read('missions/CREDITS.md');
const keys = new Set();
let seconds = 0;
for (const [key, , , , edition] of classical) {
  assert(!keys.has(key), key);
  keys.add(key);
  assert(shell.includes('./missions/' + key + '.mid'), key);
  assert(credits.includes('id=' + edition + ')'), key);
  const bytes = read('missions/' + key + '.mid');
  assert(bytes.length <= 2_000_000, key);
  const midi = new Midi(new Uint8Array(bytes));
  const notes = midi.tracks.flatMap(track => track.notes);
  assert(notes.length && notes.length <= 50000 && notes.every(n => Number.isFinite(n.time + n.duration)), key);
  seconds += midi.duration;
}
const ids = new Set();
for (const [name, list] of completeWorks) {
  const id = list[0] + '-' + list.length;
  assert(!ids.has(id) && list.length > 1 && list.every(k => keys.has(k)), name);
  ids.add(id);
}
console.log(keys.size, 'tracks,', Math.round(seconds / 60), 'minutes,', ids.size, 'playlists');
