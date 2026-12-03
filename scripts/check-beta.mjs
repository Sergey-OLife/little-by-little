import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { betaWords } from '../dist/data/beta-words.mjs';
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
const html = read('beta.html');
const js = read('beta.mjs');
assert.match(html, /<script type="module" src="\.\/beta\.mjs"><\/script>/);
assert.match(js, /from '\.\/data\/beta-words\.mjs'/);
assert(js.includes(key));
for (const name of ['beta.html', 'beta.mjs', 'beta.css', 'beta-link.mjs', 'data/beta-words.mjs']) {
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
const Utterance = class {
  constructor(text) { this.text = text; }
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

try {
  await import('../dist/beta.mjs');
  assert.equal(el('home').hidden, false);
  assert.equal(el('due-today').textContent, '0');
  click('open-settings');
  assert.equal(el('new-limit').value, '20');
  assert.match(el('estimate').textContent, /193/u);
  el('new-limit').value = '12';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  assert.equal(saved().settings.newLimit, 12);
  click('close-settings');
  click('continue');
  assert.equal(el('word').textContent, betaWords[0].word);
  assert.equal(el('answer').hidden, true);
  assert.equal(el('speak-word').hidden, true);

  voices = [{ lang: 'en-US' }];
  voiceEvents.dispatchEvent(new dom.window.Event('voiceschanged'));
  assert.equal(el('voice-status').hidden, false);
  click('speak-word');
  assert.equal(spoken.at(-1).lang, 'en-US');
  voices.push({ lang: 'en-GB' });
  voiceEvents.dispatchEvent(new dom.window.Event('voiceschanged'));
  assert.equal(el('voice-status').hidden, true);
  click('reveal');
  assert.equal(el('translation').textContent, betaWords[0].translation);
  click('speak-example');
  assert.equal(spoken.at(-1).lang, 'en-GB');
  assert.equal(spoken.at(-1).text, betaWords[0].example);

  clickGrade('Again');
  assert.equal(Date.parse(saved().cards['beta-1'].due) - now, 60_000);
  assert.equal(saved().cards['beta-1'].lastGrade, 'Again');
  click('reveal');
  clickGrade('Hard');
  assert.equal(Date.parse(saved().cards['beta-2'].due) - now, 600_000);
  assert.equal(saved().cards['beta-2'].lastGrade, 'Hard');
  for (let index = 2; index < 12; index += 1) {
    click('reveal');
    clickGrade('Easy');
  }
  assert.equal(el('message-title').textContent, 'Пауза до повторения');
  now += 60_000;
  rerender();
  assert.equal(el('word').textContent, betaWords[0].word);
  click('reveal');
  clickGrade('Good');
  assert.deepEqual(saved().session.queue, ['beta-2']);
  now += 540_000;
  rerender();
  assert.equal(el('word').textContent, betaWords[1].word);
  click('go-home');
  assert(Number(el('learned').textContent) >= 10);
  click('continue');
  assert.equal(el('word').textContent, betaWords[1].word);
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
  assert.deepEqual(saved().session.queue, ['beta-13']);
  assert.equal(saved().daily.ids.length, 13);
  click('go-home');
  click('start');
  assert.deepEqual(saved().session.queue, ['beta-13'], 'Showing an unanswered card twice uses one slot');

  click('go-home');
  click('open-settings');
  el('new-limit').value = '30';
  el('new-limit').dispatchEvent(new dom.window.Event('input'));
  click('close-settings');
  now += 86_400_000;
  const progress = saved();
  const review = (due, lastGrade) => ({ ...progress.cards['beta-3'], due, lastGrade });
  progress.cards = {
    'beta-1': review(new Date(now - 90_000_000).toISOString(), 'Good'),
    'beta-2': review(new Date(now - 60_000).toISOString(), 'Good'),
    'beta-3': review(new Date(now - 1).toISOString(), 'Hard'),
  };
  localStorage.setItem(key, JSON.stringify(progress));
  window.dispatchEvent(new window.StorageEvent('storage', { key }));
  click('start');
  assert.equal(saved().session.queue.length, 33, 'Due cards are additional to the 30 new cards');
  for (const index of [0, 2, 1]) {
    assert.equal(el('word').textContent, betaWords[index].word);
    click('reveal');
    clickGrade('Easy');
  }
  assert.equal(el('word').textContent, betaWords[3].word);
  assert.deepEqual(saved().daily.ids, ['beta-4'], 'A new local day restores the allowance');

  click('go-home');
  const picker = el('pack');
  assert.equal(picker.options.length, 8);
  assert.equal(el('pack-size').textContent, '500');
  picker.value = '8';
  picker.dispatchEvent(new dom.window.Event('change'));
  assert.equal(el('pack-size').textContent, '341');
  assert.equal(el('learned').textContent, '0');
  assert.equal(el('due-today').textContent, '0');
  assert.equal(el('session-size').textContent, '29', 'The allowance is shared across packages');
  click('start');
  assert.equal(el('word').textContent, betaWords[3500].word);
  assert.deepEqual(saved().session.queue, betaWords.slice(3500, 3529).map(card => card.id));
} finally {
  globalThis.Date = DateOriginal;
  dom.window.close();
}
console.log(`Verified ${betaWords.length} beta cards, voice selection, assessment, one- and ten-minute returns, and isolated progress.`);
