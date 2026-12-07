import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { dialogues } from '../dist/data/dialogues.mjs';
import { betaWords } from '../dist/data/beta-words.mjs';
import { courseWords, previousBetaWords } from '../dist/data/course-words.mjs';
import { ipaGa } from '../dist/data/ipa-ga.mjs';
import { dayKey } from '../dist/schedule.mjs';
import { words as classicWords } from '../dist/course.mjs';

const path = name => new URL('../dist/' + name, import.meta.url);
const read = name => readFileSync(path(name), 'utf8');
const key = 'little-by-little:beta:v1';
const legacy = 'little-by-little:v2';
const normal = value => value.replaceAll('’', "'").toLowerCase();
const tokens = value => normal(value).match(/[a-z]+(?:'[a-z]+)*/g) ?? [];
const textFields = ['word', 'ipa', 'source', 'translation', 'definition', 'example', 'exampleRu', 'analysis'];

execFileSync(process.execPath, [fileURLToPath(new URL('./build-beta-words.mjs', import.meta.url)), '--check']);
assert.equal(betaWords.length, 3841, 'Expected all 19 batches of the British course');
const classicForms = new Set(classicWords.map(card => normal(card.en)));
for (const { word } of betaWords) assert(!classicForms.has(normal(word)), 'Form already in classic course: ' + word);
assert.equal(new Set(betaWords.map(card => normal(card.word))).size, betaWords.length);
betaWords.forEach((card, index) => {
  assert.equal(card.id, `beta-${index + 1}`);
  const previous = betaWords[index - 1];
  if (previous && card.rank !== 1) {
    assert.equal(card.batch, previous.batch);
    assert.equal(card.rank, previous.rank + 1);
  } else {
    assert.equal(card.batch, (previous?.batch ?? 0) + 1);
    assert.equal(card.rank, 1);
  }
  for (const field of textFields) assert(card[field]?.trim(), `${card.id} ${field}`);
  assert.match(card.ipa, /^\[[^\[\]]+\]$/u);
  assert(['wiktionary', 'wiktionary+beep'].includes(card.source));
  assert(tokens(card.example).includes(normal(card.word)), card.word);
});
execFileSync(process.execPath, [fileURLToPath(new URL('./build-course-data.mjs', import.meta.url)), '--check']);
assert.equal(courseWords.length, 6200);
assert.deepEqual(previousBetaWords, betaWords.map(card => card.word));
assert.equal(new Set(courseWords.map(card => normal(card.word))).size, courseWords.length);
assert.equal(courseWords.filter(card => card.origin === 'classic').length, 2379);
assert.equal(courseWords.filter(card => card.origin === 'new').length, 3821);
courseWords.forEach((card, index) => {
  assert.equal(card.id, `course-${index + 1}`);
  assert.equal(card.rank, index + 1);
  for (const field of textFields) assert(card[field]?.trim(), `${card.id} ${field}`);
  assert.match(card.ipa, /^\[[^\[\]]+\]$/u);
  const fields = [card.image, card.audioWord, card.audioExample];
  if (card.origin === 'classic') {
    assert.match(card.image, /^assets\/animation\/[cw]-\d+\.webp$/u);
    assert.match(card.audioWord, /^assets\/audio-gb\/word\/\d+\.mp3$/u);
    assert.match(card.audioExample, /^assets\/audio-gb\/example\/\d+\.mp3$/u);
    for (const link of fields) assert(statSync(path(link)).size > 1000, link);
  } else {
    assert(card.image === '' || /^assets\/animation\/n-\d+\.webp$/u.test(card.image),
      `${card.id} image`);
    if (card.image) assert.equal(card.image, `assets/animation/n-${card.rank}.webp`);
    assert.match(card.audioWord, /^assets\/audio-beta\/word\/\d+\.mp3$/u);
    assert.match(card.audioExample, /^assets\/audio-beta\/example\/\d+\.mp3$/u);
    for (const link of fields.filter(Boolean).slice(card.image ? 0 : 1)) assert(statSync(path(link)).size > 1000, link);
  }
});
assert.equal(courseWords[0].word, 'the');
const not = courseWords.find(card => card.word === 'not');
assert.match(not.image, /^assets\/animation\/c-27\.webp$/u);
assert.equal(not.audioWord, 'assets/audio-gb/word/27.mp3');

const html = read('beta.html');
const js = read('beta.mjs');
assert.equal(read('index.html'), html, 'The beta URL remains an alias of the British course');
assert.match(html, /href="\.\/classic\.html"/);
const classic = read('classic.html');
assert.equal(createHash('sha256').update(classic.replaceAll('\r\n', '\n')).digest('hex'),
  '96c1aac7c4e44200352b2801f9cf8a1daa7e29f973c6ed25e0945df26d011dff', 'Expected the original classic.html');
assert.match(classic, /<script type="module" src="app\.mjs"><\/script>/);
assert.match(classic, /href="\.\/index\.html"/);
assert.match(html, /<script type="module" src="\.\/beta\.mjs"><\/script>/);
assert.match(js, /from '\.\/data\/course-words\.mjs'/);
assert(js.includes(key));
for (const name of ['beta.html', 'beta.css', 'beta-link.mjs', 'dialogue-screen.mjs', 'data/beta-words.mjs', 'data/course-words.mjs']) {
  assert(!read(name).includes(legacy), name);
}
assert(js.includes('legacyKey'), 'The British course reads classic progress only through its explicit key');

const dom = new JSDOM(html, { url: 'https://beta.example/beta.html' });
const el = id => dom.window.document.getElementById(id);
const click = id => el(id).click();
const clickGrade = grade => dom.window.document.querySelector(`[data-grade="${grade}"]`).click();
const DateOriginal = globalThis.Date;
let now = Date.parse('2026-12-03T08:00:00Z');
let rerender;
let voices = [];
const spoken = [];
const voiceEvents = new dom.window.EventTarget();
Object.defineProperties(voiceEvents, {
  getVoices: { value: () => voices },
  cancel: { value: () => {} },
  speak: { value: item => spoken.push(item) },
});
const Utterance = class extends dom.window.EventTarget {
  constructor(text) { super(); this.text = text; }
};
const played = [];
const prefetched = [];
let rejectPlayback = false;
dom.window.Audio = class extends dom.window.EventTarget {
  constructor(src) { super(); this.src = src; }
  play() {
    played.push(this);
    if (rejectPlayback) return Promise.reject(new Error('Cannot play the clip'));
    return Promise.resolve();
  }
  pause() { this.paused = true; }
};
dom.window.fetch = async (url, { signal }) => {
  prefetched.push({ url, signal });
  return { arrayBuffer: async () => new ArrayBuffer(0) };
};
dom.window.speechSynthesis = voiceEvents;
dom.window.SpeechSynthesisUtterance = Utterance;
dom.window.setTimeout = callback => { rerender = callback; return 1; };
dom.window.clearTimeout = () => { rerender = undefined; };
Object.assign(globalThis, {
  window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage,
  SpeechSynthesisUtterance: Utterance,
  Date: class extends DateOriginal {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  },
});
const storage = dom.window.Storage.prototype;
const nativeSetItem = storage.setItem;
for (const method of ['setItem', 'removeItem']) {
  const original = storage[method];
  storage[method] = function (item, ...args) {
    assert.notEqual(item, legacy, 'The British course must not modify classic progress');
    return original.call(this, item, ...args);
  };
}
storage.clear = () => assert.fail('The British course must not clear origin storage');
const saved = () => JSON.parse(localStorage.getItem(key));
const stageButton = name => dom.window.document.querySelector(`[data-stage="${name}"]`);

const british = courseWords.find(card => card.word === 'British');
const oldRating = { state: 2, reps: 6, due: '2026-12-03T06:00:00Z', lastGrade: 'Good' };
const omittedRating = { ...oldRating, lastGrade: 'Hard' };
const oldProgress = {
  version: 1, updatedAt: '2026-12-03T07:00:00Z',
  cards: { 'beta-1': oldRating, 'beta-3841': omittedRating },
  session: { queue: ['beta-1', 'beta-3841'], size: 2, reviews: 0 },
  daily: { date: dayKey(new Date()), ids: ['beta-1', 'beta-3841'] },
  settings: { newLimit: 20, sound: true, pack: 1 },
};
localStorage.setItem(key, JSON.stringify(oldProgress));

function assertMigrated() {
  const progress = saved();
  assert.equal(progress.catalog, 'course-6200');
  assert.deepEqual(progress.cards, { [british.id]: oldRating });
  assert.deepEqual(progress.archived, { 'beta-3841': { word: 'hurdles', state: omittedRating } });
  assert.deepEqual(progress.migration, { moved: 1 });
  assert.deepEqual(progress.session, { queue: [british.id], size: 1, reviews: 0 });
  assert.deepEqual(progress.daily.ids, [british.id, 'beta-3841']);
  assert.equal(progress.settings.newLimit, 20);
  assert.equal(progress.settings.accent, 'rp', 'Old progress without an accent defaults to RP');
}

try {
  const { packs } = await import('../dist/beta.mjs');
  assert.equal(packs.length, 13);
  assert.deepEqual(packs.map(({ number, start, end, words }) => [number, start, end, words.length]), [
    ...Array.from({ length: 12 }, (_, index) => [index + 1, 1 + index * 500, (index + 1) * 500, 500]),
    [13, 6001, 6200, 200],
  ]);
  assert.deepEqual(packs.flatMap(({ words }) => words.map(({ id }) => id)), courseWords.map(({ id }) => id));
  assert.equal(el('home').hidden, false);
  assert.equal(el('total').textContent.replace(/\s/g, ''), '6200');
  assertMigrated();
  assert.equal(el('session-size').textContent, '18', 'The two previously shown cards still consume today’s quota');
  click('open-settings');
  assert.match(el('migration-report').textContent, /с оценками: 1\. В архиве: 1/u);
  window.confirm = () => true;
  click('reset-progress');
  click('close-settings');
  assert.equal(el('due-today').textContent, '0');
  click('open-settings');
  assert.equal(el('new-limit').value, '20');
  assert.equal(el('new-limit').min, '12', 'The daily limit keeps one 12–30 scale');
  assert.equal(el('new-limit').max, '30');
  assert.equal(el('new-limit').step, '1');
  assert.match(el('limit-hint').textContent, /От 12 до 30/u);
  assert.match(el('estimate').textContent, /310/u);
  el('new-limit').value = '31';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  assert.equal(saved().settings.newLimit, 20, 'A value above the scale is rejected');
  assert.match(el('limit-hint').textContent, /Введите целое число от 12 до 30/u);
  assert.equal(el('new-limit').getAttribute('aria-invalid'), 'true');
  el('new-limit').value = '11';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  assert.equal(saved().settings.newLimit, 20, 'A value below the scale is rejected');
  assert.equal(el('new-limit').getAttribute('aria-invalid'), 'true');
  el('new-limit').value = '30';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  assert.equal(saved().settings.newLimit, 30, 'The top of the scale is accepted');
  assert.equal(el('new-limit').getAttribute('aria-invalid'), null);
  el('new-limit').value = '12';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  assert.equal(saved().settings.newLimit, 12, 'The bottom of the scale is accepted');
  click('close-settings');
  click('continue');
  assert.equal(el('word').textContent, courseWords[0].word);
  assert.equal(el('answer').hidden, true);
  assert.equal(el('scene-image').hidden, false);
  assert.equal(el('scene-image').getAttribute('src'), './assets/animation/c-3.webp');
  assert.equal(el('speak-word').hidden, false, 'A browser voice is not required for MP3 playback');
  assert.equal(el('voice-status').hidden, true);
  assert.equal(played.length, 0, 'Showing a card must not start audio');
  assert.deepEqual(prefetched.map(request => request.url), [
    './' + courseWords[1].audioWord,
    './' + courseWords[1].audioExample,
  ]);

  click('speak-word');
  assert.equal(played.at(-1).src, './assets/audio-gb/word/3.mp3');
  assert.equal(spoken.length, 0, 'A working file takes precedence over speech synthesis');
  voices = [{ lang: 'en-US' }];
  played.at(-1).dispatchEvent(new window.Event('error'));
  assert.equal(spoken.at(-1).lang, 'en-US');
  assert.equal(spoken.at(-1).text, courseWords[0].word);
  assert.match(el('voice-status').textContent, /другим английским голосом/u);

  voices.push({ lang: 'en-GB' });
  click('reveal');
  assert.equal(el('translation').textContent, courseWords[0].translation);
  rejectPlayback = true;
  click('speak-example');
  assert.equal(played.at(-1).src, './assets/audio-gb/example/3.mp3');
  await Promise.resolve();
  rejectPlayback = false;
  assert.equal(spoken.at(-1).lang, 'en-GB');
  assert.equal(spoken.at(-1).text, courseWords[0].example);
  assert.match(el('voice-status').textContent, /Используется синтез речи/u);
  played.at(-1).dispatchEvent(new window.Event('error'));
  assert.equal(spoken.length, 2, 'Only one fallback per failed clip');

  clickGrade('Again');
  assert.equal(el('voice-status').hidden, true);
  assert(prefetched[0].signal.aborted);
  assert.equal(Date.parse(saved().cards['course-1'].due) - now, 60_000);
  assert.equal(saved().cards['course-1'].lastGrade, 'Again');
  click('reveal');
  clickGrade('Hard');
  assert.equal(Date.parse(saved().cards['course-2'].due) - now, 600_000);
  assert.equal(saved().cards['course-2'].lastGrade, 'Hard');
  for (let index = 2; index < 12; index += 1) {
    click('reveal');
    clickGrade('Easy');
  }
  assert.equal(el('message-title').textContent, 'Пауза до повторения');
  now += 60_000;
  rerender();
  assert.equal(el('word').textContent, courseWords[0].word);
  click('reveal');
  clickGrade('Good');
  assert.deepEqual(saved().session.queue, ['course-2']);
  now += 540_000;
  rerender();
  assert.equal(el('word').textContent, courseWords[1].word);
  click('go-home');
  assert(Number(el('learned').textContent) >= 10);
  click('continue');
  assert.equal(el('word').textContent, courseWords[1].word);
  click('reveal');
  clickGrade('Good');
  assert.equal(el('message-title').textContent, 'Сессия завершена');
  assert.equal(Number(el('review-count').textContent), 14);
  click('go-home');
  assert.equal(el('session-size').textContent, '0');
  click('start');
  assert.equal(saved().session.queue.length, 0, 'Restarting must not replenish the daily quota');
  click('go-home');
  click('open-settings');
  el('new-limit').value = '13';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  click('close-settings');
  click('start');
  assert.deepEqual(saved().session.queue, ['course-13']);
  assert.equal(saved().daily.ids.length, 13);
  click('go-home');
  click('start');
  assert.deepEqual(saved().session.queue, ['course-13'], 'Showing an unanswered card twice uses one slot');

  click('go-home');
  click('open-settings');
  el('new-limit').value = '30';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  click('close-settings');
  now += 86_400_000;
  const progress = saved();
  const review = (due, lastGrade) => ({ ...progress.cards['course-3'], due, lastGrade });
  progress.cards = {
    'course-1': review(new Date(now - 90_000_000).toISOString(), 'Good'),
    'course-2': review(new Date(now - 60_000).toISOString(), 'Good'),
    'course-3': review(new Date(now - 1).toISOString(), 'Hard'),
  };
  localStorage.setItem(key, JSON.stringify(progress));
  window.dispatchEvent(new window.StorageEvent('storage', { key }));
  click('start');
  assert.equal(saved().session.queue.length, 33, 'Due cards are additional to the 30 new cards');
  for (const index of [0, 2, 1]) {
    assert.equal(el('word').textContent, courseWords[index].word);
    click('reveal');
    clickGrade('Easy');
  }
  assert.equal(el('word').textContent, courseWords[3].word);
  assert.deepEqual(saved().daily.ids, ['course-4'], 'A new local day restores the allowance');

  click('go-home');
  const picker = el('pack');
  assert.equal(picker.options.length, 13);
  assert.equal(el('pack-size').textContent, '500');
  picker.value = '13';
  picker.dispatchEvent(new dom.window.Event('change'));
  assert.equal(el('pack-size').textContent, '200');
  assert.equal(el('learned').textContent, '0');
  assert.equal(el('due-today').textContent, '0');
  assert.equal(el('session-size').textContent, '29', 'The allowance is shared across packages');
  click('start');
  assert.equal(el('word').textContent, courseWords[6000].word);
  assert.deepEqual(saved().session.queue, courseWords.slice(6000, 6029).map(card => card.id));

  click('go-home');
  click('open-settings');
  el('sound').checked = false;
  el('sound').dispatchEvent(new window.Event('change'));
  assert.equal(el('speak-word').hidden, true);

  const nativeCreate = URL.createObjectURL;
  const nativeClick = window.HTMLAnchorElement.prototype.click;
  let exported;
  let downloadName;
  URL.createObjectURL = blob => {
    exported = blob;
    return 'blob:https://beta.example/check';
  };
  window.HTMLAnchorElement.prototype.click = function () { downloadName = this.download; };
  try {
    click('settings-export');
  } finally {
    URL.createObjectURL = nativeCreate;
    window.HTMLAnchorElement.prototype.click = nativeClick;
  }
  assert.equal(downloadName, 'little-by-little-beta-progress.json');
  assert.equal(exported.type, 'application/json');
  const json = await exported.text();
  const original = JSON.parse(json);
  assert.deepEqual(original, saved());

  window.confirm = () => false;
  click('reset-progress');
  assert.deepEqual(saved(), original);
  window.confirm = () => true;
  click('reset-progress');
  assert.deepEqual(saved().cards, {});
  assert.equal(saved().session, null);
  assert.equal(saved().daily, null);
  assert.deepEqual(saved().settings, original.settings);
  el('new-limit').value = '20';
  el('new-limit').dispatchEvent(new window.Event('input'));
  el('sound').checked = true;
  el('sound').dispatchEvent(new window.Event('change'));
  click('close-settings');
  picker.value = '1';
  picker.dispatchEvent(new window.Event('change'));
  click('open-settings');

  const importJson = async text => {
    const field = el('import-file');
    Object.defineProperty(field, 'files', { configurable: true, value: [{ text: async () => text }] });
    field.dispatchEvent(new window.Event('change'));
    await new Promise(resolve => setImmediate(resolve));
  };
  const reset = saved();
  await importJson('{"version":1,"cards":{"missing":{"due":"2026-12-03"}}}');
  assert.deepEqual(saved(), reset, 'A rejected import must preserve current progress');
  assert.match(el('status').textContent, /Не удалось импортировать/u);
  await importJson(json);
  const restored = saved();
  assert.deepEqual(restored, { ...original, updatedAt: restored.updatedAt });
  assert.match(el('status').textContent, /Прогресс восстановлен/u);
  click('close-settings');
  assert.equal(picker.value, '13');
  assert.equal(el('pack-size').textContent, '200');
  const playedBefore = played.length;
  const spokenBefore = spoken.length;
  const prefetchedBefore = prefetched.length;
  click('continue');
  assert.equal(el('word').textContent, courseWords[6000].word);
  click('speak-word');
  assert.equal(played.length, playedBefore, 'Sound off prevents MP3 playback');
  assert.equal(spoken.length, spokenBefore, 'Sound off prevents the synthesis fallback');
  assert.equal(prefetched.length, prefetchedBefore, 'Sound off prevents media preloads');

  click('go-home');
  click('open-settings');
  await importJson(JSON.stringify(oldProgress));
  assertMigrated();
  click('close-settings');
  british.audioWord = '';
  british.audioExample = '';
  british.image = '';
  click('continue');
  assert.equal(el('word').textContent, british.word);
  assert.equal(el('scene-image').hidden, true);
  assert.equal(el('scene-image').hasAttribute('src'), false);
  assert.equal(el('voice-status').hidden, true);
  const before = played.length;
  click('speak-word');
  assert.equal(played.length, before, 'A card without a recording goes straight to synthesis');
  assert.equal(spoken.at(-1).text, british.word);
  assert.match(el('voice-status').textContent, /Используется синтез речи/u);

  click('go-home');
  const route = hash => {
    window.location.hash = hash;
    window.dispatchEvent(new window.HashChangeEvent('hashchange'));
  };
  assert.equal(el('open-dialogues').getAttribute('href'), '#dialogues');
  route('#dialogues');
  assert.equal(el('home').hidden, true);
  assert.equal(el('dialogue-list').hidden, false);
  assert.equal(el('dialogue-links').children.length, 20);
  assert.match(el('dialogue-links').textContent, /4 реплики/u);
  const sample = dialogues[0];
  const sampleHash = '#dialogues/' + sample.id;
  route(sampleHash);
  assert.equal(el('dialogue-title').textContent, sample.title);
  assert.equal(el('dialogue-turns').children.length, 1);
  assert.equal(el('dialogue-finish').hidden, true);
  assert.equal(el('dialogue-translation-1').hidden, true);
  const first = el('dialogue-turns').children[0];
  const line = first.querySelector('.dialogue-en');
  assert.equal(line.hidden, true, 'The English line stays hidden before the meaning answer');
  const quiz = first.querySelector('.dialogue-quiz');
  assert(quiz, 'Every dialogue turn asks one meaning question before showing the line');
  assert(!quiz.textContent.includes(sample.turns[0].en), 'The meaning question must not leak the English line');
  const options = [...quiz.querySelectorAll('.dialogue-quiz-options button')];
  assert.equal(options.length, 3);
  assert.equal(options.filter(option => option.textContent === sample.turns[0].ru).length, 1);
  const toggle = first.querySelector('.text-button');
  assert.equal(toggle.hidden, true, 'The translation toggle waits for the meaning answer');
  const speechCount = spoken.length;
  first.querySelector('.audio-button').click();
  assert.equal(played.at(-1).src, sample.turns[0].audio);
  assert.equal(spoken.length, speechCount, 'A dialogue must play the file without synthesizing it');
  options.find(option => option.textContent !== sample.turns[0].ru).click();
  assert.equal(line.hidden, false, 'The English line appears after the answer');
  assert.equal(line.textContent, sample.turns[0].en);
  assert.equal(el('dialogue-translation-1').hidden, false, 'The translation and analysis appear after the answer');
  assert.match(el('dialogue-translation-1').textContent, /Разбор/u);
  assert.match(quiz.querySelector('.dialogue-quiz-feedback').textContent, /Правильный смысл:/u);
  assert.equal(toggle.hidden, false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  toggle.click();
  assert.equal(el('dialogue-translation-1').hidden, true);
  toggle.click();
  assert.equal(el('dialogue-translation-1').hidden, false);

  click('dialogue-next');
  assert.equal(el('dialogue-turns').children.length, 2);
  const second = el('dialogue-turns').children[1];
  assert.equal(second.querySelector('.dialogue-en').hidden, true,
    'The next reply also waits for its own meaning answer');
  const secondQuiz = second.querySelector('.dialogue-quiz');
  assert(secondQuiz);
  [...secondQuiz.querySelectorAll('.dialogue-quiz-options button')]
    .find(option => option.textContent === sample.turns[1].ru).click();
  assert.equal(second.querySelector('.dialogue-en').hidden, false);
  assert.equal(secondQuiz.querySelector('.dialogue-quiz-feedback').textContent, 'Верно.');
  const turnsBeforeRepeat = el('dialogue-turns').children.length;
  window.dispatchEvent(new window.HashChangeEvent('hashchange'));
  assert.equal(el('dialogue-turns').children.length, turnsBeforeRepeat,
    'A repeated hash change keeps the visible dialogue turns');

  click('dialogue-play-all');
  const player = played.at(-1);
  const shownBeforePlayAll = el('dialogue-turns').children.length;
  for (const [index, turn] of sample.turns.entries()) {
    assert.equal(player.src, turn.audio);
    assert.equal(el('dialogue-turns').children.length, Math.max(shownBeforePlayAll, index + 1));
    player.dispatchEvent(new window.Event('ended'));
  }
  await new Promise(resolve => setImmediate(resolve));
  for (const item of [...el('dialogue-turns').children].slice(shownBeforePlayAll)) {
    assert.equal(item.querySelector('.dialogue-en').hidden, true,
      'The whole-dialogue playback hides each new line until its meaning answer');
  }
  assert.equal(el('dialogue-play-all').textContent, 'Слушать весь диалог');
  assert.equal(el('dialogue-finish').hidden, false);
  const sessionBeforeDialogue = saved().session;
  click('dialogue-finish');
  assert.deepEqual(saved().dialogues, { [sample.id]: { completedAt: new Date().toISOString() } });
  assert.deepEqual(saved().session, sessionBeforeDialogue, 'Completing a dialogue must preserve the word session');
  assert.match(el('dialogue-completion').textContent, /Пройдено/u);

  let dialogueExport;
  URL.createObjectURL = blob => { dialogueExport = blob; return 'blob:https://beta.example/dialogues'; };
  window.HTMLAnchorElement.prototype.click = () => {};
  try { click('export'); } finally {
    URL.createObjectURL = nativeCreate;
    window.HTMLAnchorElement.prototype.click = nativeClick;
  }
  const dialogueJson = await dialogueExport.text();
  assert.deepEqual(JSON.parse(dialogueJson).dialogues, saved().dialogues);
  route('');
  click('open-settings');
  click('reset-progress');
  assert.deepEqual(saved().dialogues, {});
  await importJson(dialogueJson);
  assert.equal(Object.keys(saved().dialogues).length, 1);

  // D1: three stages, reverse translation, persisted stage choice.
  click('close-settings');
  assert.equal(stageButton('remember').getAttribute('aria-pressed'), 'true');
  stageButton('listening').click();
  assert.equal(saved().settings.stage, 'listening');
  assert.equal(window.location.hash, '#dialogues');
  assert.equal(el('home').hidden, true);
  assert.equal(el('dialogue-list').hidden, false);
  assert.equal(el('continue').hidden, true, 'Listening opens the dialogue screen instead of the card session');
  route('');
  assert.equal(el('home').hidden, false);
  assert.equal(saved().settings.stage, 'listening');
  stageButton('active').click();
  assert.equal(saved().settings.stage, 'active');
  assert.equal(stageButton('active').getAttribute('aria-pressed'), 'true');
  assert.equal(stageButton('remember').getAttribute('aria-pressed'), 'false');
  picker.value = '1';
  picker.dispatchEvent(new dom.window.Event('change'));
  assert.equal(el('pack-size').textContent, '500');
  click('continue');
  assert.equal(el('home').hidden, true);
  assert.equal(el('active-prompt').hidden, false);
  assert.equal(el('word').hidden, true, 'The English word stays hidden before the check');
  assert.equal(el('ipa').hidden, true);
  assert.equal(el('answer').hidden, true);
  assert.equal(el('grades').hidden, true);
  assert.equal(el('reveal').hidden, true, 'The reverse stage checks the typed answer instead of revealing it');
  assert.equal(el('active-translation').textContent, courseWords[303].translation);
  assert.equal(el('active-example-ru').textContent, courseWords[303].exampleRu);
  assert.equal(el('card').getAttribute('aria-label'), 'Перевод в актив',
    'The hidden word does not leak through the card label');
  assert.equal(el('card').hasAttribute('aria-labelledby'), false);
  const submit = () => el('translate').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  submit();
  assert.equal(el('translate-result').textContent, 'Введите английское слово.', 'An empty check waits for a word');
  assert.equal(el('answer').hidden, true);
  el('translate-input').value = 'british';
  submit();
  assert.equal(el('word').hidden, false, 'A correct answer shows the word');
  assert.equal(el('answer').hidden, false);
  assert.equal(el('grades').hidden, false, 'The same four FSRS grades follow the check');
  assert.equal(el('translate-result').textContent, 'Верно: British.');
  clickGrade('Again');
  assert.equal(saved().cards['course-304'].lastGrade, 'Again', 'The reverse stage writes the same course ID');

  assert.equal(el('word').hidden, true);
  assert.equal(el('scene-image').hidden, false, 'The picture stays visible in the reverse stage');
  assert.equal(el('scene-image').getAttribute('src'), './assets/animation/c-3.webp');
  assert.equal(el('active-translation').textContent, courseWords[0].translation);
  el('translate-input').value = '  THE  ';
  submit();
  assert.equal(el('translate-result').textContent, 'Верно: the.', 'Case and outer spaces are normalized');
  assert.equal(el('word').textContent, 'the');
  assert.equal(el('example').textContent, courseWords[0].example, 'The example stays available after the check');
  assert.equal(el('speak-example').hidden, false);
  assert.equal(el('speak-word').hidden, false, 'Word audio returns with the answer');
  clickGrade('Hard');
  assert.equal(saved().cards['course-1'].lastGrade, 'Hard');

  assert.equal(el('word').hidden, true);
  el('translate-input').value = 'wrong';
  submit();
  assert.equal(el('word').textContent, 'to');
  assert.equal(el('word').hidden, false);
  assert.equal(el('translate-result').textContent, 'Правильный ответ: to.', 'A wrong answer shows the card word');
  assert.equal(el('answer').hidden, false);
  assert.equal(el('grades').hidden, false);
  clickGrade('Good');
  assert.equal(saved().cards['course-2'].lastGrade, 'Good');
  assert.equal(saved().settings.stage, 'active');

  // The chosen stage survives a page reload.
  const originGlobals = { window, document, localStorage };
  const stageReload = new JSDOM(html, { url: 'https://beta.example/beta.html' });
  stageReload.window.localStorage.setItem(key, localStorage.getItem(key));
  Object.assign(globalThis, {
    window: stageReload.window, document: stageReload.window.document, localStorage: stageReload.window.localStorage,
  });
  try {
    await import('../dist/beta.mjs?stage-reload');
    assert.equal(document.querySelector('[data-stage="active"]').getAttribute('aria-pressed'), 'true');
    assert.equal(document.querySelector('[data-stage="remember"]').getAttribute('aria-pressed'), 'false');
    document.getElementById('continue').click();
    assert.equal(document.getElementById('active-prompt').hidden, false);
    assert.equal(document.getElementById('word').hidden, true);
    assert.equal(document.getElementById('translate-input').value, '');
  } finally {
    Object.assign(globalThis, originGlobals);
    stageReload.window.close();
  }

  // M2: twelve-month schedule of the selected pack.
  click('go-home');
  const scheduled = due => ({
    state: 2, reps: 2, difficulty: 5, stability: 30, elapsed_days: 1, scheduled_days: 30, lapses: 0, due,
  });
  const anchor = new Date(now);
  const dueIn = months => new Date(anchor.getFullYear(), anchor.getMonth() + months, 15, 12).toISOString();
  const monthProgress = saved();
  monthProgress.cards = {
    'course-101': scheduled(dueIn(-1)),
    'course-102': scheduled(dueIn(0)),
    'course-103': scheduled(dueIn(0)),
    'course-104': scheduled(dueIn(1)),
    'course-105': scheduled(dueIn(3)),
    'course-106': scheduled(dueIn(12)),
  };
  localStorage.setItem(key, JSON.stringify(monthProgress));
  window.dispatchEvent(new window.StorageEvent('storage', { key }));
  click('open-schedule');
  assert.equal(el('home').hidden, true);
  assert.equal(el('schedule').hidden, false);
  const scheduleRows = el('schedule-rows').children;
  assert.equal(scheduleRows.length, 12);
  assert.deepEqual([...scheduleRows].map(row => row.lastElementChild.textContent),
    ['3', '1', '0', '1', ...Array(8).fill('0')]);
  assert.equal(scheduleRows[0].firstElementChild.textContent,
    new window.Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(new Date(now)));
  assert.match(el('schedule-note').textContent, /Всего к повторению за 12 месяцев: 5/u);
  click('close-schedule');
  assert.equal(el('schedule').hidden, true);
  assert.equal(el('home').hidden, false);

  // H7: transfer classic progress by word, keep later British ratings, do not duplicate.
  const classicBId = word => courseWords.find(card => normal(card.word) === normal(word))?.id;
  const firstId = classicBId(classicWords[0].en);
  const secondId = classicBId(classicWords[1].en);
  const thirdId = classicBId(classicWords[2].en);
  assert(firstId && secondId && thirdId && new Set([firstId, secondId, thirdId]).size === 3);
  const keptDue = new Date(anchor.getFullYear(), anchor.getMonth() + 20, 15, 12).toISOString();
  const beforeTransfer = saved();
  beforeTransfer.cards[firstId] = scheduled(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1, 12).toISOString());
  beforeTransfer.cards[secondId] = { ...scheduled(keptDue), lastGrade: 'Easy' };
  localStorage.setItem(key, JSON.stringify(beforeTransfer));
  window.dispatchEvent(new window.StorageEvent('storage', { key }));
  const classicRating = due => ({
    state: 2, reps: 4, difficulty: 5, stability: 40, elapsed_days: 3, scheduled_days: 40, lapses: 1,
    due, last_review: '2026-11-20T08:00:00.000Z',
  });
  const classicProgress = {
    cards: {
      'read-1': classicRating('2027-02-01T08:00:00.000Z'),
      'write-1': classicRating('2027-03-01T08:00:00.000Z'),
      'read-2': classicRating('2027-02-01T08:00:00.000Z'),
      'read-3': classicRating('2027-02-01T08:00:00.000Z'),
      'dialogue-1-1': classicRating('2027-04-01T08:00:00.000Z'),
    },
    passed: {}, days: {}, settings: {},
  };
  const classicRaw = JSON.stringify(classicProgress);
  nativeSetItem.call(localStorage, legacy, classicRaw);
  click('open-settings');
  assert.match(el('classic-preview').textContent, /Карточек с оценками: 5/u);
  assert.match(el('classic-preview').textContent, /Совпало по слову с британским курсом: 4 \(3 слова\)/u);
  assert.equal(el('classic-import').disabled, false);
  click('classic-import');
  assert.match(el('classic-status').textContent, /Перенесено новых: 1/u);
  assert.match(el('classic-status').textContent, /Обновлено: 1/u);
  assert.match(el('classic-status').textContent, /Сохранено более поздних оценок: 1/u);
  const transferred = saved();
  assert.equal(transferred.cards[firstId].due, '2027-03-01T08:00:00.000Z',
    'The later of two classic cards for one word wins');
  assert.equal(transferred.cards[thirdId].due, '2027-02-01T08:00:00.000Z', 'A missing word is created');
  assert.equal(transferred.cards[secondId].due, keptDue, 'A later British rating is not overwritten');
  assert.equal(transferred.cards[secondId].lastGrade, 'Easy');
  assert.equal(localStorage.getItem(legacy), classicRaw, 'Classic progress stays untouched');
  const countAfterFirst = Object.keys(transferred.cards).length;
  click('classic-import');
  assert.match(el('classic-status').textContent, /Все совпавшие оценки уже есть/u);
  assert.deepEqual(saved().cards, transferred.cards, 'A repeated transfer changes nothing');
  assert.equal(Object.keys(saved().cards).length, countAfterFirst, 'A repeated transfer does not duplicate cards');
  assert.equal(localStorage.getItem(legacy), classicRaw);

  const reloaded = new JSDOM(html, { url: 'https://beta.example/beta.html' + sampleHash });
  reloaded.window.localStorage.setItem(key, localStorage.getItem(key));
  const previous = { window, document, localStorage };
  Object.assign(globalThis, {
    window: reloaded.window, document: reloaded.window.document, localStorage: reloaded.window.localStorage,
  });
  try {
    await import('../dist/beta.mjs?dialogue-reload');
    assert.match(document.getElementById('dialogue-completion').textContent, /Пройдено/u);
    assert.equal(document.getElementById('dialogue-finish').hidden, true);
    assert.equal(document.getElementById('dialogue-translation-1').hidden, true);
  } finally {
    Object.assign(globalThis, previous);
    reloaded.window.close();
  }

  // H4 in B: RP/GA choice, compact GA table, example IPA, and British audio.
  const gaFor = word => {
    const value = ipaGa[word] ?? ipaGa[String(word).toLowerCase()];
    return typeof value === 'string' ? value.trim() : '';
  };
  const britishPack = courseWords.slice(0, 500);
  const gaCard = britishPack.find(card => card.origin === 'classic' && card.ipaExample.trim() &&
    gaFor(card.word) && gaFor(card.word) !== card.ipa);
  const noGaCard = courseWords.find(card => card.origin === 'classic' && card.ipaExample.trim() &&
    !gaFor(card.word));
  const newCard = britishPack.find(card => card.origin === 'new' && !card.ipaExample.trim());
  assert(gaCard && noGaCard && newCard, 'Accent fixtures need GA, no-GA and new cards');
  assert.equal(el('accent').value, 'rp');
  assert.equal(el('accent-audio-note').hidden, true, 'RP does not show the GA audio note');
  el('accent').value = 'ga';
  el('accent').dispatchEvent(new dom.window.Event('change'));
  assert.equal(saved().settings.accent, 'ga', 'The accent choice is saved');
  assert.equal(el('accent-audio-note').hidden, false);
  assert.equal(el('accent-audio-note').textContent,
    'Озвучка в этом курсе британская; GA-транскрипция — справочная.');

  const showOnly = (card, pack, stage = 'remember') => {
    const progress = saved();
    progress.settings.pack = pack;
    progress.settings.stage = stage;
    progress.cards = {};
    progress.session = { queue: [card.id], size: 1, reviews: 0 };
    progress.daily = { date: dayKey(new Date()), ids: [card.id] };
    localStorage.setItem(key, JSON.stringify(progress));
    window.dispatchEvent(new window.StorageEvent('storage', { key }));
  };

  showOnly(gaCard, 1);
  click('close-settings');
  click('continue');
  assert.equal(el('word').textContent, gaCard.word);
  assert.equal(el('ipa').textContent, gaFor(gaCard.word), 'GA comes from the compact module');
  assert.equal(el('accent-note').hidden, true, 'A present GA entry needs no warning');
  assert.equal(el('example-ipa').hidden, false, 'A classic card shows the example IPA');
  assert.equal(el('example-ipa').textContent, gaCard.ipaExample);
  assert.equal(el('speak-word').hidden, false);
  click('speak-word');
  assert.equal(played.at(-1).src, './' + gaCard.audioWord, 'GA changes only the transcription, not the recording');

  click('go-home');
  showOnly(noGaCard, Math.ceil(noGaCard.rank / 500));
  click('continue');
  assert.equal(el('word').textContent, noGaCard.word);
  assert.equal(el('ipa').textContent, noGaCard.ipa, 'A missing GA entry falls back to RP');
  assert.equal(el('accent-note').hidden, false);
  assert.equal(el('accent-note').textContent, 'GA-транскрипция недоступна');
  assert.equal(el('example-ipa').textContent, noGaCard.ipaExample);
  click('speak-word');
  assert.equal(played.at(-1).src, './' + noGaCard.audioWord, 'The recording stays British without GA');

  click('go-home');
  showOnly(newCard, 1);
  click('continue');
  assert.equal(el('word').textContent, newCard.word);
  assert.equal(el('ipa').textContent, gaFor(newCard.word), 'A new card also uses the GA table when it has an entry');
  assert.equal(el('accent-note').hidden, true);
  assert.equal(el('example-ipa').hidden, true, 'An empty example IPA leaves no blank line');
  assert.equal(el('example-ipa').textContent, '');

  click('go-home');
  showOnly(gaCard, 1, 'active');
  click('continue');
  assert.equal(el('word').hidden, true, 'The active mode hides the word before the answer');
  assert.equal(el('ipa').hidden, true);
  el('translate-input').value = gaCard.word;
  submit();
  assert.equal(el('word').hidden, false);
  assert.equal(el('ipa').textContent, gaFor(gaCard.word),
    'The active mode shows the same GA transcription after the answer');

  click('go-home');
  click('open-settings');
  el('accent').value = 'rp';
  el('accent').dispatchEvent(new dom.window.Event('change'));
  assert.equal(saved().settings.accent, 'rp');
  assert.equal(el('accent-audio-note').hidden, true);
  showOnly(gaCard, 1);
  click('close-settings');
  click('continue');
  assert.equal(el('ipa').textContent, gaCard.ipa, 'Switching back to RP restores the British transcription');
  assert.equal(el('accent-note').hidden, true);

  // An old daily limit outside 12–30 is moved to the nearest allowed value.
  click('go-home');
  const oldLimit = saved();
  oldLimit.settings.newLimit = 4;
  localStorage.setItem(key, JSON.stringify(oldLimit));
  window.dispatchEvent(new window.StorageEvent('storage', { key }));
  click('open-settings');
  assert.equal(el('new-limit').value, '12', 'An old limit below the scale opens at 12');
  assert.equal(el('new-limit').getAttribute('aria-invalid'), null);
  assert.equal(el('limit-hint').textContent, 'От 12 до 30 карточек в день.');
} finally {
  globalThis.Date = DateOriginal;
  dom.window.close();
}
console.log(`Verified ${courseWords.length} course cards, 13 packs, migration and archive, old images and MP3, daily allowance, review order, MP3 playback, next-card preload, speech fallback, one- and ten-minute returns, export/import, dialogue playback and completion across reload and import, isolated classic progress, three persisted stages, reverse translation into the same card IDs, a twelve-month schedule, hidden dialogue lines behind a meaning question, and a non-duplicating word-level classic transfer.`);
