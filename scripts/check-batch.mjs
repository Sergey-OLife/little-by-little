import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const [path, ...extra] = process.argv.slice(2);
assert(path && extra.length === 0, 'Usage: node scripts/check-batch.mjs <batch.tsv>');
const straightApostrophes = value => value.replaceAll('’', "'");
const canonicalSpelling = value => straightApostrophes(value).toLowerCase();
const stoplistFile = new URL('../reproducibility/lexicon/stoplist.tsv', import.meta.url);
const stoplist = new Set(readFileSync(stoplistFile, 'utf8').trim().split(/\r?\n/)
  .filter(line => line && !line.startsWith('#'))
  .map(line => canonicalSpelling(line.split('\t')[0])));
const [header, ...rows] = readFileSync(path, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/);
assert.equal(header, 'rank\tword\tipa\ttranslation\tdefinition\texample_en\texample_ru\tanalysis', 'Invalid batch header');
assert(rows.length, 'Expected at least one row');

const tokensOf = value => straightApostrophes(value).match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) ?? [];
const token = /^[A-Za-z]+(?:['’][A-Za-z]+)*$/;
const properAdjectives = new Map(
  ['British', 'European', 'German', 'Irish', 'Scottish', 'Victorian'].map(word => [word.toLowerCase(), word]),
);
const phonemes = /^(?=.*[aeiuæɑɒɔəɜɪʊʌpbtdkɡfvθðsʃzʒhmnŋlrwjx])[aeiuæɑɒɔəɜɪʊʌpbtdkɡfvθðsʃzʒhmnŋlrwjxːˈˌ.]+$/u;
const nonRhoticR = /r(?![aeiuæɑɒɔəɜɪʊʌ])/u;
const britishVowel = /ɑː|ɒ|əʊ/u;
const seen = new Set();
let hasBritishVowel = false;
for (const [index, row] of rows.entries()) {
  const fields = row.split('\t');
  const location = 'line ' + (index + 2);
  assert.equal(fields.length, 8, 'Expected eight TSV columns at ' + location);
  const [rank, word, ipa, translation, definition, example, exampleRu, analysis] = fields;
  assert.equal(rank, String(index + 1), 'Expected the next consecutive rank at ' + location);
  assert.match(word, token, 'Expected one word form at ' + location);
  const canonical = canonicalSpelling(word);
  assert(!stoplist.has(canonical), 'Stoplist word at ' + location + ': ' + word);
  const properAdjective = properAdjectives.get(canonical);
  const expectedCase = properAdjective ?? word.toLowerCase();
  assert.equal(word, expectedCase, 'Incorrect word casing at ' + location + ': expected ' + expectedCase);
  assert(!seen.has(canonical), 'Duplicate word form at ' + location + ': ' + word);
  seen.add(canonical);
  const transcription = ipa.match(/^\[([^\[\]]+)\]$/u)?.[1];
  assert(transcription && phonemes.test(transcription) && !nonRhoticR.test(transcription),
    'Expected bracketed non-rhotic British IPA at ' + location + ': ' + ipa);
  hasBritishVowel ||= britishVowel.test(transcription);
  for (const [label, value] of Object.entries({ translation, definition, exampleRu, analysis })) {
    assert(value.trim(), 'Missing ' + label + ' at ' + location);
  }
  const exampleTokens = tokensOf(example);
  assert(exampleTokens.length >= 6 && exampleTokens.length <= 12, 'Expected a 6–12-word example at ' + location);
  const occurrences = exampleTokens.filter(token => token.toLowerCase() === canonical);
  assert(occurrences.length, 'Exact word form missing from the example at ' + location + ': ' + word);
  if (properAdjective) {
    assert(occurrences.every(token => token === properAdjective),
      'Incorrect adjective casing in the example at ' + location + ': expected ' + properAdjective);
  }
}
assert(hasBritishVowel, 'Expected ɑː, ɒ or əʊ somewhere in the batch where its pronunciation calls for it');
console.log('Verified ' + rows.length + ' batch rows with British IPA and exact-form examples.');
