import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { allCards, words } from '../dist/course.mjs';
import { phrases } from '../dist/pilot.mjs';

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
const newFrames = readdirSync(art).filter(name => /^n-\d+\.webp$/u.test(name));
const classicFrames = readdirSync(art)
  .filter(name => !/^n-\d+\.webp$/u.test(name) && !/^c-\d+\.webp$/u.test(name));
assert.equal(classicFrames.length, expected.size, 'Classic frame count changed');

function webpSize(bytes) {
  const format = bytes.toString('ascii', 12, 16);
  if (format === 'VP8 ') {
    return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
  }
  if (format === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (format === 'VP8X') {
    return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  }
  return [0, 0];
}

const newRanks = new Set();
const newHashes = new Map();
for (const name of newFrames) {
  const rank = Number(name.slice(2, -5));
  assert(rank >= 1 && rank <= 6200, 'Frame rank out of range: ' + name);
  assert(!newRanks.has(rank), 'Duplicate new frame: ' + name);
  newRanks.add(rank);
  const bytes = readFileSync(new URL(name, art));
  assert(bytes.length > 1800 && bytes.length <= 82 * 1024, 'New frame size out of budget: ' + name);
  assert(bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', 'Broken frame: ' + name);
  const [width, height] = webpSize(bytes);
  assert(width === 608 && height === 384, 'Wrong frame size: ' + name + ' ' + width + '×' + height);
  const digest = createHash('sha256').update(bytes).digest('hex');
  const twin = newHashes.get(digest);
  assert(!twin, `Two cards share one frame: ${name} and ${twin}`);
  newHashes.set(digest, name);
}
const newCourse = (await import('../dist/data/course-words.mjs')).courseWords.filter(card => card.origin === 'new');
const linked = newCourse.filter(card => card.image);
assert.equal(linked.length, newFrames.length, 'Link count differs from frame count');
for (const card of linked) assert.equal(card.image, `assets/animation/n-${card.rank}.webp`);
console.log(`New frames: ${newFrames.length} of ${newCourse.length} new cards, ${newHashes.size} distinct images.`);

const cinematicFrames = readdirSync(art).filter(name => /^c-\d+\.webp$/u.test(name));
const cinematicHashes = new Map();
const classicByOldRank = new Map(
  (await import('../dist/data/course-words.mjs')).courseWords
    .filter(card => card.origin === 'classic').map(card => [card.oldRank, card]));
for (const name of cinematicFrames) {
  const rank = Number(name.slice(2, -5));
  assert(classicByOldRank.has(rank), 'Cinematic frame without a classic card: ' + name);
  const bytes = readFileSync(new URL(name, art));
  assert(bytes.length > 1800 && bytes.length <= 82 * 1024, 'Cinematic frame size out of budget: ' + name);
  assert(bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', 'Broken frame: ' + name);
  const [width, height] = webpSize(bytes);
  assert(width === 608 && height === 384, 'Wrong frame size: ' + name + ' ' + width + '×' + height);
  const digest = createHash('sha256').update(bytes).digest('hex');
  const twin = cinematicHashes.get(digest);
  assert(!twin, `Two cards share one frame: ${name} and ${twin}`);
  cinematicHashes.set(digest, name);
}
const linkedClassic = [...classicByOldRank.values()].filter(card => card.image.includes('/c-'));
assert.equal(linkedClassic.length, cinematicFrames.length,
  'Cinematic frames differ from linked classic cards');
console.log(`Cinematic classic frames: ${cinematicFrames.length} of ${classicByOldRank.size} classic cards.`);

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
