import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { betaWords } from '../dist/data/beta-words.mjs';

const builder = fileURLToPath(new URL('./build-audio-manifest.mjs', import.meta.url));
execFileSync(process.execPath, [builder, '--check'], { stdio: 'inherit' });

const root = new URL('../dist/assets/audio-beta/', import.meta.url);
const kinds = ['example', 'word'];
const directories = readdirSync(root, { withFileTypes: true });
assert(directories.every(entry => entry.isDirectory()), 'Expected only clip directories in audio-beta');
assert.deepEqual(directories.map(entry => entry.name).sort(), ['dialogue', ...kinds], 'Unexpected audio-beta directories');

const expected = new Set(betaWords.map((_, index) => `${index + 1}.mp3`));
let count = 0;
let bytes = 0;
for (const kind of kinds) {
  const directory = new URL(`${kind}/`, root);
  const files = readdirSync(directory, { withFileTypes: true });
  assert.equal(files.length, expected.size, `Unexpected number of ${kind} files`);
  for (const file of files) {
    const name = `${kind}/${file.name}`;
    assert(file.isFile() && expected.has(file.name), `Unexpected audio path: ${name}`);
    const size = statSync(new URL(file.name, directory)).size;
    assert(size > 1000, `Audio clip must exceed 1,000 bytes: ${name}`);
    count += 1;
    bytes += size;
  }
}
assert.equal(count, 7682, 'Expected one word and one example per card');
console.log(`Verified ${count} course MP3 files: ${bytes} bytes (${(bytes / 2 ** 20).toFixed(2)} MiB).`);
