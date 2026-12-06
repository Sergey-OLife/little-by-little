import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir = new URL('../reproducibility/cards/', import.meta.url);
const { courseWords } = await import('../dist/data/course-words.mjs');

const byRank = new Map(courseWords.map(card => [card.rank, card]));
const AMERICANISMS = ['color', 'elevator', 'apartment', 'truck', 'cookie', 'gasoline',
  'diaper', 'flashlight', 'gray', 'center', 'theater', 'organize', 'realize', 'favorite'];
const LEVEL_OF_PACK = pack => pack <= 3 ? 'A1' : pack <= 6 ? 'A2' : pack <= 9 ? 'B1' : 'B2';
const CHUNKS = { A1: [3, 3], A2: [3, 3], B1: [3, 4], B2: [4, 4] };

const cyrillic = value => /[\u0400-\u04FF]/u.test(value);
const words = value => value.trim().split(/\s+/u).length;
const STOP = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'for', 'and', 'it', 'i', 'is',
  'are', 'was', 'were', 'my', 'your', 'his', 'her', 'their', 'we', 'you', 'they', 'he', 'she',
  'this', 'that', 'be', 'at', 'as', 'with', 'by', 'not', 'do', 'does', 'did']);
const keyOf = chunk => {
  const tokens = chunk.toLowerCase().split(/\s+/u);
  const picked = tokens.filter(word => !STOP.has(word)).sort((a, b) => b.length - a.length)[0];
  return picked ?? tokens[0] ?? '';
};
const inText = (chunk, text) => {
  const key = keyOf(chunk);
  if (!key) return false;
  const stem = key.slice(0, Math.max(4, key.length - 2));
  return text.includes(stem);
};
const files = readdirSync(dir).filter(name => /\.json$/u.test(name));
assert(files.length > 0, 'No card files in reproducibility/cards');

let cards = 0;
let chunks = 0;

for (const name of files) {
  const rows = JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
  assert(Array.isArray(rows) && rows.length > 0, 'Empty card file: ' + name);
  for (const card of rows) {
    const label = name + ' rank ' + card.rank;
    const source = byRank.get(card.rank);
    assert(source, 'Unknown rank: ' + label);
    assert.equal(source.word, card.word, 'Word differs from the course: ' + label);
    const pack = Math.ceil(card.rank / 500);
    assert.equal(card.level, LEVEL_OF_PACK(pack), `Level must be ${LEVEL_OF_PACK(pack)} for pack ${pack}: ${label}`);
    assert(typeof card.isFunctionWord === 'boolean', 'isFunctionWord must be boolean: ' + label);
    assert(card.partOfSpeech && cyrillic(card.partOfSpeech), 'partOfSpeech must be Russian: ' + label);
    assert(card.idea.length >= 8 && card.idea.length <= 70, 'Idea length out of range: ' + label);

    const [minChunks, maxChunks] = CHUNKS[card.level];
    assert(card.collocations.length >= minChunks && card.collocations.length <= maxChunks,
      `Expected ${minChunks}-${maxChunks} chunks for ${card.level}: ${label} has ${card.collocations.length}`);

    const exampleWords = words(source.example);
    assert(exampleWords >= 4 && exampleWords <= 18, 'Example length out of range: ' + label);
    assert(source.example.toLowerCase().includes(card.word.toLowerCase()), 'Example misses the word: ' + label);
    assert(card.collocations.some(item => inText(item.chunk, source.example.toLowerCase())),
      'Example misses every chunk: ' + label);

    for (const item of card.collocations) {
      const chunkLabel = label + ' [' + item.chunk + ']';
      for (const field of ['chunk', 'translation', 'rule']) {
        assert(typeof item[field] === 'string' && item[field].trim(), 'Empty ' + field + ': ' + chunkLabel);
      }
      assert(!cyrillic(item.chunk), 'Cyrillic in an English chunk: ' + chunkLabel);
      assert(item.rule.length <= 160, 'Rule is longer than 160 characters: ' + chunkLabel);
      assert.equal(item.examples.length, 2, 'Exactly two examples expected: ' + chunkLabel);
      for (const sample of item.examples) {
        assert(sample.trim() && !cyrillic(sample), 'Example must be English: ' + chunkLabel);
        assert(words(sample) <= 5, 'Example chunk is too long: ' + chunkLabel);
      }
      const lower = (item.chunk + ' ' + item.examples.join(' ')).toLowerCase();
      for (const banned of AMERICANISMS) {
        assert(!new RegExp('\\b' + banned + '\\b', 'u').test(lower), 'Americanism "' + banned + '": ' + chunkLabel);
      }
      chunks += 1;
    }

    assert(card.exampleParse.split(',').length >= 2, 'Parse must name at least two parts: ' + label);
    assert(card.exampleNote.length >= 15 && card.exampleNote.length <= 160, 'Note length out of range: ' + label);

    if (card.level === 'B1' || card.level === 'B2') {
      assert(Array.isArray(card.nearSynonyms) && card.nearSynonyms.length >= 1, 'nearSynonyms required from B1: ' + label);
      assert(typeof card.commonMistake === 'string' && card.commonMistake.length >= 15, 'commonMistake required from B1: ' + label);
      assert(typeof card.collocationType === 'string' && card.collocationType, 'collocationType required from B1: ' + label);
    }
    if (card.level === 'B2') {
      assert(typeof card.register === 'string' && card.register, 'register required at B2: ' + label);
    }
    cards += 1;
  }
}

console.log(`Verified ${cards} cards in ${files.length} file(s): ${chunks} chunks, two examples each, level ladder, packs and stop-list.`);
