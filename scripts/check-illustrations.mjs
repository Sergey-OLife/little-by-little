import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { allCards, words } from '../dist/course.mjs';
import { phrases } from '../dist/pilot.mjs';
import { courseWords } from '../dist/data/course-words.mjs';
import { newArt, readNewIllustrations } from './animation/new-illustrations.mjs';

const art = new URL('../dist/assets/animation/', import.meta.url);
const path = new URL('../reproducibility/illustrations/scenes.jsonl', import.meta.url);
const records = readFileSync(path, 'utf8').trim().split('\n').map(line => JSON.parse(line));
const featuredRoot = new URL('../reproducibility/illustrations/featured/', import.meta.url);
const featured = JSON.parse(readFileSync(new URL('manifest.json', featuredRoot), 'utf8'));
const approvedPath = new URL('../reproducibility/illustrations/cinematic/reviewed.json', import.meta.url);
const approved = existsSync(approvedPath) ? JSON.parse(readFileSync(approvedPath, 'utf8')) : {};
const featuredIds = new Set();
for (const { source, cards } of featured) {
  assert.equal(cards.length, 4, source);
  assert(readFileSync(new URL(source, featuredRoot)).subarray(1, 4).equals(Buffer.from('PNG')), source);
  cards.forEach(id => {
    assert(!featuredIds.has(id), id);
    featuredIds.add(id);
  });
}
const expected = new Map(words.map(word => ['w-' + word.rank, word.example.sentence]));
for (const card of allCards.filter(card => card.dialogue)) {
  expected.set('d-' + card.dialogue.id + '-' + card.turn, card.dialogue.turns[card.turn].en);
}
for (const phrase of phrases) expected.set('p-' + phrase.id, phrase.answer);
assert.equal(records.length, expected.size);
assert([...featuredIds].every(id => expected.has(id)));
for (const [id, review] of Object.entries(approved)) {
  assert(!featuredIds.has(id), id);
  assert.equal(review.text, expected.get(id), `Stale cinematic scene: ${id}`);
  assert(review.direction.length > 15 && /^[a-f\d]{64}$/.test(review.sheetSha256), id);
}
const allFiles = readdirSync(art);
const newFiles = allFiles.filter(file => /^n-\d+\.webp$/u.test(file));
assert.equal(allFiles.length - newFiles.length, expected.size);
const hashes = new Set();
const locations = new Set();
const props = new Set();
const actions = new Set();
const moods = new Set();
const weather = new Set();
for (const { id, text, scene } of records) {
  assert.equal(text, expected.get(id), 'Wrong or duplicate sentence for ' + id);
  expected.delete(id);
  const [place, objects, action, mood, light] = scene;
  assert(objects.length >= 1 && objects.length <= 3 && new Set(objects).size === objects.length, id);
  locations.add(place);
  objects.forEach(item => props.add(item));
  actions.add(action);
  moods.add(mood);
  weather.add(light);
  const bytes = readFileSync(new URL(id + '.webp', art));
  assert(bytes.length > 1800 && bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP', 'Invalid or missing image ' + id);
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (approved[id]) assert.equal(hash, approved[id].sha256, `Unreviewed image content for ${id}`);
  hashes.add(hash);
}
assert.equal(hashes.size, records.length);
assert.equal(expected.size, 0);
assert(locations.size >= 20 && props.size >= 85 && actions.size >= 20 && moods.size >= 7 && weather.size >= 5);
assert.deepEqual(records.find(record => record.id === 'w-3').scene, ['station', ['train', 'clock', 'rails'], 'point', 'calm', 'night']);
assert(records.find(record => record.id === 'w-11').scene[1].includes('keys'));
assert(records.find(record => record.id === 'w-11').scene[1].includes('bag'));
assert(records.find(record => record.id === 'p-phrase-v1-cafe-3').scene[1].includes('money'));
console.log(`Verified ${records.length} distinct WebP illustrations linked to exact example text, ${locations.size} settings, ${props.size} focal objects and ${actions.size} actions.`);
const cinematicCount = featuredIds.size + Object.keys(approved).length;
console.log(`Cinematic coverage: ${cinematicCount}/${records.length}.`);
if (process.argv.includes('--require-cinematic')) assert.equal(cinematicCount, records.length, 'Cinematic coverage is incomplete');

const newCards = courseWords.filter(card => card.origin === 'new');
const newByRank = new Map(newCards.map(card => [card.rank, card]));
const sheets = readNewIllustrations();
const assets = new Set();
let newBytes = 0;
for (const sheet of sheets) {
  const capture = readFileSync(new URL(sheet.file, newArt));
  assert.equal(createHash('sha256').update(capture).digest('hex'), sheet.sha256, sheet.file);
  assert.equal(capture.readUInt32BE(16), sheet.width, sheet.file);
  assert.equal(capture.readUInt32BE(20), sheet.height, sheet.file);
  assert(sheet.prompt?.trim(), sheet.file);
  for (const cell of sheet.cards) {
    if (!cell) continue;
    const card = newByRank.get(cell.rank);
    assert(card, 'Unknown new illustration rank: ' + cell.rank);
    assert.equal(cell.word, card.word, sheet.file);
    assert.equal(cell.text, card.example, sheet.file);
    const filename = `n-${card.rank}.webp`;
    assert.equal(card.image, 'assets/animation/' + filename);
    const frame = readFileSync(new URL(filename, art));
    assert(frame.length <= 80_000 && frame.toString('ascii', 0, 4) === 'RIFF' &&
      frame.toString('ascii', 8, 16) === 'WEBPVP8 ', filename);
    assert.equal(frame.readUInt16LE(26) & 0x3fff, 608, filename);
    assert.equal(frame.readUInt16LE(28) & 0x3fff, 384, filename);
    assert.equal(createHash('sha256').update(frame).digest('hex'), cell.sha256, filename);
    assert(!assets.has(filename), 'Duplicate frame: ' + filename);
    assets.add(filename);
    newBytes += frame.length;
  }
}
assert.deepEqual([...newFiles].sort(), [...assets].sort(), 'Extra or missing new animation files');
for (const card of newCards) {
  if (!assets.has(`n-${card.rank}.webp`)) assert.equal(card.image, '', card.word);
}
const artBytes = allFiles.reduce((sum, file) => sum + readFileSync(new URL(file, art)).length, 0);
assert(artBytes <= 400_000_000, 'Animation exceeds 400 MB');
console.log(`New course frames: ${assets.size}/${newCards.length}, ${newBytes} bytes. All animation: ${artBytes} bytes.`);
if (process.argv.includes('--require-new')) assert.equal(assets.size, newCards.length);
