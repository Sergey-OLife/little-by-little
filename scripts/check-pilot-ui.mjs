import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { blocks, cardsByStage, dialogueById, dialogueCardIds } from '../dist/course.mjs';
import { blocks as packedBlocks, cardsByStage as packedCardsByStage, packs } from '../dist/packs.mjs';
import { courseWords } from '../dist/data/course-words.mjs';
import { scenes } from '../dist/pilot.mjs';
import { DAY, MINUTE, Rating, dayKey, reviewChoices, shiftDay } from '../dist/schedule.mjs';
const { JSDOM, VirtualConsole } = createRequire(import.meta.url)('jsdom');
const errors = [];
const console = new VirtualConsole();
console.on('jsdomError', error => errors.push(error));
const dom = new JSDOM(readFileSync(new URL('../dist/classic.html', import.meta.url), 'utf8'),
  { url: 'https://example.test/#today', virtualConsole: console });
const { window } = dom;
const clips = [];
const pauses = [];
let playback;
class AudioProbe extends window.EventTarget {
  constructor(src) { super(); this.src = src; }
  play() { clips.push([this.src, this.playbackRate]); playback = this; return Promise.resolve(); }
  pause() { pauses.push(this); }
}
window.scrollTo = () => {};
let locks = Promise.resolve();
Object.defineProperty(window.navigator, 'locks', { value: { request: (_key, callback) => {
  locks = locks.then(callback);
  return locks;
} } });
const RealDate = Date;
let clockShift = 0;
class ShiftedDate extends RealDate {
  constructor(...args) { super(...(args.length ? args : [RealDate.now() + clockShift])); }
  static now() { return RealDate.now() + clockShift; }
}
const shiftClock = milliseconds => { clockShift += milliseconds; };
Object.assign(globalThis, { window, document: window.document, location: window.location, localStorage: window.localStorage,
  Audio: AudioProbe, matchMedia: () => ({ matches: true }), setInterval: () => {}, Date: ShiftedDate });
window.Date = ShiftedDate;
localStorage.setItem('little-by-little:v2', JSON.stringify({ cards: {}, passed: {}, days: {}, settings: { dailyLimit: 4 } }));
await import('../dist/app.mjs');
const key = 'little-by-little:v2';
const saved = () => JSON.parse(localStorage.getItem(key));
const wait = () => new Promise(resolve => setTimeout(resolve, 20));
const go = async hash => { location.hash = hash; await wait(); };
const get = selector => document.querySelector(selector);
const content = () => get('main').textContent;
const click = async selector => {
  const node = get(selector);
  assert(node, selector);
  node.click();
  await locks;
};
const act = (name, value) => click('[data-action="pilot-' + name + '"]' + (value === undefined ? '' : '[data-value="' + value + '"]'));
const reveal = async (answer = 'yes') => {
  await click('[data-action="reveal"]');
  await click('[data-action="hint-answer"][data-value="' + answer + '"]');
};
const change = async (selector, value) => {
  get(selector).value = value;
  get(selector).dispatchEvent(new window.Event('change', { bubbles: true }));
  await locks;
};
const type = async (selector, value) => {
  const form = get(selector);
  assert(form);
  (form.elements.answer || form.elements.word).value = value;
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await locks;
};
const end = (count = 1) => { for (let i = 0; i < count; i++) playback.dispatchEvent(new window.Event('ended')); };

assert.match(content(), /Английский в ситуациях/);
await go('course/read');
const trainExample = getAll('.indexed-words > li')[2].querySelector('.card-example');
assert.equal(trainExample.querySelector('.scene-illustration').getAttribute('src'), 'assets/animation/w-3.webp');
assert.equal(trainExample.querySelector('.example-bubble p').textContent, 'The last train leaves at midnight.');
assert.equal(trainExample.querySelector('.phonetics').textContent, '[ðə lɑːst treɪn liːvz ət ˈmɪdnaɪt]');
await go('settings');
assert.equal(get('#dailyLimit').value, '12', 'старый лимит 4 приведён к ближайшему допустимому 12');
await change('#pilotMinutes', '5');
assert.equal(saved().settings.pilotMinutes, 5);
assert.equal(saved().settings.dailyLimit, 12, 'приведённый лимит сохраняется');
await go('pilot');
assert.equal(document.querySelectorAll('.pilot-tile').length, 6);
assert.match(content(), /из 5 мин/);
await go('pilot/cafe');
assert.match(content(), /Слова для этой ситуации/);
await act('begin');
assert.match(content(), /Первое прослушивание/);
assert(!get('.pilot-transcript') && !get('.pilot-choices'));
await change('#pilot-rate', '0.85');
await click('[data-audio="pilot-sequence:cafe-practice:3"]');
end(3);
assert(!get('.pilot-choices'));
end();
assert(get('.pilot-choices'));
assert.equal(clips.filter(([, speed]) => speed === 0.85).length, 4);
await act('choose', '1');
assert(get('.pilot-transcript'));
assert.equal(getAll('.pilot-transcript .phonetics').length, 4);
assert.match(content(), /Кофе и воду/);
assert.equal(saved().pilot.scenes.cafe.tasks.practice.correct, false);
await act('step', 'transfer');
assert(!get('.pilot-transcript'));
await click('[data-audio="pilot-sequence:cafe-transfer:3"]');
end(4);
await act('choose', '0');
assert.match(content(), /Can I pay in cash/);
await act('step', 'A0');
for (const index of [0, 1, 2]) await act('place', String(index));
await act('check-order');
assert(get('.card-analysis'));
await click('[data-explanation-language=en]');
assert.equal(get('.card-analysis [data-explanation-copy=en]').hidden, false);
await act('step', 'A1');
await type('#pilot-answer', 'Can I pay in cash?');
assert.match(content(), /Совпало/);
await act('step', 'A2');
await type('#pilot-answer', 'Would you like ice in your water?');
await act('step', 'phrases');
assert(saved().pilot.scenes.cafe.finished);
assert(!Object.keys(saved().cards).length);

const phrase = scenes[0].phrases.find(item => item.word === 'pay');
await go('pilot/' + phrase.id);
await type('#pilot-answer', 'Could I pay by card?');
assert(get('.feedback.correct'));
assert(get('.card-analysis') && get('[data-action="pilot-hint"]'));
assert.equal(get('.example > img.scene-illustration').getAttribute('src'), 'assets/animation/p-' + phrase.id + '.webp');
await act('grade', '3');
assert(saved().cards[phrase.id]);
assert(!saved().cards['write-' + phrase.baseWord.rank]);
assert.match(content(), /Ответ сохранён/);
await go('review');
assert.match(content(), /Фразы из ситуаций/);
await go('coverage/cash');
assert.match(content(), /Заказ в кафе/);
assert.match(content(), /Новый диалог/);

