import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { allCards, blocks, cardsByStage, dialogues, words } from '../dist/course.mjs';
import { Rating, reviewChoices, scheduledYear } from '../dist/schedule.mjs';

const asset = path => new URL('../dist/assets/' + path, import.meta.url);
const tokensOf = value => value.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g) || [];
const checkAudio = ref => assert(statSync(asset('audio-gb/' + ref + '.mp3')).size > 1000, ref);

assert.deepEqual(blocks.map(block => block.words.length), [1000, 1000, 620]);
assert.deepEqual(blocks.map(block => block.dialogues.length), [70, 35, 35]);
assert.equal(new Set(words.map(word => word.en.toLowerCase())).size, 2620);
assert.equal(new Set(allCards.map(card => card.id)).size, 5520);

const scenes = new Set();
for (const { rank, en, ru, level, example, details } of words) {
  const [wordIpa, sentenceIpa, order] = details;
  assert(ru && tokensOf(example.sentence).includes(en.toLowerCase()), 'Example word ' + rank);
  assert(example.translation && example.usageRu && example.usageEn, 'Example explanation ' + rank);
  assert(wordIpa && sentenceIpa && order.length, 'Pronunciation and word order ' + rank);
  for (const [piece, orderRu, orderEn] of order) {
    assert(example.sentence.toLowerCase().includes(piece.toLowerCase()) && orderRu && orderEn, 'Word order ' + rank);
  }
  if (rank <= 1000 && level !== 'A0') {
    assert(tokensOf(example.extra.phrase).includes(en.toLowerCase()) && example.extra.ru && example.extra.en, 'Extended explanation ' + rank);
  }
  scenes.add(example.scene);
  checkAudio('word/' + rank);
  checkAudio('example/' + rank);
}
for (const scene of scenes) {
  assert(statSync(asset('scenes/' + scene + '.webp')).size > 1000, scene);
}

const rankFor = new Map(words.map(word => [word.en.toLowerCase(), word.rank]));
let previous = new Set();
let lines = 0;
for (const block of blocks) {
  const [read, listen, write] = block.stages;
  assert.deepEqual(cardsByStage[read.id].map(card => card.word.rank), cardsByStage[write.id].map(card => card.word.rank));
  assert.equal(cardsByStage[listen.id].length, block.dialogues.length * 2);
  for (const { details, dialogue, turn } of cardsByStage[listen.id]) {
    const [ipa, order] = details;
    const sentence = dialogue.turns[turn].en.toLowerCase();
    assert(ipa && order.length, 'Example and analysis for reply ' + dialogue.id + '/' + turn);
    for (const [piece, ru, en] of order) {
      assert(sentence.includes(piece.toLowerCase()) && ru && en, 'Reply order ' + dialogue.id + '/' + turn);
    }
  }
  const current = new Set(block.words.map(word => word.en.toLowerCase()));
  const used = new Set();
  for (const dialogue of block.dialogues) {
    assert.equal(dialogue.turns.length, 4);
    const targetWords = new Set();
    for (const [index, { en, ru, repeated }] of dialogue.turns.entries()) {
      const tokens = tokensOf(en);
      assert(tokens.length && ru, 'Missing line or translation in ' + dialogue.id);
      for (const token of tokens) {
        assert(current.has(token) || previous.has(token), 'Unlicensed token "' + token + '" in dialogue ' + dialogue.id);
        used.add(token);
        if (current.has(token)) targetWords.add(token);
      }
      assert.deepEqual(repeated, [...new Set(tokens.filter(token => previous.has(token)).map(token => rankFor.get(token)))]);
      checkAudio('dialogue/' + dialogue.id + '-' + index);
      lines += 1;
    }
    assert(targetWords.size, 'No words from the current block in dialogue ' + dialogue.id);
  }
  previous = used;
}
assert.equal(lines, 560);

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
console.log('Verified ' + words.length + ' unique words, 280 worked reply cards, IPA and notes, ' + dialogues.length +
  ' dialogues, ' + lines + ' exact-whitelist lines, all 5,800 audio clips, and year-long scheduling.');
