import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { courseWords } from '../dist/data/course-words.mjs';
import { dialogues } from '../dist/data/dialogues.mjs';

const builder = fileURLToPath(new URL('./build-dialogues.mjs', import.meta.url));
execFileSync(process.execPath, [builder, '--check']);

const normal = value => value.replaceAll('’', "'").toLowerCase();
const packSize = 500;
const packCount = 13;
assert.equal(courseWords.length, 6200, 'Expected 6,200 course cards');
const packTarget = pack => Math.min(pack * packSize, courseWords.length);
const byForm = new Map(courseWords.map(card => [normal(card.word), card]));

function readTable(name, columns) {
  const rows = readFileSync(new URL('../reproducibility/dialogues/' + name, import.meta.url), 'utf8')
    .replace(/^\uFEFF/, '').split(/\r?\n/u).filter(line => line && !line.startsWith('#'));
  assert.equal(rows.shift(), columns.join('\t'), name);
  return rows.map(line => {
    const fields = line.split('\t');
    assert.equal(fields.length, columns.length, name + ': ' + line);
    return fields;
  });
}

const packByDialogue = new Map(readTable('packs.tsv', ['dialogue', 'pack'])
  .map(([id, pack]) => [id, Number(pack)]));
const exceptions = new Map(readTable('exceptions.tsv', ['dialogue', 'pack', 'word', 'rank'])
  .map(([id, pack, word, rank]) => [`${id}/${normal(word)}`,
    { dialogue: id, pack: Number(pack), word, rank: Number(rank) }]));
const ids = new Set();
const expectedClips = new Set();
const usedExceptions = new Set();
const directory = new URL('../dist/assets/audio-beta/dialogue/', import.meta.url);

assert.equal(dialogues.length, 20, 'Expected twenty dialogues');
assert.equal(packByDialogue.size, dialogues.length, 'Every dialogue needs one licence pack');
for (const [id, pack] of packByDialogue) {
  assert(Number.isInteger(pack) && pack >= 1 && pack <= packCount, `Invalid pack for ${id}: ${pack}`);
}
const packOrder = dialogues.map(({ id }) => packByDialogue.get(id));
assert(packOrder.every(pack => pack !== undefined), 'Every dialogue needs a licence pack');
assert.deepEqual(packOrder, [...packOrder].sort((a, b) => a - b),
  'Dialogue packs must grow with dialogue order');
assert.equal(packOrder[0], 1, 'The first dialogue belongs to the first pack');
assert.equal(packOrder.at(-1), packCount, 'The last dialogue belongs to the last pack');

for (const { id, title, turns } of dialogues) {
  assert.match(id, /^[a-z]+-\d{2}$/u);
  assert(!ids.has(id), 'Duplicate dialogue: ' + id);
  ids.add(id);
  assert(title?.trim(), 'Untitled dialogue: ' + id);
  assert(turns.length >= 3 && turns.length <= 6, 'Expected 3–6 turns: ' + id);
  const pack = packByDialogue.get(id);
  const target = packTarget(pack);
  for (const [index, { en, ru, analysis, audio }] of turns.entries()) {
    const name = `${id}-${index + 1}.mp3`;
    assert.equal(audio, 'assets/audio-beta/dialogue/' + name);
    expectedClips.add(name);
    assert([en, ru, analysis].every(value => value?.trim()), 'Empty turn field: ' + name);
    assert(!/\p{Script=Latin}/u.test(ru + analysis), 'Latin characters in Russian fields: ' + name);
    assert.match(en, /^[a-zA-Z'’ ,.!?]+$/u, 'Unexpected character in ' + name);
    const words = normal(en).match(/[a-z]+(?:'[a-z]+)*/gu) ?? [];
    assert(words.length >= 3 && words.length <= 14, 'Expected 3–14 words: ' + name);
    for (const word of new Set(words)) {
      const card = byForm.get(word);
      assert(card, `${name}: "${word}" is not in the course vocabulary`);
      if (card.rank <= target) continue;
      const key = `${id}/${word}`;
      const exception = exceptions.get(key);
      assert(exception,
        `${name}: "${word}" (rank ${card.rank}) is outside pack ${pack}; add it to exceptions.tsv`);
      assert.equal(exception.pack, pack, `${name}: "${word}" has the wrong pack in exceptions.tsv`);
      assert.equal(exception.rank, card.rank, `${name}: "${word}" has the wrong rank in exceptions.tsv`);
      usedExceptions.add(key);
    }
  }
}

const unused = [...exceptions.keys()].filter(key => !usedExceptions.has(key));
assert.deepEqual(unused, [], 'Unused licence exceptions: ' + unused.join(', '));

const files = readdirSync(directory, { withFileTypes: true });
assert.equal(files.length, expectedClips.size, 'Expected exactly one MP3 per turn');
let bytes = 0;
for (const file of files) {
  assert(file.isFile() && expectedClips.has(file.name), 'Unexpected dialogue asset: ' + file.name);
  const size = statSync(new URL(file.name, directory)).size;
  assert(size > 1000, 'Dialogue MP3 must exceed 1,000 bytes: ' + file.name);
  bytes += size;
}

const licences = [...exceptions.values()]
  .sort((a, b) => a.pack - b.pack || a.dialogue.localeCompare(b.dialogue) || a.rank - b.rank);
console.log(`Verified ${ids.size} dialogues, ${files.length} turns and MP3 files (${bytes} bytes). ` +
  `Licence packs: 1-${packCount}. Vocabulary exceptions: ${licences.length}.`);
for (const { pack, dialogue, word, rank } of licences) {
  console.log(`  pack ${pack} | ${dialogue} | ${word} (rank ${rank})`);
}