const state = saved();
state.pilot.scenes.cafe.finished = '2026-01-01';
state.cards[phrase.id].due = '2026-01-02T01:00:00Z';
localStorage.setItem(key, JSON.stringify(state));
await go('pilot/due');
assert.match(content(), /заплатить картой/);
await go('pilot/cafe/day7');
assert.match(content(), /Вспомнить слово/);
await act('choose', '0');
assert.match(content(), /одна попытка/);
await click('[data-audio="pilot:cafe-check-7"]');
end();
assert(!get('[data-audio="pilot:cafe-check-7"]'));
await act('choose', '0');
await type('#pilot-answer', scenes[0].checks.day7.production.answer);
await act('check-production', '1');
assert.match(content(), /Итог проверки/);
assert.equal(saved().pilot.scenes.cafe.checks[7].heard, true);
assert.equal(saved().pilot.scenes.cafe.checks[7].production, true);
await go('pilot/cafe/day28');
assert.match(content(), /Вспомнить слово/);

const prior = saved();
const water = scenes[0].phrases.find(item => item.word === 'water');
for (const stage of blocks[0].stages.slice(0, 2)) {
  for (const card of cardsByStage[stage.id]) prior.passed[card.id] = true;
}
prior.cards['write-' + water.baseWord.rank] = { ...prior.cards[phrase.id], due: '2026-01-03T01:00:00Z' };
prior.passed['write-' + water.baseWord.rank] = true;
localStorage.setItem(key, JSON.stringify(prior));
await go('review');
await click('[data-mode=review]');
await wait();
assert.match(content(), /вод/);
await type('#response', 'water');
await click('[data-action=grade][data-value="3"]');
assert.match(content(), /Сказать фразу/);
assert.match(content(), /воды/);
await act('dismiss');
assert.match(content(), /Тренировка завершена/);
assert(!saved().cards[water.id]);
assert.equal(saved().settings.pilotMinutes, 5);
assert.equal(saved().settings.explanationLanguage, 'en');
await go('dialogue/1');
await click('[data-mode="practice-dialogue"]');
await wait();
assert(!get('.scene-illustration'));
await reveal();
assert.equal(get('.card-example img.scene-illustration').getAttribute('src'), 'assets/animation/d-1-1.webp');
assert(get('.card-analysis'));
const recallCards = cardsByStage[blocks[0].stages[0].id].slice(0, 3);
const recallState = saved();
const template = { ...recallState.cards[phrase.id] };
recallState.cards = {};
for (const card of recallCards) recallState.cards[card.id] = { ...template, due: '2026-01-02T01:00:00Z', state: 1, reps: 1, learning_steps: 0 };
localStorage.setItem(key, JSON.stringify(recallState));
await go('review');
await click('[data-mode=review]');
await wait();
const firstPrompt = get('.session-prompt').textContent;
const firstCard = recallCards.find(card => card.prompt === firstPrompt);
assert(firstCard, 'первая карточка найдена в курсе');
await type('#response', 'неверно');
await click('[data-action=grade][data-value="1"]');
await wait();
const returned = saved().cards[firstCard.id];
const minutesAhead = (new Date(returned.due) - new Date()) / 60000;
assert(minutesAhead > 0 && minutesAhead <= 15, 'срок возврата в пределах пятнадцати минут');
await type('#response', 'неверно');
await click('[data-action=grade][data-value="1"]');
await wait();
shiftClock(2 * 60 * 1000);
await type('#response', 'неверно');
await click('[data-action=grade][data-value="1"]');
await wait();
assert.equal(get('.session-prompt').textContent, firstPrompt, 'карточка вернулась в сессию после минутного шага');

const priorityState = saved();
const [older, newer, difficult] = recallCards;
const priorityNow = Date.now();
const settledCard = { ...template, state: 2, reps: 4, learning_steps: 0 };
priorityState.cards = {
  [newer.id]: { ...settledCard, due: new Date(priorityNow - 3 * MINUTE), difficulty: 4, lapses: 0 },
  [older.id]: { ...settledCard, due: new Date(priorityNow - 5 * MINUTE), difficulty: 3, lapses: 1,
    again_reviews: [priorityNow - 15 * DAY, priorityNow - 2 * DAY] },
  [difficult.id]: { ...settledCard, due: new Date(priorityNow - MINUTE), difficulty: 8, lapses: 1,
    again_reviews: [priorityNow - 14 * DAY + MINUTE, priorityNow - DAY] },
};
localStorage.setItem(key, JSON.stringify(priorityState));
await go('review');
await click('[data-mode=review]');
await wait();
assert.equal(get('.session-prompt').textContent, difficult.prompt, 'трудная карточка идёт первой');
await reveal();
await click('[data-action=grade][data-value="1"]');
const flagged = saved().cards[difficult.id];
assert.equal(flagged.problem_category, 'repeated_again');
assert.equal(flagged.again_reviews.length, 3);
assert.equal(flagged.due, reviewChoices(priorityState.cards[difficult.id], new Date(flagged.last_review))[Rating.Again]
  .card.due.toISOString(), 'пометка сохраняет рассчитанный FSRS срок');
assert.equal(get('.session-prompt').textContent, older.prompt, 'при равной сложности более ранний срок идёт первым');
await reveal();
await click('[data-action=grade][data-value="1"]');
assert.equal(saved().cards[older.id].problem_category, undefined);
assert.equal(saved().cards[older.id].again_reviews.length, 2, 'провал за пределами двух недель не учитывается');
assert.equal(get('.session-prompt').textContent, newer.prompt);

const dialogue = dialogueById.get('1');
const dialogueReplies = dialogueCardIds(dialogue.id);
const dialogueTopic = blocks[0].topics.indexOf(dialogue.topic) + 1;
const catalogRoute = 'course/' + dialogue.stageId + '/' + dialogueTopic;
const detailRoute = 'dialogue/' + dialogue.id;
const dialogueTile = 'a[href="#' + detailRoute + '"]';
const reminder = /Рекомендуем повторить/;
const dialogueState = saved();
delete dialogueState.dialogues;
dialogueState.cards = {};
for (const id of dialogueReplies) {
  delete dialogueState.passed[id];
  dialogueState.cards[id] = { ...settledCard, due: new Date(Date.now() - DAY) };
}
localStorage.setItem(key, JSON.stringify(dialogueState));
await go(catalogRoute);
assert.doesNotMatch(get(dialogueTile).textContent, reminder, 'непройденный диалог не напоминает о повторении');
await go(detailRoute);
await click('[data-mode=dialogue]');
await wait();
await reveal();
await click('[data-action=grade][data-value="3"]');
assert.equal(saved().dialogues?.[dialogue.id], undefined, 'одной реплики недостаточно');
await reveal();
await click('[data-action=grade][data-value="3"]');
const dialogueProgress = () => saved().dialogues?.[dialogue.id];
const nextDate = days => dayKey(shiftDay(new Date(), days));
assert.deepEqual(dialogueProgress(), { reviews_done: 0, next_review_date: nextDate(2) });
const replySchedule = saved().cards;
shiftClock(DAY);
await go(catalogRoute);
assert.doesNotMatch(get(dialogueTile).textContent, reminder, 'первый день ещё рано');
shiftClock(DAY);
await go(detailRoute);
assert.match(content(), reminder, 'на второй день пометка видна на карточке диалога');
await go(catalogRoute);
assert.match(get(dialogueTile).textContent, reminder, 'пометка также видна в списке');
await go(detailRoute);
await click('[data-audio^="sequence:"]:not([data-dialogue-review])');
end(dialogue.turns.length);
await locks;
assert.equal(dialogueProgress().reviews_done, 0, 'обычное прослушивание не двигает расписание');
await click('[data-dialogue-review]');
end(dialogue.turns.length - 1);
assert.equal(dialogueProgress().reviews_done, 0, 'прерванное повторение не засчитывается');
end();
await locks;
assert.deepEqual(dialogueProgress(), { reviews_done: 1, next_review_date: nextDate(7) });
assert.deepEqual(saved().cards, replySchedule, 'повторение диалога не меняет FSRS реплик');

