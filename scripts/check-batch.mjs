import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dialogues, words } from '../dist/course.mjs';
import { scenes } from '../dist/pilot.mjs';

const [path, ...extra] = process.argv.slice(2);
assert(path && extra.length === 0, 'Usage: node scripts/check-batch.mjs <batch.tsv>');
const straightApostrophes = value => value.replaceAll('’', "'");
const canonicalSpelling = value => straightApostrophes(value).toLowerCase();
const stoplistFile = new URL('../reproducibility/lexicon/stoplist.tsv', import.meta.url);
const stoplist = new Set(readFileSync(stoplistFile, 'utf8').trim().split(/\r?\n/)
  .filter(line => line && !line.startsWith('#'))
  .map(line => canonicalSpelling(line.split('\t')[0])));
const [header, ...rows] = readFileSync(path, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/);
assert.equal(header, 'rank\tword\tipa\tipa_source\ttranslation\tdefinition\texample_en\texample_ru\tanalysis', 'Invalid batch header');
assert(rows.length, 'Expected at least one row');

const tokensOf = value => straightApostrophes(value).match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) ?? [];
const token = /^[A-Za-z]+(?:['’][A-Za-z]+)*$/;
const properAdjectives = new Map(
  ['African', 'Australian', 'British', 'Chinese', 'Dutch', 'European', 'German', 'Greek', 'Indian', 'Irish', 'Italian', 'Japanese', 'Protestant', 'Roman', 'Russian', 'Scottish', 'Spanish', 'Swiss', 'Victorian'].map(word => [word.toLowerCase(), word]),
);
const phonemes = /^(?=.*[aeiuæɑɒɔəɜɪʊʌ])[aeiuæɑɒɔəɜɪʊʌpbtdkɡfvθðsʃzʒhmnŋlrwjxːˈˌ.]+$/u;
const ipaSources = new Set(['wiktionary+beep', 'wiktionary']);
const vowelNuclei = /a[ɪʊ]|e[ɪə]|əʊ|ɔɪ|[ɪʊ]ə|[aeiuæɑɒɔəɜɪʊʌ]/gu;
const nonRhoticR = /r(?![aeiuæɑɒɔəɜɪʊʌ])/u;
const britishVowel = /ɑː|ɒ|əʊ/u;
const brackets = /^\[([^\[\]]+)\]$/u;
const exampleKey = value => tokensOf(value).map(canonicalSpelling).join(' ');
const courseExamples = new Set([
  ...words.flatMap(({ example }) => [example.sentence, example.extra?.phrase]),
  ...dialogues.flatMap(({ turns }) => turns.map(({ en }) => en)),
  ...scenes.flatMap(({ practice, transfer, phrases }) => [
    ...[practice, transfer].flatMap(dialogue => dialogue.lines.map(([en]) => en)),
    ...phrases.flatMap(({ answer, alternatives }) => [answer, ...alternatives]),
  ]),
].filter(Boolean).map(exampleKey));
const batchExampleCounts = new Map();
for (const row of rows) {
  const example = row.split('\t')[6];
  if (example === undefined) continue;
  const key = exampleKey(example);
  batchExampleCounts.set(key, (batchExampleCounts.get(key) ?? 0) + 1);
}
const checks = {
  length: { label: 'Длина примера 6–12 слов', lines: [] },
  unique: { label: 'Уникальность примера в партии и курсе', lines: [] },
  sentences: { label: 'Разбор из 1–3 предложений', lines: [] },
  translation: { label: 'Переводы без латиницы', lines: [] },
  exact: { label: 'Точная форма слова в примере', lines: [] },
  brackets: { label: 'Одна пара квадратных скобок в IPA', lines: [] },
  ipa: { label: 'Допустимые знаки и неротическое IPA', lines: [] },
  source: { label: 'Допустимый источник IPA', lines: [] },
  stress: { label: 'Одно ударение в многосложной IPA', lines: [] },
  style: { label: 'Широкая запись без əː, ɪj, ʊw, ɹ и лигатур', lines: [] },
};
const seen = new Set();
let hasBritishVowel = false;
for (const [index, row] of rows.entries()) {
  const fields = row.split('\t');
  const location = 'line ' + (index + 2);
  assert.equal(fields.length, 9, 'Expected nine TSV columns at ' + location);
  const [rank, word, ipa, ipaSource, translation, definition, example, exampleRu, analysis] = fields;
  assert.equal(rank, String(index + 1), 'Expected the next consecutive rank at ' + location);
  assert.match(word, token, 'Expected one word form at ' + location);
  const canonical = canonicalSpelling(word);
  assert(!stoplist.has(canonical), 'Stoplist word at ' + location + ': ' + word);
  const properAdjective = properAdjectives.get(canonical);
  const expectedCase = properAdjective ?? word.toLowerCase();
  assert.equal(word, expectedCase, 'Incorrect word casing at ' + location + ': expected ' + expectedCase);
  assert(!seen.has(canonical), 'Duplicate word form at ' + location + ': ' + word);
  seen.add(canonical);
  if (!ipaSources.has(ipaSource)) checks.source.lines.push(rank);
  const transcription = ipa.match(brackets)?.[1];
  if (!transcription) checks.brackets.lines.push(rank);
  else {
    if (!phonemes.test(transcription) || nonRhoticR.test(transcription)) checks.ipa.lines.push(rank);
    const vowelCount = transcription.match(vowelNuclei)?.length ?? 0;
    const stressCount = transcription.match(/ˈ/gu)?.length ?? 0;
    if (stressCount > 1 || (vowelCount > 1 && stressCount !== 1)) checks.stress.lines.push(rank);
    if (/əː|ɪj|ʊw|[ɹ.͡]/u.test(transcription)) checks.style.lines.push(rank);
    hasBritishVowel ||= britishVowel.test(transcription);
  }
  for (const [label, value] of Object.entries({ translation, definition, exampleRu })) {
    assert(value.trim(), 'Missing ' + label + ' at ' + location);
  }
  const exampleTokens = tokensOf(example);
  if (exampleTokens.length < 6 || exampleTokens.length > 12) checks.length.lines.push(rank);
  const key = exampleKey(example);
  if (batchExampleCounts.get(key) > 1 || courseExamples.has(key)) checks.unique.lines.push(rank);
  const sentences = analysis.trim().split(/[.!?…]+[»”"')\]]*(?:\s+|$)/u).filter(text => text.trim()).length;
  if (sentences < 1 || sentences > 3) checks.sentences.lines.push(rank);
  if (/\p{Script=Latin}/u.test(translation) || /\p{Script=Latin}/u.test(exampleRu)) checks.translation.lines.push(rank);
  const occurrences = exampleTokens.filter(token => token.toLowerCase() === canonical);
  if (!occurrences.length || (properAdjective && occurrences.some(token => token !== properAdjective))) {
    checks.exact.lines.push(rank);
  }
}
let failed = false;
for (const { label, lines } of Object.values(checks)) {
  console.log(`${label} · не прошли ${lines.length} из ${rows.length}${lines.length ? ' (ранги ' + lines.join(', ') + ')' : ''}`);
  failed ||= lines.length > 0;
}
if (failed) process.exit(1);
assert(hasBritishVowel, 'Expected ɑː, ɒ or əʊ somewhere in the batch where its pronunciation calls for it');
console.log('Verified ' + rows.length + ' batch rows with British IPA and exact-form examples.');
