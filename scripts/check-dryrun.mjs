import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allCards, words } from '../dist/course.mjs';
import { tokensOf } from '../dist/pilot.mjs';

const table = file => readFileSync(new URL('../reproducibility/lexicon/' + file, import.meta.url), 'utf8')
  .trimEnd().split(/\r?\n/).slice(1).map(line => line.split('\t'));
const spelling = word => word.toLowerCase().replaceAll('’', "'");
const candidateRanks = new Map(table('candidates.tsv').map(([rank, word]) => [spelling(word), Number(rank)]));
const oldForms = new Set(words.map(({ en }) => spelling(en)));
const oldIds = new Set(allCards.map(({ id }) => id));
const batchRows = table('batch-01.tsv').slice(0, 50);
assert.equal(batchRows.length, 50, 'Expected 50 rows for the dry run');

let previousRank = 0;
const forms = new Set();
const cards = batchRows.map(([rank, word, ipa, , translation, , example], index) => {
  const form = spelling(word);
  const candidateRank = candidateRanks.get(form);
  assert.equal(Number(rank), index + 1, 'Expected consecutive batch ranks');
  assert(Number.isInteger(candidateRank) && candidateRank > previousRank, 'Candidate ranks out of order: ' + word);
  assert(!forms.has(form) && !oldForms.has(form), 'Duplicate form: ' + word);
  assert(tokensOf(example).some(token => spelling(token) === form), 'Exact form missing from tokenised example: ' + word);
  const id = 'dryrun-read-' + candidateRank;
  assert(!oldIds.has(id), 'ID matches an existing card: ' + id);
  previousRank = candidateRank;
  forms.add(form);
  return { id, word, ipa, example, translation };
});
assert.equal(new Set(cards.map(({ id }) => id)).size, cards.length, 'Duplicate card ID');

console.log('# Сухой прогон первой партии\n');
console.log('Первые 50 карточек собраны в памяти. Число в пробном ID соответствует рангу формы в кандидатном списке.\n');
console.log('| ID | Слово | IPA | Пример | Перевод слова |');
console.log('| --- | --- | --- | --- | --- |');
for (const { id, word, ipa, example, translation } of cards) {
  const cells = [id, word, ipa, example, translation].map(value => value.replaceAll('|', '\\|'));
  console.log('| ' + cells.join(' | ') + ' |');
}
console.log('\nПроверка пройдена. Подтверждены 50 уникальных ID и словоформ, отсутствие совпадений с действующими карточками, возрастающий порядок рангов и точная форма слова в каждом примере по токенизации курса.');
