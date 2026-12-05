import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { dialogues } from '../dist/data/dialogues.mjs';
import { betaWords } from '../dist/data/beta-words.mjs';
import { courseWords, previousBetaWords } from '../dist/data/course-words.mjs';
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
    assert.match(card.image, /^assets\/animation\/w-\d+\.webp$/u);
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
assert.equal(not.image, 'assets/animation/w-27.webp');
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
for (const name of ['beta.html', 'beta.mjs', 'beta.css', 'beta-link.mjs', 'dialogue-screen.mjs', 'data/beta-words.mjs', 'data/course-words.mjs']) {
  assert(!read(name).includes(legacy), name);
}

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
for (const method of ['getItem', 'setItem', 'removeItem']) {
  const original = storage[method];
  storage[method] = function (item, ...args) {
    assert.notEqual(item, legacy, 'The British course must not access classic progress');
    return original.call(this, item, ...args);
  };
}
storage.clear = () => assert.fail('The British course must not clear origin storage');
const saved = () => JSON.parse(localStorage.getItem(key));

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
  assert.match(el('estimate').textContent, /310/u);
  el('new-limit').value = '12';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  assert.equal(saved().settings.newLimit, 12);
  click('close-settings');
  click('continue');
  assert.equal(el('word').textContent, courseWords[0].word);
  assert.equal(el('answer').hidden, true);
  assert.equal(el('scene-image').hidden, false);
  assert.equal(el('scene-image').getAttribute('src'), './assets/animation/w-3.webp');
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
  const speechCount = spoken.length;
  el('dialogue-turns').querySelector('.audio-button').click();
  assert.equal(played.at(-1).src, sample.turns[0].audio);
  assert.equal(spoken.length, speechCount, 'A dialogue must play the file without synthesizing it');
  const toggle = el('dialogue-turns').querySelector('.text-button');
  toggle.click();
  assert.equal(el('dialogue-translation-1').hidden, false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.match(el('dialogue-translation-1').textContent, /Разбор/u);

  click('dialogue-play-all');
  const player = played.at(-1);
  for (const [index, turn] of sample.turns.entries()) {
    assert.equal(player.src, turn.audio);
    assert.equal(el('dialogue-turns').children.length, index + 1);
    player.dispatchEvent(new window.Event('ended'));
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
} finally {
  globalThis.Date = DateOriginal;
  dom.window.close();
}
console.log(`Verified ${courseWords.length} course cards, 13 packs, migration and archive, old images and MP3, daily allowance, review order, MP3 playback, next-card preload, speech fallback, one- and ten-minute returns, export/import, dialogue playback and completion across reload and import, and isolated classic progress.`);