shiftClock(7 * DAY);
await go(catalogRoute);
assert.match(get(dialogueTile).textContent, reminder, 'в назначенный день пометка видна');
shiftClock(DAY);
await go(detailRoute);
assert.doesNotMatch(content(), reminder, 'при просрочке меньше четверти интервала пометка скрыта');
shiftClock(DAY);
await go(catalogRoute);
assert.match(get(dialogueTile).textContent, reminder, 'после четверти интервала пометка снова видна');

for (const [index, days] of [21, 60, 180, null].entries()) {
  await go(detailRoute);
  await click('[data-dialogue-review]');
  end(dialogue.turns.length);
  await locks;
  assert.deepEqual(dialogueProgress(), { reviews_done: index + 2, next_review_date: days === null ? null : nextDate(days) });
  if (days !== null) {
    shiftClock(days * DAY);
    await go(catalogRoute);
    assert.match(get(dialogueTile).textContent, reminder);
  }
}
assert.doesNotMatch(content(), reminder, 'лестница завершается после пятого возврата');

const legacyDialogue = dialogueById.get('2');
const legacy = saved();
for (const id of dialogueCardIds(legacyDialogue.id)) {
  legacy.passed[id] = true;
  legacy.cards[id] = { ...settledCard, last_review: new Date(Date.now() - 2 * DAY) };
}
localStorage.setItem(key, JSON.stringify(legacy));
await go('dialogue/' + legacyDialogue.id);
assert.match(content(), reminder, 'старый прогресс без новых полей сохраняет срок от последней оценки');

assert.match(content(), /Шаг 1 из 7/);
const dialogueSteps = get('[role="progressbar"][aria-label="Шаги диалога"]');
assert.equal(dialogueSteps.getAttribute('aria-valuenow'), '1');
assert.equal(dialogueSteps.getAttribute('aria-valuemax'), '7');
assert(get('.dialogue-script') && get('[data-mode="practice-dialogue"]'));
await click('[data-action="begin-dialogue-lesson"]');
assert.deepEqual(saved().dialogues[legacyDialogue.id], { current_step: 1, reviews_done: 0, next_review_date: dayKey() });

const guidedRoute = 'dialogue/' + legacyDialogue.id + '/steps';
const guidedSchedule = saved().cards;
const guidedAudio = '[data-dialogue-lesson-audio]';
for (const step of [1, 2, 3, 4, 5, 6, 7]) {
  if (step === 1) await wait();
  assert.equal(location.hash, '#' + guidedRoute);
  assert.match(content(), new RegExp('Шаг ' + step + ' из 7'));
  assert.equal(Boolean(get('.transcript')), step !== 1 && step !== 7);
  assert.equal(Boolean(get(guidedAudio)), step !== 3 && step !== 6);
  assert.equal(getAll('.transcript [data-audio]').length, 0);
  assert.equal(saved().dialogues[legacyDialogue.id].current_step, step);
  if (step === 2) {
    await go('today');
    await go(guidedRoute);
    assert.match(content(), /Шаг 2 из 7/);
    assert.deepEqual(getAll('#dialogue-rate option').map(option => Number(option.value)), [0.75, 1, 1.25]);
    await change('#dialogue-rate', '0.75');
  }
  if (step === 3) {
    const revealTranslation = '[data-action="toggle-dialogue-translation"]';
    const translations = getAll('[data-dialogue-translation]');
    assert.equal(translations.length, legacyDialogue.turns.length);
    assert(translations.every(node => node.hidden));
    await click(revealTranslation);
    assert(translations.every(node => !node.hidden));
    assert.equal(translations[0].textContent, legacyDialogue.turns[0].ru);
    await click(revealTranslation);
    assert(translations.every(node => node.hidden));
  } else {
    assert(!get('[data-dialogue-translation]'));
  }
  if (get(guidedAudio)) {
    const previousClips = clips.length;
    await click(guidedAudio);
    end(legacyDialogue.turns.length);
    await locks;
    assert.deepEqual(clips.slice(previousClips).map(([, speed]) => speed),
      legacyDialogue.turns.map(() => step === 1 ? 1 : 0.75));
  }
  if (step === 5 || step === 7) {
    const singleReply = '[data-audio="dialogue:' + legacyDialogue.id + ':1"]';
    await click(singleReply);
    assert.deepEqual(clips.at(-1), ['assets/audio-gb/dialogue/' + legacyDialogue.id + '-1.mp3', 0.75]);
    end();
    await locks;
  }
  await click('[data-action="next-dialogue-step"]');
}
await wait();
assert.match(content(), /Диалог пройден/);
assert(saved().dialogues[legacyDialogue.id].full_algorithm_completed);
assert.equal(saved().dialogues[legacyDialogue.id].next_review_date, dayKey());
assert.deepEqual(saved().cards, guidedSchedule, 'семь шагов оставляют расписание FSRS прежним');

const liteToggle = '[data-action="begin-dialogue-lesson"][data-mode="lite"]';
await go('dialogue/3');
assert(get(liteToggle)?.disabled, 'Лайт закрыт до полного прохода');
const liteHint = get(liteToggle).getAttribute('aria-describedby');
assert.match(get('#' + liteHint).textContent, /семь шагов/);
await go('dialogue/3/lite');
assert(get(liteToggle)?.disabled, 'прямая ссылка не открывает Лайт');
assert(!get('[data-action="next-dialogue-step"]'));

const completedRoute = 'dialogue/' + legacyDialogue.id;
await go(completedRoute);
assert(get('[data-dialogue-main-play]'));
assert(get('.dialogue-script') && !get('.dialogue-script').open);
assert.equal(get(liteToggle).disabled, false);
await click(liteToggle);
await wait();
const liteRoute = completedRoute + '/lite';
assert.equal(location.hash, '#' + liteRoute);
assert.match(content(), /Шаг 1 из 4/);
assert.match(content(), /Послушайте без текста/);
assert(!get('.transcript'));
await click('[data-action="next-dialogue-step"]');
assert.match(content(), /Шаг 2 из 4/);
assert.match(content(), /Послушайте с текстом/);
assert(get('.transcript'));

