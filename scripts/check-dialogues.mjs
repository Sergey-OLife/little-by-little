import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { courseWords } from '../dist/data/course-words.mjs';
import { dialogues } from '../dist/data/dialogues.mjs';

const builder = fileURLToPath(new URL('./build-dialogues.mjs', import.meta.url));
execFileSync(process.execPath, [builder, '--check']);

const normal = value => value.replaceAll('’', "'").toLowerCase();
const vocabulary = new Set(courseWords.filter(card => card.rank <= 2000).map(card => normal(card.word)));
const functionalWords = new Set('a an and as at but by for from if in of on or that the to with'.split(' '));
const exceptions = new Set();
const ids = new Set();
const expectedClips = new Set();
const directory = new URL('../dist/assets/audio-beta/dialogue/', import.meta.url);

assert.equal(dialogues.length, 20, 'Expected twenty dialogues');
for (const { id, title, turns } of dialogues) {
  assert.match(id, /^[a-z]+-\d{2}$/u);
  assert(!ids.has(id), 'Duplicate dialogue: ' + id);
  ids.add(id);
  assert(title?.trim(), 'Untitled dialogue: ' + id);
  assert(turns.length >= 3 && turns.length <= 6, 'Expected 3–6 turns: ' + id);
  for (const [index, { en, ru, analysis, audio }] of turns.entries()) {
    const name = `${id}-${index + 1}.mp3`;
    assert.equal(audio, 'assets/audio-beta/dialogue/' + name);
    expectedClips.add(name);
    assert([en, ru, analysis].every(value => value?.trim()), 'Empty turn field: ' + name);
    assert(!/\p{Script=Latin}/u.test(ru + analysis), 'Latin characters in Russian fields: ' + name);
    assert.match(en, /^[a-zA-Z'’ ,.!?]+$/u, 'Unexpected character in ' + name);
    const words = normal(en).match(/[a-z]+(?:'[a-z]+)*/gu) ?? [];
    assert(words.length >= 3 && words.length <= 14, 'Expected 3–14 words: ' + name);
    for (const word of words) {
      if (vocabulary.has(word)) continue;
      assert(functionalWords.has(word), `${name}: "${word}" is outside the first 2,000 forms`);
      exceptions.add(word);
    }
  }
}

const files = readdirSync(directory, { withFileTypes: true });
assert.equal(files.length, expectedClips.size, 'Expected exactly one MP3 per turn');
let bytes = 0;
for (const file of files) {
  assert(file.isFile() && expectedClips.has(file.name), 'Unexpected dialogue asset: ' + file.name);
  const size = statSync(new URL(file.name, directory)).size;
  assert(size > 1000, 'Dialogue MP3 must exceed 1,000 bytes: ' + file.name);
  bytes += size;
}
console.log(`Verified ${ids.size} dialogues, ${files.length} turns and MP3 files (${bytes} bytes). Vocabulary exceptions: ${exceptions.size}.`);
