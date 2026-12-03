import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

export const newArt = new URL('../../reproducibility/illustrations/new/', import.meta.url);

export function readNewIllustrations() {
  const manifest = new URL('manifest.jsonl', newArt);
  if (!existsSync(manifest)) return [];
  return readFileSync(manifest, 'utf8').trimEnd().split(/\r?\n/u).map((line, index) => {
    const sheet = JSON.parse(line);
    assert.equal(sheet.file, `sheet-${String(index + 1).padStart(3, '0')}.png`, 'Unexpected sheet order');
    assert([1, 2, 3].includes(sheet.columns) && sheet.columns === sheet.rows, sheet.file);
    assert.equal(sheet.cards.length, sheet.columns * sheet.rows, sheet.file);
    let lastRank = 0;
    for (const card of sheet.cards) {
      if (!card) lastRank = Infinity;
      else {
        assert(card.rank > lastRank, `Unordered illustration ranks in ${sheet.file}`);
        lastRank = card.rank;
      }
    }
    return sheet;
  });
}