await go(completedRoute);
const previousClips = clips.length;
const backgroundButton = '[data-dialogue-background]';
const backgroundStop = '#dialogue-background-stop';
await click(backgroundButton);
const backgroundPlayer = playback;
assert.equal(get(backgroundButton).getAttribute('aria-pressed'), 'true');
assert.equal(get(backgroundStop).hidden, false);
const previousPauses = pauses.length;
await go('today');
assert.equal(pauses.length, previousPauses, 'навигация не ставит фоновый звук на паузу');
end(legacyDialogue.turns.length);
await locks;
assert.deepEqual(clips.slice(previousClips).map(([src]) => src), [
  ...legacyDialogue.turns.map((_, index) => 'assets/audio-gb/dialogue/' + legacyDialogue.id + '-' + index + '.mp3'),
  'assets/audio-gb/dialogue/' + legacyDialogue.id + '-0.mp3',
]);
assert.equal(playback, backgroundPlayer);
await go(liteRoute);
assert.match(content(), /Шаг 2 из 4/, 'фон сохраняет текущий шаг');
await click('[data-action="next-dialogue-step"]');
assert.match(content(), /Шаг 3 из 4/);
assert.match(content(), /Послушайте ещё раз с текстом/);
assert(get('.transcript'));
await click('[data-action="next-dialogue-step"]');
assert.match(content(), /Шаг 4 из 4/);
assert.match(content(), /Послушайте и повторите без текста/);
assert(!get('.transcript'));
assert.equal(pauses.length, previousPauses, 'смена шага сохраняет фоновый звук');
await click('[data-action="next-dialogue-step"]');
await wait();
assert.equal(location.hash, '#' + completedRoute);
assert(get('[data-dialogue-main-play]'));
assert.equal(get(backgroundButton).getAttribute('aria-pressed'), 'true');
assert.equal(saved().dialogues[legacyDialogue.id].lite_step, 1);
await go('today');
await click(backgroundStop);
assert.equal(get(backgroundStop).hidden, true);
assert.equal(pauses.at(-1), backgroundPlayer);
const stoppedClips = clips.length;
end(legacyDialogue.turns.length);
assert.equal(clips.length, stoppedClips);
assert.equal(saved().dialogues[legacyDialogue.id].next_review_date, dayKey());
assert.deepEqual(saved().cards, guidedSchedule, 'Лайт и фон оставляют расписание FSRS прежним');

await go('course/read');
await click('[data-mode="practice-words"]');
await wait();
await reveal();
assert.deepEqual(getAll('#card-tag option').map(option => option.textContent), ['Без метки', 'Путаю', 'Не идёт', 'Хочу в речь']);
await change('#card-tag', 'lilac');
await go('review');
assert(get('a[href="#tagged"]'));
const selectedRank = recallCards[0].id;
for (const [result, streak] of [['success', 1], ['again', 0], ['success', 1], ['success', 2], ['success', 3]]) {
  await go('tagged');
  assert.equal(getAll('.word-list li').length, 1);
  assert.match(content(), /Путаю/);
  assert.doesNotMatch(content(), /Можно снять метку/);
  await click('[data-mode="practice-tagged"]');
  await wait();
  assert.equal(get('.session-prompt').textContent, recallCards[0].prompt);
  await reveal();
  await click('[data-action="next-practice"][data-value="' + result + '"]');
  assert.equal(saved().tags[selectedRank].consecutive_successful_reviews, streak);
}
assert.match(get('#toast').textContent, /Можно снять метку/);
await go('tagged');
assert.match(content(), /Три успешных ответа подряд. Можно снять метку/);
await click('[data-action="remove-tag"]');
assert.equal(saved().tags[selectedRank], undefined);
assert.deepEqual(saved().cards, guidedSchedule, 'метки и свободный прогон не влияют на расписание');

const consolidationFixture = saved();
const knownWords = cardsByStage.read.slice(0, 30);
const consolidationTime = new Date();
for (const card of knownWords) {
  consolidationFixture.cards[card.id] = { ...settledCard, due: new Date(+consolidationTime + DAY), last_review: consolidationTime };
}
consolidationFixture.cards[knownWords[0].id].problem_category = 'repeated_again';
consolidationFixture.tags[knownWords[1].id] = { tag_color: 'peach', consecutive_successful_reviews: 0 };
localStorage.setItem(key, JSON.stringify(consolidationFixture));
const consolidationSchedule = saved().cards;
await go('problems/repeated_again');
assert.equal(getAll('.word-list li').length, 1);
assert.match(get('.word-list li').textContent, /Три ошибки за две недели/);
await go('problems/peach');
assert.equal(getAll('.word-list li').length, 1);
assert.match(get('.word-list li').textContent, /Не идёт/);
const consolidationStart = '[data-mode="practice-consolidate"]';
await click(consolidationStart);
await wait();
await reveal();
shiftClock(6 * MINUTE);
window.dispatchEvent(new window.Event('focus'));
assert.match(content(), /Закреп завершён/);
assert.equal(saved().days[dayKey()]?.consolidated?.length ?? 0, 0);

await go('problems');
await click(consolidationStart);
await wait();
const consolidationPrompts = [];
for (let index = 0; index < 27; index++) {
  consolidationPrompts.push(get('.session-prompt').textContent);
  await reveal();
  await click('[data-action="next-practice"][data-value="' + (index % 2 ? 'again' : 'success') + '"]');
}
assert.equal(new Set(consolidationPrompts.slice(0, 25)).size, 25);
assert.deepEqual(consolidationPrompts.slice(-2), knownWords.slice(0, 2).map(card => card.prompt));
assert.match(content(), /Закреп завершён/);
assert.equal(saved().days[dayKey()].consolidated.length, 25);
assert.equal(saved().days[dayKey()].consolidation_bonus.length, 2);
assert.deepEqual(saved().cards, consolidationSchedule, 'закреп не меняет ни одной даты FSRS');
await go('problems');
assert(!get(consolidationStart), 'дневной лимит сохраняется при повторном входе');
shiftClock(DAY);
await go('review');
await go('problems');
assert(get(consolidationStart), 'на следующий день закреп доступен снова');

