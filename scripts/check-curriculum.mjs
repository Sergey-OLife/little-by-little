import assert from 'node:assert/strict';
import { allCards, cardsByStage, dialogues, words } from '../dist/course.mjs';

const vocabulary = new Set(words.map(word => word.en.toLowerCase()));
assert.equal(words.length, 1000);
assert.equal(vocabulary.size, words.length);
assert(words.every(word => word.ru && word.meanings.length));
assert.equal(dialogues.length, 70);
assert.equal(cardsByStage.dialogues.length, dialogues.length * 2);
assert.equal(new Set(allCards.map(card => card.id)).size, allCards.length);
assert.deepEqual(cardsByStage.read.map(card => card.word.rank), cardsByStage.write.map(card => card.word.rank));

let lines = 0;
for (const dialogue of dialogues) {
  assert.equal(dialogue.turns.length, 4);
  for (const { en, ru } of dialogue.turns) {
    const tokens = en.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g);
    assert(tokens?.length && ru, 'Missing line or translation in ' + dialogue.id);
    for (const token of tokens) {
      assert(vocabulary.has(token), 'Out-of-list word "' + token + '" in dialogue ' + dialogue.id);
    }
    lines += 1;
  }
}
console.log('Checked ' + words.length + ' word forms, ' + dialogues.length + ' dialogues and all ' + lines + ' English lines.');
