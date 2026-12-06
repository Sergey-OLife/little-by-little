import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir = new URL('../reproducibility/cards/', import.meta.url);
const { courseWords } = await import('../dist/data/course-words.mjs');

const byRank = new Map(courseWords.map(card => [card.rank, card]));
const AMERICANISMS = ['color', 'elevator', 'apartment', 'truck', 'cookie', 'gasoline',
  'diaper', 'flashlight', 'gray', 'center', 'theater', 'organize', 'realize', 'favorite'];
const LEVELS = ['A1', 'A2', 'B1', 'B2'];
const LENGTH = { A1: [4, 8], A2: [6, 10], B1: [8, 14], B2: [10, 18] };

const cyrillic = value => /[\u0400-\u04FF]/u.test(value);
const words = value => value.trim().split(/\s+/u).length;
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
    assert(LEVELS.includes(card.level), 'Unknown level: ' + label);
    assert(typeof card.isFunctionWord === 'boolean', 'isFunctionWord must be boolean: ' + label);
    assert(card.partOfSpeech && !cyrillic(card.partOfSpeech) === false, 'partOfSpeech must be Russian: ' + label);
    assert(card.idea.length >= 8 && card.idea.length <= 70, 'Idea length out of range: ' + label);
    assert.equal(card.collocations.length, 3, 'Exactly three chunks expected: ' + label);
    const [minWords, maxWords] = LENGTH[card.level];
    const exampleWords = words(source.example);
    assert(exampleWords >= minWords && exampleWords <= maxWords,
      `Example must be ${minWords}-${maxWords} words for ${card.level}: ${label} has ${exampleWords}`);
    assert(source.example.toLowerCase().includes(card.word.toLowerCase()), 'Example misses the word: ' + label);
    const matched = card.collocations.filter(item =>
      source.example.toLowerCase().includes(item.chunk.toLowerCase()));
    assert(matched.length >= 1, 'Example misses every chunk: ' + label);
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
      const lower = item.chunk.toLowerCase() + ' ' + item.examples.join(' ').toLowerCase();
      for (const banned of AMERICANISMS) {
        assert(!new RegExp('\\b' + banned + '\\b', 'u').test(lower), 'Americanism "' + banned + '": ' + chunkLabel);
      }
      chunks += 1;
    }
    assert(card.exampleParse.split(',').length >= 2, 'Parse must name at least two parts: ' + label);
    assert(card.exampleNote.length >= 15 && card.exampleNote.length <= 160, 'Note length out of range: ' + label);
    cards += 1;
  }
}

console.log(`Verified ${cards} cards in ${files.length} file(s): ${chunks} chunks, two examples each, level lengths, packs and stop-list.`);