const deckFixture = saved();
const resetCard = knownWords[0];
const keepCard = cardsByStage.write[1];
const pastDue = new Date(Date.now() - DAY);
deckFixture.cards = {
  [resetCard.id]: { ...settledCard, due: pastDue, difficulty: 9 },
  [keepCard.id]: { ...settledCard, due: pastDue, difficulty: 2 },
};
deckFixture.passed[resetCard.id] = true;
deckFixture.passed[keepCard.id] = true;
delete deckFixture.passed[knownWords[3].id];
deckFixture.tags[resetCard.id] = { tag_color: 'lilac', consecutive_successful_reviews: 1 };
deckFixture.tags[keepCard.id] = { tag_color: 'lime', consecutive_successful_reviews: 0 };
deckFixture.days[dayKey()] = { introduced: 0, answers: 0 };
localStorage.setItem(key, JSON.stringify(deckFixture));
await go('decks/read');
await change('#deck-limit', '2');
assert.equal(get('[data-effective-deck-limit]').textContent, '2');
await go('decks');
assert.deepEqual(getAll('#dailyLimit option').map(option => Number(option.value)),
  Array.from({ length: 19 }, (_, index) => index + 12), 'общий лимит — единственная шкала 12–30 шаг 1');
await change('#dailyLimit', '12');
assert.equal(saved().settings.dailyLimit, 12);
assert.match(content(), /К повторению · 2. Новых сегодня · 2/);
await change('#dailyLimit', '11');
assert.equal(saved().settings.dailyLimit, 12, 'значение ниже шкалы не сохраняется');
await change('#dailyLimit', '31');
assert.equal(saved().settings.dailyLimit, 12, 'значение выше шкалы не сохраняется');
await change('#dailyLimit', '30');
assert.equal(saved().settings.dailyLimit, 30);
assert.match(content(), /К повторению · 2. Новых сегодня · 2/);
await change('#dailyLimit', '12');
await go('decks/read');
await click('[data-deck-pause]');
assert.equal(get('[data-effective-deck-limit]').textContent, '0');
await go('decks');
assert.match(content(), /К повторению · 2. Новых сегодня · 0/);
await click('[data-mode="common"]');
await wait();
assert.equal(get('.session-prompt').textContent, resetCard.prompt);
await reveal();
await click('[data-action="exclude-card"]');
assert.equal(get('.session-prompt').textContent, keepCard.prompt, 'общая очередь собрана из двух колод');
await reveal();
await click('[data-action="grade"][data-value="3"]');
assert.match(content(), /Тренировка завершена/, 'в общей очереди не осталось дублей');
assert.deepEqual(saved().cards[resetCard.id], JSON.parse(JSON.stringify(deckFixture.cards[resetCard.id])),
  'исключение оставляет историю карточки');

await go('decks/read');
assert.match(content(), /Вернуть в колоду/);
await go('decks');
assert.match(content(), /К повторению · 0. Новых сегодня · 0/);
await go('decks/read');
await click('[data-action="restore-card"]');
assert(!get('[data-action="restore-card"]'));
await go('decks');
assert.match(content(), /К повторению · 1. Новых сегодня · 0/);

await go('decks/read');
const beforeDeckReset = saved();
const submitReset = async word => {
  const form = get('#reset-deck');
  form.elements.confirmation.value = word;
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await locks;
};
await submitReset('сброс');
assert.deepEqual(saved(), beforeDeckReset);
await submitReset('СБРОС');
const afterDeckReset = saved();
assert.equal(afterDeckReset.cards[resetCard.id], undefined);
assert.equal(afterDeckReset.tags[resetCard.id], undefined);
assert(cardsByStage.read.every(card => !afterDeckReset.passed[card.id]));
assert.deepEqual(afterDeckReset.cards[keepCard.id], beforeDeckReset.cards[keepCard.id]);
assert.deepEqual(afterDeckReset.tags[keepCard.id], beforeDeckReset.tags[keepCard.id]);
assert.equal(afterDeckReset.passed[keepCard.id], true);
assert.deepEqual(afterDeckReset.dialogues, beforeDeckReset.dialogues);
assert.deepEqual(afterDeckReset.pilot, beforeDeckReset.pilot);
assert.equal(afterDeckReset.decks.read.new_limit, 2);
assert.equal(afterDeckReset.decks.read.is_paused, true);

await click('[data-deck-pause]');
await go('decks');
assert.match(content(), /К повторению · 0. Новых сегодня · 2/);
await click('[data-mode="common"]');
await wait();
for (let index = 0; index < 2; index++) await click('[data-action="next-intro"]');
for (let index = 0; index < 2; index++) {
  await reveal();
  await click('[data-action="grade"][data-value="3"]');
}
assert.match(content(), /Тренировка завершена/);
assert.equal(saved().days[dayKey()].introducedByDeck.read, 2);
await go('decks');
assert.match(content(), /К повторению · 0. Новых сегодня · 0/);

const dialogueDeckReset = saved();
await go('decks/dialogues');
await submitReset('СБРОС');
assert.equal(saved().dialogues[legacyDialogue.id], undefined, 'сброс колоды диалогов очищает шаги и сроки её диалогов');
assert.deepEqual(saved().cards[keepCard.id], dialogueDeckReset.cards[keepCard.id]);

await go('course');
const packTiles = getAll('[data-pack-id]');
assert.equal(packTiles.length, 8);
assert.deepEqual(packTiles.map(tile => Number(tile.querySelector('h2').textContent.split('·')[1].replace(/\D/g, ''))),
  [1000, 2000, 2600, 3300, 4100, 4800, 5500, 6200]);
assert.equal(getAll('[data-pack-state="soon"]').length, 5);
for (const tile of getAll('[data-pack-state="soon"]')) {
  assert.match(tile.textContent, /Скоро/);
  assert.doesNotMatch(tile.textContent, /%|Закрыто|lock/);
  assert(!tile.querySelector('a, button, [role="progressbar"]'));
}
assert.deepEqual(packedBlocks.map(block => [block.pack_id, block.words.length]), [[1, 1000], [2, 1000], [3, 620]]);
assert.deepEqual(packs.map(pack => pack.readCards.length), [1000, 1000, 600, 20, 0, 0, 0, 0]);
for (const stageId of ['spoken-read', 'spoken-write']) {
  assert.deepEqual(packedCardsByStage[stageId].map(card => card.id), cardsByStage[stageId].map(card => card.id));
  assert(packedCardsByStage[stageId].slice(600).every(card => card.pack_id === 4));
}

const packFixture = saved();
for (const block of blocks.slice(0, 2)) {
  for (const stage of block.stages) {
    for (const card of cardsByStage[stage.id]) packFixture.passed[card.id] = true;
  }
  for (const item of block.dialogues) packFixture.dialogues[item.id] = { full_algorithm_completed: true };
}
const reservedWord = cardsByStage['spoken-read'][600];
packFixture.cards = { [reservedWord.id]: { ...settledCard, due: pastDue } };
localStorage.setItem(key, JSON.stringify(packFixture));
await go('course/spoken-read/24');
assert.equal(getAll('.indexed-words > li').at(-1).querySelector('.word-rank').textContent, '600');
assert.match(content(), /Страница 24 из 24/);
await go('review');
await click('[data-mode="review"]');
await wait();
assert.equal(get('.session-prompt').textContent, reservedWord.prompt, 'начатая карточка из четвёртой партии возвращается по прежнему ID');
assert.deepEqual(saved().cards[reservedWord.id], JSON.parse(JSON.stringify(packFixture.cards[reservedWord.id])));

