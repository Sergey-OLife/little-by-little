import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { betaWords } from '../dist/data/beta-words.mjs';

const path = name => new URL('../dist/' + name, import.meta.url);
const read = name => readFileSync(path(name), 'utf8');
const key = 'little-by-little:beta:v1';
const legacy = 'little-by-little:v2';
const normal = value => value.replaceAll('’', "'").toLowerCase();
const tokens = value => normal(value).match(/[a-z]+(?:'[a-z]+)*/g) ?? [];
const textFields = ['word', 'ipa', 'source', 'translation', 'definition', 'example', 'exampleRu', 'analysis'];

execFileSync(process.execPath, [fileURLToPath(new URL('./build-beta-words.mjs', import.meta.url)), '--check']);
assert(betaWords.length >= 1000, 'Expected at least five complete beta batches');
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
localStorage.setItem(legacy, 'independent course progress');
const saved = () => JSON.parse(localStorage.getItem(key));

try {
  await import('../dist/beta.mjs');
  assert.equal(el('home').hidden, false);
  assert.equal(el('due-today').textContent, '0');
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
  assert.equal(localStorage.getItem(legacy), 'independent course progress');
} finally {
  globalThis.Date = DateOriginal;
  dom.window.close();
}
console.log(`Verified ${betaWords.length} beta cards, voice selection, assessment, one- and ten-minute returns, and isolated progress.`);
