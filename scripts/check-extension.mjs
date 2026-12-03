import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lexicon = new URL('../reproducibility/lexicon/', import.meta.url);
const read = name => readFileSync(new URL(name, lexicon), 'utf8').trimEnd().split(/\r?\n/);
const spelling = word => word.toLowerCase().replaceAll('’', "'");
const header = 'rank\tword\tcount\tsource';
const base = read('candidates.tsv');
const [extensionHeader, ...rows] = read('candidates-extension.tsv');
assert.equal(extensionHeader, header, 'Unexpected candidate extension columns');
assert(rows.length >= 500, 'Expected a candidate extension with at least 500 forms');

const used = new Set(base.slice(1).map(row => spelling(row.split('\t')[1])));
const stoplist = new Set(read('stoplist.tsv').filter(row => row && !row.startsWith('#'))
  .map(row => spelling(row.split('\t')[0])));
let previousCount = 1344;
let previousWord = '';

for (const [index, row] of rows.entries()) {
  const fields = row.split('\t');
  const rank = 6201 + index;
  assert.equal(fields.length, 4, `Invalid extension columns at rank ${rank}`);
  const [rankText, word, countText, source] = fields;
  assert.equal(rankText, String(rank), 'Extension ranks must continue from 6201');
  assert.match(word, /^[a-z]+(?:'[a-z]+)*$/, `Invalid extension form at rank ${rank}`);
  assert.match(countText, /^[1-9]\d*$/, `Invalid frequency for ${word}`);
  assert.equal(source, 'SUBTLEX-UK', `Unexpected frequency source for ${word}`);
  const count = Number(countText);
  assert(count < 1344 && count <= previousCount, `Frequency out of order or above limit for ${word}`);
  if (count === previousCount) assert(word > previousWord, `Frequency tie must follow spelling order for ${word}`);
  assert(!used.has(word), `Duplicate candidate form: ${word}`);
  assert(!stoplist.has(word), `Stoplist form in the extension: ${word}`);
  used.add(word);
  previousCount = count;
  previousWord = word;
}
console.log(`Verified ${rows.length} SUBTLEX-UK extension forms from rank 6201.`);