const gateFixture = saved();
const lastBaseDialogue = blocks[0].dialogues.at(-1);
const lastBaseNew = cardsByStage.read.at(-1);
const lastBaseActive = cardsByStage.write.at(-1);
gateFixture.dialogues[lastBaseDialogue.id] = { current_step: 7 };
delete gateFixture.passed[lastBaseNew.id];
gateFixture.decks.read.is_paused = true;
for (const card of cardsByStage.read.slice(0, 199)) {
  gateFixture.cards[card.id] = { ...settledCard, due: new Date(Date.now() + DAY), state: 1 };
}
localStorage.setItem(key, JSON.stringify(gateFixture));
await go('course/base');
assert.match(get('[data-pack-signal="2"]').textContent, /Осталось · 1/, 'пауза не засчитывает новое слово как введённое');
assert.match(get('[data-pack-signal="1"]').textContent, /199 \/ 200/);
assert(get('[data-pack-signal="1"] button').disabled);
await go('course/base/module2');
assert(!get('a[href="#tagged"]'), 'прямая ссылка соблюдает порог модуля 2');

gateFixture.passed[lastBaseNew.id] = true;
const thresholdCard = cardsByStage.read[199];
gateFixture.cards[thresholdCard.id] = { ...settledCard, due: new Date(Date.now() + DAY), state: 3 };
localStorage.setItem(key, JSON.stringify(gateFixture));
await go('course/base');
assert.match(get('[data-pack-signal="1"]').textContent, /200 \/ 200/);
assert(get('a[href="#course/base/module2"]'));
assert.match(get('[data-pack-signal="2"]').textContent, /Все слова введены/);
assert.match(get('[data-pack-signal="3"]').textContent, /Осталось · 1/);
await go('course/base/module2');
assert(get('a[href="#tagged"]') && get('a[href="#problems"]') && get('a[href="#decks"]'));
await go('course');
const secondPack = '[data-pack-id="2"]';
assert(get(secondPack + ' button').disabled);
const reason = get(secondPack + ' button').getAttribute('aria-describedby');
assert.match(get('#' + reason).textContent, /оставшихся диалогах/);
for (const route of ['course/voa', 'course/voa-read', 'dialogue/' + blocks[1].dialogues[0].id]) {
  await go(route);
  assert.match(content(), /Ступень пока закрыта/);
  assert.match(content(), /оставшихся диалогах/);
}

delete gateFixture.passed[lastBaseActive.id];
localStorage.setItem(key, JSON.stringify(gateFixture));
await go('dialogue/' + lastBaseDialogue.id + '/steps');
assert.match(content(), /Шаг 7 из 7/);
await click('[data-action="next-dialogue-step"]');
await wait();
await go('course');
assert(get(secondPack + ' button').disabled);
assert.match(get(secondPack).textContent, /Перевод в актив/);
const completedFixture = saved();
completedFixture.passed[lastBaseActive.id] = true;
localStorage.setItem(key, JSON.stringify(completedFixture));
await go('course/voa');
assert.doesNotMatch(content(), /Ступень пока закрыта/);
await go('course');
assert.equal(get('[data-pack-id="1"]').dataset.packState, 'complete');
assert(get(secondPack + ' a[href="#course/voa"]'));

const originalDialogues = packs[0].dialogues;
try {
  packs[0].dialogues = [];
  await go('course/base');
  assert(get('[data-pack-signal="1"]') && get('[data-pack-signal="2"]'));
  assert(!get('[data-pack-signal="3"]'), 'у ступени без диалогов нет сигнала 3');
} finally {
  packs[0].dialogues = originalDialogues;
}

const activeWord = cardsByStage.write[1];
const recognitionWord = cardsByStage.read[1];
const exerciseFixture = saved();
exerciseFixture.cards = {
  [activeWord.id]: { ...settledCard, due: pastDue },
  [recognitionWord.id]: { ...settledCard, due: new Date(Date.now() + DAY) },
};
localStorage.setItem(key, JSON.stringify(exerciseFixture));
await go('review');
await click('[data-mode="review"]');
await wait();
await reveal();
const closedExercise = '[data-active-exercise-closed]';
assert(get(closedExercise).disabled);
await click(closedExercise);
assert(!get('#active-exercise') && !get('#active-phrase'), 'показ ответа закрывает доступ к упражнению');
assert.deepEqual(saved().cards, JSON.parse(JSON.stringify(exerciseFixture.cards)));

await go('review');
await click('[data-mode="review"]');
await wait();
assert.equal(get('#active-exercise').open, false);
get('#active-exercise').open = true;
assert.match(get('#active-exercise strong').textContent, /./);
assert(!get('#active-exercise').textContent.includes(activeWord.word.example.sentence), 'английский образец скрыт до ответа');
get('#active-phrase').value = 'An unfinished sentence';
await type('#response', activeWord.word.en);
assert(get(closedExercise).disabled && !get('#active-phrase'));
assert.match(content(), /An unfinished sentence/);
assert.match(content(), /Подходит ли слово по смыслу/);
assert.deepEqual(saved().cards, JSON.parse(JSON.stringify(exerciseFixture.cards)));
await click('[data-action="grade"][data-value="3"]');
const gradedWord = saved().cards[activeWord.id];
assert.deepEqual(gradedWord, JSON.parse(JSON.stringify(
  reviewChoices(exerciseFixture.cards[activeWord.id], new Date(gradedWord.last_review))[Rating.Good].card
)), 'срок рассчитывается только по оценке слова');
assert.deepEqual(saved().cards[recognitionWord.id], JSON.parse(JSON.stringify(exerciseFixture.cards[recognitionWord.id])));

const speechProgress = saved();
const speechButton = name => '[data-action="speaking-' + name + '"]';
const enterSpeechDraft = value => {
  const field = get('#speech-draft');
  field.value = value;
  field.dispatchEvent(new window.Event('input', { bubbles: true }));
};
await go('course');
assert(get('a[href="#speaking"]'));
await go('speaking');
assert.equal(getAll('a[href^="#speaking/"]').length, 4);
await go('speaking/first');
await click(speechButton('start'));
assert.match(get('#speech-clock').textContent, /0:30/);
enterSpeechDraft('Hello, do you work here?');
shiftClock(29_000);
window.dispatchEvent(new window.Event('focus'));
assert.match(get('#speech-clock').textContent, /0:01/);
shiftClock(1000);
window.dispatchEvent(new window.Event('focus'));
assert.match(content(), /Время вышло/);
assert.match(content(), /Hello, do you work here\?/);
assert(!get('#speech-draft'));

