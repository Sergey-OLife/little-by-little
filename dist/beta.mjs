import { betaWords } from './data/beta-words.mjs';
import { Rating, State } from './assets/fsrs.mjs';
import { DEFAULT_SETTINGS, MINUTE, reviewChoices } from './schedule.mjs';

const key = 'little-by-little:beta:v1';
const cards = new Map(betaWords.map(card => [card.id, card]));
const limit = DEFAULT_SETTINGS.dailyLimit;
const el = id => document.getElementById(id);
const numbers = new Intl.NumberFormat('ru-RU');
const synthesis = window.speechSynthesis;

let data = load();
let study = false;
let current = null;
let revealed = false;
let timer;

function load() {
  const clean = { version: 1, updatedAt: null, cards: {}, session: null };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version !== 1 || !saved.cards || typeof saved.cards !== 'object') return clean;
    clean.updatedAt = saved.updatedAt ?? null;
    clean.cards = Object.fromEntries(Object.entries(saved.cards)
      .filter(([id, card]) => cards.has(id) && Number.isFinite(Date.parse(card?.due))));
    const session = saved.session;
    if (Array.isArray(session?.queue) && Number.isInteger(session.size) &&
        session.size >= session.queue.length && Number.isInteger(session.reviews)) {
      clean.session = { ...session, queue: [...new Set(session.queue.filter(id => cards.has(id)))] };
    }
  } catch {
    showStatus('Не удалось прочитать сохранённый прогресс.');
  }
  return clean;
}

function showStatus(message) {
  el('status').textContent = message;
  el('status').hidden = !message;
}

function save(now = new Date()) {
  data.updatedAt = now.toISOString();
  try {
    localStorage.setItem(key, JSON.stringify(data));
    showStatus('');
  } catch {
    showStatus('Браузер заблокировал сохранение. Скачайте прогресс перед закрытием страницы.');
  }
}

function home() {
  window.clearTimeout(timer);
  study = false;
  current = null;
  revealed = false;
  synthesis?.cancel();
  el('home').hidden = false;
  el('study').hidden = true;
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const reviewed = Object.values(data.cards);
  el('total').textContent = numbers.format(cards.size);
  el('session-size').textContent = limit;
  el('due-today').textContent = numbers.format(reviewed.filter(card => Date.parse(card.due) < +tomorrow).length);
  el('learned').textContent = numbers.format(reviewed.filter(card => card.state === State.Review).length);
}

function dueTime(id) {
  return data.cards[id] ? Date.parse(data.cards[id].due) : 0;
}

function start(resume) {
  const now = new Date();
  if (!resume || !data.session?.queue.length) {
    const due = Object.keys(data.cards).filter(id => dueTime(id) <= +now)
      .sort((a, b) => dueTime(a) - dueTime(b));
    const unseen = betaWords.filter(({ id }) => !data.cards[id]).map(card => card.id);
    const queue = [...due, ...unseen].slice(0, limit);
    data.session = { queue, size: queue.length, reviews: 0 };
    save(now);
  }
  study = true;
  el('home').hidden = true;
  el('study').hidden = false;
  advance(now, true);
}

function advance(now = new Date(), focus = false) {
  window.clearTimeout(timer);
  if (!study) return;
  const { queue, size, reviews } = data.session;
  el('progress').max = size || 1;
  el('progress').value = size - queue.length;
  el('progress-count').textContent = `Осталось ${queue.length} из ${size}`;
  el('review-count').textContent = reviews;
  const ready = id => dueTime(id) <= +now;
  const id = queue.includes(current) && ready(current) ? current : queue.find(ready);
  if (id) {
    showCard(id, focus || current !== id);
    return;
  }
  current = null;
  el('card').hidden = true;
  el('grades').hidden = true;
  el('message').hidden = false;
  const next = queue.length ? Math.min(...queue.map(dueTime)) : Infinity;
  const nextDay = Object.keys(data.cards).length ? Math.min(...Object.keys(data.cards).map(dueTime)) : Infinity;
  if (queue.length) {
    const seconds = Math.max(1, Math.ceil((next - now) / 1000));
    const formatted = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    el('message-title').textContent = 'Пауза до повторения';
    el('message-text').textContent = `Следующая карточка через ${formatted}.`;
    timer = window.setTimeout(() => advance(), Math.min(1_000, next - now));
  } else {
    el('message-title').textContent = size ? 'Сессия завершена' : 'Карточек пока нет';
    el('message-text').textContent = !size && Number.isFinite(nextDay)
      ? 'Ближайшее повторение ' + new Date(nextDay).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) + '.'
      : 'Откройте старт, чтобы проверить сроки и начать следующую сессию.';
  }
  if (focus) el('message-title').focus();
}

