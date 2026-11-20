import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { allCards, cardsByStage, dialogues, words } from '../dist/course.mjs';
import { Rating, reviewChoices, scheduledYear } from '../dist/schedule.mjs';

const asset = path => new URL('../dist/assets/' + path, import.meta.url);
const tokensOf = value => value.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g) || [];
const checkAudio = ref => assert(statSync(asset('audio-gb/' + ref + '.mp3')).size > 1000, ref);

const vocabulary = new Set(words.map(word => word.en.toLowerCase()));
assert.equal(words.length, 1000);
assert.equal(vocabulary.size, words.length);
assert(words.every(word => word.ru && word.meanings.length));
assert.equal(dialogues.length, 70);
assert.equal(cardsByStage.dialogues.length, dialogues.length * 2);
assert.equal(new Set(allCards.map(card => card.id)).size, allCards.length);
assert.deepEqual(cardsByStage.read.map(card => card.word.rank), cardsByStage.write.map(card => card.word.rank));

const scenes = new Set();
for (const { rank, en, level, example } of words) {
  assert(tokensOf(example.sentence).includes(en.toLowerCase()), 'Example word ' + rank);
  assert(example.translation && example.usageRu && example.usageEn, 'Example explanation ' + rank);
  if (level === 'A0') assert.equal(example.extra, undefined);
  else assert(tokensOf(example.extra.phrase).includes(en.toLowerCase()) && example.extra.ru && example.extra.en, 'Extended explanation ' + rank);
  scenes.add(example.scene);
  checkAudio('word/' + rank);
  checkAudio('example/' + rank);
}
for (const scene of scenes) {
  assert(statSync(asset('scenes/' + scene + '.webp')).size > 1000, scene);
}

let lines = 0;
for (const dialogue of dialogues) {
  assert.equal(dialogue.turns.length, 4);
  for (const [index, { en, ru }] of dialogue.turns.entries()) {
    const tokens = tokensOf(en);
    assert(tokens.length && ru, 'Missing line or translation in ' + dialogue.id);
    for (const token of tokens) {
      assert(vocabulary.has(token), 'Out-of-list word "' + token + '" in dialogue ' + dialogue.id);
    }
    checkAudio('dialogue/' + dialogue.id + '-' + index);
    lines += 1;
  }
}

let time = new Date(2026, 0, 1, 12);
let card;
for (let review = 0; review < 8; review += 1) {
  card = reviewChoices(card, time)[Rating.Good].card;
  time = card.due;
}
assert(card.scheduled_days > 365, 'FSRS schedules past one year');
const start = new Date(2026, 0, 31, 12);
const year = scheduledYear([new Date(2026, 1, 28, 12), new Date(2027, 0, 30, 12), new Date(2027, 1, 1, 12)], start);
assert.equal(year.length, 12);
assert.equal(year[1].count, 1);
assert.equal(year[11].count, 1);
assert.equal(year.reduce((total, month) => total + month.count, 0), 2);
console.log('Checked 1,000 illustrated examples, 2,280 audio clips, ' + dialogues.length + ' dialogues, and year-long scheduling.');