await go('speaking/mini');
const miniDialogue = blocks[0].dialogues[0];
assert(!content().includes(miniDialogue.turns[1].en));
assert(!content().includes(miniDialogue.turns[2].en));
enterSpeechDraft('Very well, thank you.');
await click(speechButton('panic'));
assert(get('#panic-reply').textContent.includes(miniDialogue.turns[1].en));
assert.equal(get('#speech-draft').value, 'Very well, thank you.');
await click(speechButton('reveal'));
assert.equal(getAll('.speaking-turns > li').length, 3);
assert(content().includes(miniDialogue.turns[2].en));
assert(get('[data-audio="dialogue:' + miniDialogue.id + ':2"]'));

await go('speaking/aside');
const asideExample = cardsByStage.read[4].word.example;
assert(content().includes(asideExample.translation));
assert(!content().includes(asideExample.sentence));
await click(speechButton('reveal'));
assert(content().includes(asideExample.sentence));
assert(get('[data-audio="example:5"]'));
await click(speechButton('next'));
assert(!content().includes(asideExample.translation) && !get('[data-audio="example:5"]'));

let microphoneRequests = 0;
const tracks = [];
const releasedAudio = [];
const media = () => {
  const track = { stopped: false, stop() { this.stopped = true; } };
  tracks.push(track);
  return { getTracks: () => [track] };
};
let resolveMicrophone;
let deferMicrophone = false;
Object.defineProperty(window.navigator, 'mediaDevices', {
  value: { getUserMedia: constraints => {
    assert.deepEqual(constraints, { audio: true });
    microphoneRequests += 1;
    return deferMicrophone ? new Promise(resolve => { resolveMicrophone = resolve; }) : Promise.resolve(media());
  } },
});
window.MediaRecorder = class extends window.EventTarget {
  state = 'inactive';
  mimeType = 'audio/webm';
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    queueMicrotask(() => {
      const chunk = new window.Event('dataavailable');
      Object.defineProperty(chunk, 'data', { value: new Blob(['voice']) });
      this.dispatchEvent(chunk);
      this.dispatchEvent(new window.Event('stop'));
    });
  }
};
window.URL.createObjectURL = blob => {
  assert.equal(blob.type, 'audio/webm');
  return 'blob:https://example.test/recording';
};
window.URL.revokeObjectURL = url => releasedAudio.push(url);
await go('speaking/monologue');
assert.deepEqual(getAll('#speech-duration option').map(option => Number(option.value)), [60, 120, 180]);
await change('#speech-duration', '120');
await click(speechButton('record'));
assert.match(get('#speech-clock').textContent, /2:00/);
assert.equal(microphoneRequests, 1);
assert.equal(tracks[0].stopped, false);
shiftClock(120_000);
window.dispatchEvent(new window.Event('focus'));
await wait();
assert.match(content(), /Время вышло/);
assert.equal(tracks[0].stopped, true);
assert.equal(get('#speech-playback').getAttribute('src'), 'blob:https://example.test/recording');
await click(speechButton('retry'));
assert.deepEqual(releasedAudio, ['blob:https://example.test/recording']);
await click(speechButton('start'));
assert.equal(microphoneRequests, 1, 'монолог без записи не запрашивает доступ');
await go('speaking');
await go('speaking/monologue');
await click(speechButton('record'));
await go('speaking');
assert.equal(tracks[1].stopped, true, 'выход останавливает микрофон до истечения времени');

deferMicrophone = true;
await go('speaking/monologue');
await click(speechButton('record'));
assert.match(content(), /Доступ к микрофону/);
await go('speaking');
resolveMicrophone(media());
await wait();
assert.equal(tracks[2].stopped, true, 'запоздавшее разрешение после выхода не запускает запись');
assert.deepEqual(saved(), speechProgress, 'речевые техники и запись не меняют сохранённый прогресс');

// H4: выбор акцента меняет транскрипцию, если для слова есть ipaGa.
const gaTable = new Map(courseWords
  .filter(entry => typeof entry.ipaGa === 'string' && entry.ipaGa.trim())
  .map(entry => [String(entry.word).toLowerCase(), entry.ipaGa.trim()]));
const gaCard = cardsByStage.read.find(card => {
  const value = gaTable.get(card.word.en.toLowerCase());
  return value && value !== '[' + card.word.details[0] + ']';
});
const noGaCard = cardsByStage.read.find(card => !gaTable.has(card.word.en.toLowerCase()));
assert(gaCard && noGaCard, 'в данных есть слова с GA-транскрипцией и без неё');
await go('settings');
assert.match(content(), /Акцент транскрипции/);
assert.deepEqual(getAll('#accent option').map(option => option.value), ['rp', 'ga']);
assert.equal(get('#accent').value, 'rp');
await change('#accent', 'ga');
assert.equal(saved().settings.accent, 'ga');
assert.match(content(), /Озвучка в этом курсе британская; GA-транскрипция — справочная/);
const accentFixture = saved();
accentFixture.cards = {
  [gaCard.id]: { ...settledCard, due: new Date(Date.now() - 2 * MINUTE) },
  [noGaCard.id]: { ...settledCard, due: new Date(Date.now() - MINUTE) },
};
localStorage.setItem(key, JSON.stringify(accentFixture));
await go('review');
await click('[data-mode=review]');
await wait();
assert.equal(get('.session-prompt').textContent, gaCard.prompt);
assert.equal(get('.recall-cue .phonetics').textContent, gaTable.get(gaCard.word.en.toLowerCase()),
  'при GA показана GA-транскрипция из общих данных курса');
assert.equal(get('.recall-cue .phonetics').getAttribute('aria-label'), 'GA-транскрипция слова');
await click('.recall-cue [data-audio]');
assert.deepEqual(clips.at(-1), ['assets/audio-gb/word/' + gaCard.word.rank + '.mp3', 1],
  'озвучка остаётся британской');
await go('settings');
await change('#accent', 'rp');
await go('review');
await click('[data-mode=review]');
await wait();
assert.equal(get('.recall-cue .phonetics').textContent, '[' + gaCard.word.details[0] + ']',
  'при RP снова показана британская транскрипция');
assert(!content().includes('GA-транскрипция недоступна'));
await go('settings');
await change('#accent', 'ga');
await go('review');
await click('[data-mode=review]');
await wait();
assert.equal(get('.recall-cue .phonetics').textContent, gaTable.get(gaCard.word.en.toLowerCase()));
await reveal();
await click('[data-action="grade"][data-value="3"]');
assert.equal(get('.session-prompt').textContent, noGaCard.prompt);
assert.equal(get('.recall-cue .phonetics').textContent, '[' + noGaCard.word.details[0] + ']',
  'без ipaGa карточка показывает прежнюю транскрипцию');
