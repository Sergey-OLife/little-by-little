import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { betaWords } from '../dist/data/beta-words.mjs';

const output = new URL('../reproducibility/lexicon/audio-manifest.tsv', import.meta.url);
assert.equal(betaWords.length, 3841, 'Expected all 3,841 course cards');

const rows = betaWords.flatMap((card, index) => {
  const rank = index + 1;
  assert.equal(card.id, `beta-${rank}`, 'Expected contiguous global ranks');
  return ['word', 'example'].map(kind => {
    const text = card[kind];
    assert(text?.trim() && !/[\r\n\t\u2028\u2029<>]|\[\[/u.test(text), `${card.id} invalid ${kind} text`);
    return `${kind}\t${rank}\t${text}`;
  });
});
const manifest = rows.join('\n') + '\n';

if (process.argv.includes('--check')) {
  assert.equal(readFileSync(output, 'utf8').replaceAll('\r\n', '\n'), manifest,
    'Run node scripts/build-audio-manifest.mjs to update the audio manifest');
} else {
  writeFileSync(output, manifest);
}
console.log(`Audio manifest: ${rows.length} lines for ${betaWords.length} cards.`);
