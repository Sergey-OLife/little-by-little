import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { allCards, blocks, dialogues } from '../dist/course.mjs';
import { scenes, phrases, phraseAvailable, checkAvailable, firstChoice, listenMap, matchesPhrase,
  emptyPilot, sceneProgress, setScene, sceneDone, logSeconds, pilotDue, tokensOf } from '../dist/pilot.mjs';
import { Rating, dayKey, reviewChoices } from '../dist/schedule.mjs';

const base = new Set(blocks[0].words.map(word => word.en.toLowerCase()));
const clips = new Set();
const audio = clip => {
  assert(!clips.has(clip), 'duplicate clip ' + clip);
  clips.add(clip);
  assert(statSync(new URL('../dist/assets/audio-gb/pilot/' + clip + '.mp3', import.meta.url)).size > 1000, clip);
};
const check = (text, context) => {
  const tokens = tokensOf(text);
  assert(tokens.length, 'missing English in ' + context);
  for (const word of tokens) assert(base.has(word), 'outside base list: ' + word + ' in ' + context);
};
assert.equal(scenes.length, 6);
assert.equal(phrases.length, 20);
assert.equal(new Set([...allCards, ...phrases].map(card => card.id)).size, 5540);
const practiceSentences = new Set(scenes.flatMap(scene => [scene.practice, scene.transfer].flatMap(part =>
  part.lines.map(([en]) => en.toLowerCase()))));
const checks = new Set();
for (const scene of scenes) {
  assert(scene.title && scene.intro && scene.words.length > 5 && scene.words.every(Boolean));
  const english = {};
  for (const part of ['practice', 'transfer']) {
    const dialogue = scene[part];
    assert.equal(dialogue.lines.length, 4);
    assert([1, 3].includes(dialogue.target));
    assert.equal(new Set(dialogue.choices).size, 3);
    assert(dialogue.question);
    english[part] = [];
    dialogue.lines.forEach(([en, ru, ipa], turn) => {
      check(en, scene.id + '/' + part);
      assert(ru && ipa && !/[0-9]/.test(ipa));
      english[part].push(...tokensOf(en));
      audio(scene.id + '-' + part + '-' + turn);
    });
  }
  assert(scene.practice.lines.every(([en]) => !scene.transfer.lines.some(([fresh]) => en === fresh)));
  assert.deepEqual(scene.grammar.map(task => task.level), ['A0', 'A1', 'A2']);
  for (const task of scene.grammar) {
    assert(task.en && task.ru && task.ipa && task.cue);
    check(task.answer ?? task.parts.join(' '), scene.id + '/' + task.level);
    audio(scene.id + '-' + task.level.toLowerCase());
  }
  for (const phrase of scene.phrases) {
    assert(phrase.en && phrase.ru && phrase.cue && phrase.ipa && phrase.baseWord.example);
    assert(tokensOf(phrase.answer).includes(phrase.word));
    for (const part of ['practice', 'transfer']) assert(english[part].includes(phrase.word));
    for (const answer of [phrase.answer, ...phrase.alternatives]) check(answer, phrase.id);
    audio(phrase.id);
  }
  for (const day of [7, 28]) {
    const task = scene.checks['day' + day];
    assert.equal(new Set(task.choices).size, 3);
    assert(task.ipa && task.question && task.production.ipa && task.production.cue);
    for (const en of [task.audio, task.production.answer, ...task.production.alternatives]) {
      check(en, scene.id + '/day' + day);
      assert(!practiceSentences.has(en.toLowerCase()), 'checkpoint repeats a practice line: ' + en);
      assert(!checks.has(en.toLowerCase()), 'checkpoint repeats: ' + en);
      checks.add(en.toLowerCase());
    }
    audio(scene.id + '-check-' + day);
    audio(scene.id + '-check-response-' + day);
  }
}
assert.equal(clips.size, 110);
const map = listenMap(dialogues);
assert(map.get('cash').some(use => use.target === 'pilot/cafe' && use.part === 'transfer'));
assert.equal(map.get('notaword'), undefined);
const progress = emptyPilot();
const first = phrases[0];
const learner = { cards: {}, passed: {}, pilot: progress };
assert(!phraseAvailable(first, learner));
const p = setScene(progress, first.sceneId);
p.seen = true;
assert(phraseAvailable(first, learner));
assert(!sceneDone(p));
p.finished = '2026-11-21';
assert(!checkAvailable(sceneProgress(progress, first.sceneId), 7, new Date(2026, 10, 27, 23)));
assert(checkAvailable(p, 7, new Date(2026, 10, 28)));
assert(!checkAvailable(p, 28, new Date(2026, 11, 18)));
assert(checkAvailable(p, 28, new Date(2026, 11, 19)));
const now = new Date(2026, 10, 21, 12);
logSeconds(progress, now, 3.6);
logSeconds(progress, now, 10000);
assert.equal(progress.days[dayKey(now)], 184);
const phrase = phrases.find(item => item.word === 'pay');
assert(matchesPhrase(' could  I PAY by card ', phrase));
assert(!matchesPhrase('Could I play by card?', phrase));
assert.equal(firstChoice(['a', 'b', 'c'], 1)[0].index, 2);
const wordCard = reviewChoices(undefined, now)[Rating.Good].card;
learner.cards['write-' + first.baseWord.rank] = wordCard;
learner.cards[first.id] = reviewChoices(undefined, now)[Rating.Easy].card;
assert.notEqual(learner.cards[first.id].due.getTime(), wordCard.due.getTime());
assert(!pilotDue(learner.cards, now).length);
assert.deepEqual(pilotDue(learner.cards, learner.cards[first.id].due).map(card => card.id), [first.id]);
console.log('Verified six pilot scenarios, 12 dialogs, 20 phrase cards, 18 grammar tasks, 12 held-out checks and 110 MP3 files.');