assert.match(get('.recall-cue').textContent, /GA-транскрипция недоступна/);
noGaCard.word.ipaGa = '[ˈtɛst]';
await go('settings');
await go('review');
await click('[data-mode=review]');
await wait();
assert.equal(get('.recall-cue .phonetics').textContent, '[ˈtɛst]', 'поле карточки важнее общей таблицы');
delete noGaCard.word.ipaGa;

// D2: доп. подсказка спрашивает «Вспомнили сами?» до раскрытия ответа.
const hintCards = cardsByStage.read.slice(1, 3);
const hintFixture = saved();
hintFixture.cards = {};
for (const card of hintCards) hintFixture.cards[card.id] = { ...settledCard, due: new Date(Date.now() - 5 * MINUTE) };
localStorage.setItem(key, JSON.stringify(hintFixture));
const ratingValues = () => getAll('[data-action="grade"]').map(node => Number(node.dataset.value));
const openHint = async card => {
  await go('review');
  await click('[data-mode=review]');
  await wait();
  assert.equal(get('.session-prompt').textContent, card.prompt);
  await click('[data-action="reveal"]');
  assert.match(content(), /Вспомнили сами\?/);
  assert(get('[data-action="reveal"]'), 'кнопка «Показать ответ» остаётся доступной');
  assert(get('[data-action="hint-answer"][data-value="yes"]') && get('[data-action="hint-answer"][data-value="no"]'));
  assert(!get('.card-study'), 'ответ не раскрыт, пока не нажато «Да» или «Нет»');
};

const againBefore = saved().cards[hintCards[0].id].due;
await openHint(hintCards[0]);
await click('[data-action="hint-answer"][data-value="no"]');
assert(get('.card-study'), 'ответ раскрыт после «Нет»');
assert.deepEqual(ratingValues(), [Rating.Again], 'при «Нет» доступна только Again');
assert(!get('[data-action="grade"][data-value="2"]') && !get('[data-action="grade"][data-value="3"]') &&
  !get('[data-action="grade"][data-value="4"]'), 'кнопок Hard, Good и Easy нет');
assert.equal(saved().cards[hintCards[0].id].due, againBefore, 'раскрытие ответа не меняет срок');
await click('[data-action="grade"][data-value="1"]');
assert.notEqual(saved().cards[hintCards[0].id].due, againBefore, 'срок меняется после оценки');

const goodBefore = saved().cards[hintCards[1].id].due;
await openHint(hintCards[1]);
await click('[data-action="hint-answer"][data-value="yes"]');
assert(get('.card-study'), 'ответ раскрыт после «Да»');
assert.deepEqual(ratingValues(), [Rating.Again, Rating.Good], 'при «Да» доступны Again и Good');
assert(!get('[data-action="grade"][data-value="2"]') && !get('[data-action="grade"][data-value="4"]'),
  'кнопок Hard и Easy нет');
assert.equal(saved().cards[hintCards[1].id].due, goodBefore, 'ответ по подсказке не меняет срок');
await click('[data-action="grade"][data-value="3"]');
assert.notEqual(saved().cards[hintCards[1].id].due, goodBefore, 'оценка Good меняет срок после подсказки');

// D2 в пилоте: пример открывается только после ответа на тот же вопрос.
const pilotNoPhrase = scenes[0].phrases.find(item => item.word === 'coffee');
const pilotYesPhrase = scenes[0].phrases.find(item => item.word === 'please');
const pilotHintFixture = saved();
delete pilotHintFixture.cards[pilotNoPhrase.id];
delete pilotHintFixture.cards[pilotYesPhrase.id];
localStorage.setItem(key, JSON.stringify(pilotHintFixture));
const pilotRatingValues = () => getAll('[data-action="pilot-grade"]').map(node => Number(node.dataset.value));
await go('pilot/' + pilotNoPhrase.id);
assert(!get('.pilot-hint .card-study'), 'пример в пилоте скрыт до вопроса');
await act('hint');
assert.match(content(), /Вспомнили сами\?/);
assert(!get('.pilot-hint .card-study'), 'подсказка пилота не открывается без «Да» или «Нет»');
await act('hint', 'no');
assert(get('.pilot-hint .card-study img'), 'подсказка пилота открыта после «Нет»');
await type('#pilot-answer', pilotNoPhrase.answer);
assert.deepEqual(pilotRatingValues(), [Rating.Again], 'при «Нет» в пилоте доступна только Again');
assert(!saved().cards[pilotNoPhrase.id], 'срок пилота не создан до оценки');
await act('grade', '1');
assert(saved().cards[pilotNoPhrase.id], 'срок пилота меняется после оценки');

await go('pilot/' + pilotYesPhrase.id);
await act('hint');
await act('hint', 'yes');
assert(get('.pilot-hint .card-study img'));
await type('#pilot-answer', pilotYesPhrase.answer);
assert.deepEqual(pilotRatingValues(), [Rating.Again, Rating.Good], 'при «Да» в пилоте доступны Again и Good');
assert(!get('[data-action="pilot-grade"][data-value="4"]'), 'кнопки Easy в пилоте нет');

const exportedBlobs = [];
URL.createObjectURL = blob => { exportedBlobs.push(blob); return 'blob:export-test'; };
URL.revokeObjectURL = () => {};
window.HTMLAnchorElement.prototype.click = function () {};
await go('settings');
await click('[data-action="export-progress"]');
assert.equal(exportedBlobs.length, 1, 'файл прогресса сформирован');
const exportedPayload = JSON.parse(await exportedBlobs[0].text());
assert.equal(exportedPayload.app, 'little-by-little');
assert.equal(Object.keys(exportedPayload.state.cards).length, Object.keys(saved().cards).length, 'в файле весь прогресс');
exportedPayload.state.cards['import-check'] = { ...Object.values(exportedPayload.state.cards)[0] };
get('#progress-text').value = JSON.stringify(exportedPayload);
await click('[data-action="check-progress"]');
assert.match(content(), /Файл проверен/);
await click('[data-action="confirm-progress"]');
assert(saved().cards['import-check'], 'импорт заменил прогресс');
get('#progress-text').value = 'не json';
await click('[data-action="check-progress"]');
assert.match(get('#toast').textContent, /Файл не читается/, 'битый файл не принимается');

assert.deepEqual(errors, []);
window.close();
process.stdout.write('Pilot journey, three listening passes, order task, independent FSRS, timed checks, resume, in-session return and v2 data verified.\n');
process.stdout.write('Dialogue progress, seven guided steps, Lite gating and sequence, looping background audio, and unchanged FSRS schedules verified.\n');
process.stdout.write('Card tags, consolidation limits, common queue, exclusions, and isolated deck reset verified.\n');
process.stdout.write('Cumulative packs, reserved cards, milestone threshold, and sequential pack gates verified.\n');
process.stdout.write('Active exercise gating, independent word ratings, speech timers, and local recording cleanup verified.\n');
process.stdout.write('Hint question before revealing, Да/Нет rating limits, and accent transcription switch verified.\n');

function getAll(selector) { return [...document.querySelectorAll(selector)]; }
