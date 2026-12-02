import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = new URL('../reproducibility/lexicon/candidates.tsv', import.meta.url);
const lines = readFileSync(file, 'utf8').trimEnd().split(/\r?\n/);
assert.equal(lines.shift(), 'rank\tword\tcount\tsource', 'Unexpected candidate TSV header');
assert.equal(lines.length, 6200, 'Expected 6,200 candidate forms');

const words = new Set();
let previousCount = Infinity;
let previousWord = '';
for (const [index, line] of lines.entries()) {
  const fields = line.split('\t');
  const [rank, word, countText, source] = fields;
  assert.equal(fields.length, 4, 'Invalid TSV row ' + (index + 2));
  assert.equal(rank, String(index + 1), 'Incorrect candidate rank');
  assert.match(word, /^[a-z]+(?:['’][a-z]+)*$/, 'Expected one lowercase token');
  assert(!words.has(word), 'Duplicate candidate form: ' + word);
  assert.match(countText, /^[1-9]\d*$/, 'Invalid count for ' + word);
  assert.equal(source, 'SUBTLEX-UK', 'Unexpected frequency source for ' + word);
  const count = Number(countText);
  assert(count < previousCount || (count === previousCount && previousWord < word),
    'Incorrect frequency order at ' + word);
  words.add(word);
  previousCount = count;
  previousWord = word;
}

const modals = ['may', 'might', 'must', 'shall', 'will', 'would', 'can', 'could', 'should'];
// These forms are written in capitals in the cleaned corpus and were filtered as abbreviations.
const everyday = ['ok', 'tv'];
const required = [...modals, ...everyday];
const missing = required.filter(word => !words.has(word));
assert.equal(missing.length, 0, 'Missing required forms: ' + missing.join(', '));
console.log('Verified 6,200 candidate forms, nine modals and everyday forms.');