function showCard(id, focus) {
  if (current !== id) revealed = false;
  current = id;
  const card = cards.get(id);
  for (const [field, target] of [
    ['word', 'word'], ['ipa', 'ipa'], ['translation', 'translation'], ['definition', 'definition'],
    ['example', 'example'], ['exampleRu', 'example-ru'], ['analysis', 'analysis'],
  ]) el(target).textContent = card[field];
  el('message').hidden = true;
  el('card').hidden = false;
  renderAnswer();
  if (focus) el('word').focus();
}

function renderAnswer() {
  el('answer').hidden = !revealed;
  el('grades').hidden = !revealed;
  el('reveal').hidden = revealed;
}

function grade(name, now = new Date()) {
  if (!revealed || !current) return;
  const rating = Rating[name];
  const result = reviewChoices(data.cards[current], now)[rating].card;
  const delay = { Again: MINUTE, Hard: 10 * MINUTE }[name];
  if (delay) result.due = new Date(+now + delay);
  data.cards[current] = { ...result, due: result.due.toISOString(), lastGrade: name };
  const session = data.session;
  session.queue = session.queue.filter(id => id !== current);
  if (delay) session.queue.push(current);
  session.reviews += 1;
  current = null;
  revealed = false;
  save(now);
  synthesis?.cancel();
  advance(now, true);
}

function voice() {
  const voices = synthesis?.getVoices() ?? [];
  const language = value => value.lang.toLowerCase().replaceAll('_', '-');
  return voices.find(value => language(value) === 'en-gb') ??
    voices.find(value => /^en(?:-|$)/.test(language(value)));
}

function updateAudio() {
  const selected = voice();
  const available = !!selected && typeof window.SpeechSynthesisUtterance === 'function';
  for (const id of ['speak-word', 'speak-example']) el(id).hidden = !available;
  const fallback = available && selected.lang.toLowerCase().replaceAll('_', '-') !== 'en-gb';
  el('voice-status').hidden = !fallback;
  el('voice-status').textContent = fallback ? 'Британский голос недоступен. Используется другой английский голос.' : '';
}

function speak(field) {
  const selected = voice();
  if (!current || !selected || typeof window.SpeechSynthesisUtterance !== 'function') return;
  const utterance = new SpeechSynthesisUtterance(cards.get(current)[field]);
  utterance.voice = selected;
  utterance.lang = selected.lang;
  utterance.rate = 0.9;
  synthesis.cancel();
  synthesis.speak(utterance);
}

function exportProgress() {
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'little-by-little-beta-progress.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

el('continue').addEventListener('click', () => start(true));
el('start').addEventListener('click', () => start(false));
el('go-home').addEventListener('click', () => {
  home();
  el('home-title').focus();
});
el('reveal').addEventListener('click', () => {
  revealed = true;
  renderAnswer();
  el('translation').focus();
});
for (const button of el('grades').querySelectorAll('[data-grade]')) {
  button.addEventListener('click', () => grade(button.dataset.grade));
}
el('speak-word').addEventListener('click', () => speak('word'));
el('speak-example').addEventListener('click', () => speak('example'));
el('export').addEventListener('click', exportProgress);
synthesis?.addEventListener('voiceschanged', updateAudio);
window.addEventListener('storage', event => {
  if (event.key !== key) return;
  data = load();
  if (study && data.session) {
    current = null;
    revealed = false;
    advance();
  } else home();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && study) advance();
});

home();
updateAudio();
