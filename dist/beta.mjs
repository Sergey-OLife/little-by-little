import { courseWords, previousBetaWords } from './data/course-words.mjs';
import { createDialogueScreen, dialoguesById } from './dialogue-screen.mjs';
import { Rating, State } from './assets/fsrs.mjs';
import { dayKey, MINUTE, reviewChoices, shiftDay } from './schedule.mjs';

const key = 'little-by-little:beta:v1';
const catalog = 'course-6200';
const cards = new Map(courseWords.map(card => [card.id, card]));
const normal = word => word.replaceAll('’', "'").toLowerCase();
const byWord = new Map(courseWords.map(card => [normal(card.word), card.id]));
const byBetaId = new Map(previousBetaWords.map((word, index) => [`beta-${index + 1}`, word]));
const packSize = 500;
export const packs = Array.from({ length: Math.ceil(courseWords.length / packSize) }, (_, index) => {
  const offset = index * packSize;
  const words = courseWords.slice(offset, offset + packSize);
  return { number: index + 1, start: offset + 1, end: offset + words.length, words };
});
const defaultSettings = { newLimit: 20, sound: true, pack: 1 };
const el = id => document.getElementById(id);
const numbers = new Intl.NumberFormat('ru-RU');
const synthesis = window.speechSynthesis;

let data = load();
let study = false;
let current = null;
let revealed = false;
let timer;
let playingClip;
let speaking;
let preload;

function emptyProgress() {
  return {
    version: 1, catalog, updatedAt: null, cards: {}, archived: {}, migration: null,
    session: null, daily: null, settings: { ...defaultSettings }, dialogues: {},
  };
}

function validLimit(value) {
  return Number.isInteger(value) && value >= 12 && value <= 30;
}

function parseProgress(saved, strict = true) {
  if (saved?.version !== 1 || (saved.catalog !== undefined && saved.catalog !== catalog) ||
      !saved.cards || typeof saved.cards !== 'object' || Array.isArray(saved.cards)) {
    throw new Error('Invalid progress document');
  }
  const clean = emptyProgress();
  const upgrading = saved.catalog !== catalog;
  const remap = id => {
    if (!upgrading) return cards.has(id) ? id : undefined;
    const word = byBetaId.get(id);
    return word && byWord.get(normal(word));
  };
  clean.updatedAt = saved.updatedAt ?? null;
  let moved = 0;
  for (const [id, card] of Object.entries(saved.cards)) {
    if (Number.isFinite(Date.parse(card?.due))) {
      const currentId = remap(id);
      if (currentId) {
        clean.cards[currentId] = card;
        moved += 1;
        continue;
      }
      if (upgrading && byBetaId.has(id)) {
        clean.archived[id] = { word: byBetaId.get(id), state: card };
        continue;
      }
    }
    if (strict) throw new Error('Invalid saved card');
  }
  if (!upgrading && saved.archived && typeof saved.archived === 'object' && !Array.isArray(saved.archived)) {
    for (const [id, entry] of Object.entries(saved.archived)) {
      if (byBetaId.get(id) === entry?.word && Number.isFinite(Date.parse(entry?.state?.due))) {
        clean.archived[id] = entry;
      } else if (strict) throw new Error('Invalid archived card');
    }
  }
  const previousCount = saved.migration?.moved;
  if (upgrading || (Number.isInteger(previousCount) && previousCount >= 0)) {
    clean.migration = { moved: upgrading ? moved : previousCount };
  }
  const session = saved.session;
  if (Array.isArray(session?.queue) && Number.isInteger(session.size) &&
      session.size >= session.queue.length && Number.isInteger(session.reviews) && session.reviews >= 0) {
    const queue = [...new Set(session.queue.map(remap).filter(Boolean))];
    clean.session = { queue, size: session.size - session.queue.length + queue.length, reviews: session.reviews };
  }
  const daily = saved.daily;
  if (/^\d{4}-\d{2}-\d{2}$/.test(daily?.date) && Array.isArray(daily.ids)) {
    const ids = daily.ids.map(id => remap(id) ?? (byBetaId.has(id) ? id : undefined)).filter(Boolean);
    clean.daily = { date: daily.date, ids: [...new Set(ids)] };
  }
  if (saved.dialogues !== undefined) {
    if (saved.dialogues && typeof saved.dialogues === 'object' && !Array.isArray(saved.dialogues)) {
      for (const [id, entry] of Object.entries(saved.dialogues)) {
        const completedAt = entry?.completedAt;
        if (dialoguesById.has(id) && typeof completedAt === 'string' && Number.isFinite(Date.parse(completedAt))) {
          clean.dialogues[id] = { completedAt };
        } else if (strict) throw new Error('Invalid completed dialogue');
      }
    } else if (strict) throw new Error('Invalid dialogue progress');
  }
  const settings = saved.settings;
  if (validLimit(settings?.newLimit)) clean.settings.newLimit = settings.newLimit;
  if (typeof settings?.sound === 'boolean') clean.settings.sound = settings.sound;
  if (Number.isInteger(settings?.pack) && settings.pack >= 1 && settings.pack <= packs.length) {
    clean.settings.pack = settings.pack;
  }
  return clean;
}

function load() {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return emptyProgress();
    const saved = JSON.parse(stored);
    const progress = parseProgress(saved, false);
    if (saved.catalog !== catalog) {
      try {
        if (localStorage.getItem(key) === stored) localStorage.setItem(key, JSON.stringify(progress));
      } catch {
        showStatus('Браузер заблокировал сохранение. Скачайте прогресс перед закрытием страницы.');
      }
    }
    return progress;
  } catch {
    showStatus('Не удалось прочитать сохранённый прогресс.');
    return emptyProgress();
  }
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

function selectedWords() {
  return packs[data.settings.pack - 1].words;
}

function home() {
  window.clearTimeout(timer);
  study = false;
  current = null;
  revealed = false;
  stopAudio();
  preloadAudio();
  el('home').hidden = false;
  el('settings').hidden = true;
  el('study').hidden = true;
  const now = new Date();
  const tomorrow = shiftDay(now, 1);
  const words = selectedWords();
  const reviewed = words.map(({ id }) => data.cards[id]).filter(Boolean);
  el('pack').value = data.settings.pack;
  el('total').textContent = numbers.format(cards.size);
  el('pack-size').textContent = numbers.format(words.length);
  el('session-size').textContent = remainingNew(now);
  el('daily-limit').textContent = data.settings.newLimit;
  el('due-today').textContent = numbers.format(reviewed.filter(card => Date.parse(card.due) < +tomorrow).length);
  el('learned').textContent = numbers.format(reviewed.filter(card => card.state === State.Review).length);
}

function settings() {
  el('home').hidden = true;
  el('study').hidden = true;
  el('settings').hidden = false;
  el('new-limit').value = data.settings.newLimit;
  el('sound').checked = data.settings.sound;
  const report = el('migration-report');
  report.hidden = !data.migration;
  report.textContent = data.migration
    ? `Перенесено карточек с оценками: ${numbers.format(data.migration.moved)}. В архиве: ${numbers.format(Object.keys(data.archived).length)}.`
    : '';
  updateEstimate();
}

function updateEstimate() {
  const days = Math.ceil((cards.size - Object.keys(data.cards).length) / data.settings.newLimit);
  el('estimate').textContent = `Дней до знакомства со всеми словами: примерно ${numbers.format(days)}.`;
}

function dueTime(id) {
  return data.cards[id] ? Date.parse(data.cards[id].due) : 0;
}

function introducedToday(now) {
  return data.daily?.date === dayKey(now) ? data.daily.ids : [];
}

function remainingNew(now) {
  return Math.max(0, data.settings.newLimit - introducedToday(now).length);
}

function difficult(id) {
  const { lastGrade, state } = data.cards[id];
  return lastGrade === 'Again' || lastGrade === 'Hard' || state !== State.Review;
}

function compareReviews(a, b) {
  const first = dueTime(a);
  const second = dueTime(b);
  return dayKey(new Date(first)).localeCompare(dayKey(new Date(second))) ||
    Number(difficult(b)) - Number(difficult(a)) || first - second;
}

function start(resume) {
  const now = new Date();
  const tomorrow = shiftDay(now, 1);
  const packIds = selectedWords().map(({ id }) => id);
  const inPack = new Set(packIds);
  const session = resume && data.session?.queue.some(id => inPack.has(id)) ? data.session : null;
  const reviewed = packIds.filter(id => data.cards[id]);
  const due = reviewed.filter(id => dueTime(id) <= +now ||
    (dueTime(id) < +tomorrow && ['Again', 'Hard'].includes(data.cards[id].lastGrade)));
  const introduced = new Set(introducedToday(now));
  const previous = session?.queue.filter(id => inPack.has(id));
  const pending = previous ?? packIds;
  const seen = pending.filter(id => !data.cards[id] && introduced.has(id));
  const unseen = pending.filter(id => !data.cards[id] && !introduced.has(id)).slice(0, remainingNew(now));
  const queue = [...new Set([...due, ...(previous?.filter(id => data.cards[id]) ?? []), ...seen, ...unseen])];
  const finished = session ? session.size - session.queue.length : 0;
  data.session = { queue, size: finished + queue.length, reviews: session?.reviews ?? 0 };
  save(now);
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
  const introduced = introducedToday(now);
  const ready = id => dueTime(id) <= +now &&
    (data.cards[id] || introduced.includes(id) || remainingNew(now) > 0);
  const reviewsReady = queue.filter(id => data.cards[id] && ready(id)).sort(compareReviews);
  const id = queue.includes(current) && ready(current) ? current : reviewsReady[0] ?? queue.find(ready);
  if (id) {
    if (!data.cards[id] && !introduced.includes(id)) {
      data.daily = { date: dayKey(now), ids: [...introduced, id] };
      save(now);
    }
    showCard(id, focus || current !== id);
    preloadAudio(reviewsReady.find(other => other !== id) ?? queue.find(other => other !== id && ready(other)));
    return;
  }
  stopAudio();
  current = null;
  el('card').hidden = true;
  el('grades').hidden = true;
  el('message').hidden = false;
  const nextReview = queue.filter(id => data.cards[id]).sort((a, b) => dueTime(a) - dueTime(b))[0];
  const next = nextReview ? dueTime(nextReview) : Infinity;
  preloadAudio(nextReview);
  const nextDay = Math.min(...selectedWords().filter(({ id }) => data.cards[id]).map(({ id }) => dueTime(id)));
  if (Number.isFinite(next)) {
    const seconds = Math.max(1, Math.ceil((next - now) / 1000));
    const formatted = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    el('message-title').textContent = 'Пауза до повторения';
    el('message-text').textContent = `Следующая карточка через ${formatted}.`;
    timer = window.setTimeout(() => advance(), Math.min(1_000, next - now));
  } else {
    el('message-title').textContent = size ? 'Сессия завершена' : 'Карточек пока нет';
    el('message-text').textContent = !size && Number.isFinite(nextDay)
      ? 'Ближайшее повторение ' + new Date(nextDay).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) + '.'
      : remainingNew(now) === 0
        ? 'Дневной лимит новых карточек исчерпан. Повторения доступны по расписанию.'
        : 'Откройте старт, чтобы проверить сроки и начать следующую сессию.';
  }
  if (focus) el('message-title').focus();
}

function showCard(id, focus) {
  if (current !== id) {
    stopAudio();
    revealed = false;
  }
  const card = cards.get(id);
  if (current !== id) {
    const image = el('scene-image');
    image.hidden = !card.image;
    if (card.image) image.src = './' + card.image;
    else image.removeAttribute('src');
  }
  current = id;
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
  advance(now, true);
}

function voice() {
  const voices = synthesis?.getVoices() ?? [];
  const language = value => value.lang.toLowerCase().replaceAll('_', '-');
  return voices.find(value => language(value) === 'en-gb') ??
    voices.find(value => /^en(?:-|$)/.test(language(value)));
}

function clipPath(card, field) {
  const path = field === 'word' ? card.audioWord : card.audioExample;
  return path && './' + path;
}

function preloadAudio(id) {
  if (preload?.id === id && data.settings.sound) return;
  preload?.controller.abort();
  preload = undefined;
  if (!id || !data.settings.sound || !window.fetch) return;
  const controller = new window.AbortController();
  preload = { id, controller };
  for (const field of ['word', 'example']) {
    const path = clipPath(cards.get(id), field);
    if (path) window.fetch(path, { signal: controller.signal }).then(response => response.arrayBuffer())
      .catch(() => { /* The play button can retry the request. */ });
  }
}

function audioStatus(message = '') {
  el('voice-status').hidden = !message;
  el('voice-status').textContent = message;
}

function stopAudio() {
  const clip = playingClip;
  playingClip = undefined;
  speaking = undefined;
  clip?.pause();
  synthesis?.cancel();
  audioStatus();
}

function updateAudio() {
  const enabled = data.settings.sound;
  for (const id of ['speak-word', 'speak-example']) el(id).hidden = !enabled;
  if (!enabled) {
    stopAudio();
    preloadAudio();
  }
}

function speakFallback(text) {
  const unavailable = 'Аудиофайл недоступен. Синтез речи тоже недоступен.';
  const Utterance = window.SpeechSynthesisUtterance;
  if (!synthesis || typeof Utterance !== 'function') {
    audioStatus(unavailable);
    return;
  }
  const selected = voice();
  const utterance = new Utterance(text);
  if (selected) utterance.voice = selected;
  utterance.lang = selected?.lang ?? 'en-GB';
  utterance.rate = 0.9;
  speaking = utterance;
  const british = utterance.lang.toLowerCase().replaceAll('_', '-') === 'en-gb';
  audioStatus(british
    ? 'Аудиофайл недоступен. Используется синтез речи.'
    : 'Аудиофайл недоступен. Используется синтез речи с другим английским голосом.');
  utterance.addEventListener('error', () => {
    if (speaking === utterance) audioStatus(unavailable);
  }, { once: true });
  synthesis.speak(utterance);
}

function speak(field) {
  if (!data.settings.sound || !current) return;
  stopAudio();
  const card = cards.get(current);
  const path = clipPath(card, field);
  if (!path) {
    speakFallback(card[field]);
    return;
  }
  const clip = new window.Audio(path);
  playingClip = clip;
  const fallback = () => {
    if (playingClip !== clip) return;
    playingClip = undefined;
    clip.pause();
    speakFallback(card[field]);
  };
  clip.addEventListener('error', fallback, { once: true });
  clip.play().catch(fallback);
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

async function importProgress(event) {
  const field = event.currentTarget;
  const file = field.files?.[0];
  if (!file) return;
  try {
    data = parseProgress(JSON.parse(await file.text()));
  } catch {
    showStatus('Не удалось импортировать прогресс. Выберите JSON, скачанный из этого курса.');
    return;
  } finally {
    field.value = '';
  }
  save();
  settings();
  updateAudio();
  if (el('status').hidden) showStatus('Прогресс восстановлен.');
}

el('open-settings').addEventListener('click', () => {
  settings();
  el('settings-title').focus();
});
el('close-settings').addEventListener('click', () => {
  home();
  el('open-settings').focus();
});
el('new-limit').addEventListener('input', event => {
  const newLimit = event.target.valueAsNumber;
  if (!validLimit(newLimit)) return;
  data.settings.newLimit = newLimit;
  save();
  updateEstimate();
});
el('new-limit').addEventListener('change', settings);
el('sound').addEventListener('change', event => {
  data.settings.sound = event.target.checked;
  save();
  updateAudio();
});
el('import-file').addEventListener('change', importProgress);
el('reset-progress').addEventListener('click', () => {
  if (!window.confirm('Сбросить прогресс британского курса?')) return;
  const selected = data.settings;
  data = { ...emptyProgress(), settings: selected };
  save();
  settings();
  if (el('status').hidden) showStatus('Прогресс британского курса сброшен.');
});
for (const pack of packs) {
  const option = document.createElement('option');
  option.value = pack.number;
  option.textContent = `Пакет ${pack.number} · ${numbers.format(pack.start)}–${numbers.format(pack.end)}`;
  el('pack').append(option);
}
el('pack').addEventListener('change', event => {
  data.settings.pack = Number(event.target.value);
  data.session = null;
  save();
  home();
});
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
el('settings-export').addEventListener('click', exportProgress);
window.addEventListener('storage', event => {
  if (event.key !== key) return;
  data = load();
  if (!el('dialogue-screen').hidden) dialogueScreen.update();
  else if (study && data.session) {
    current = null;
    revealed = false;
    advance();
  } else if (!el('settings').hidden) settings();
  else home();
  updateAudio();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && study) advance();
});

const dialogueScreen = createDialogueScreen({
  getProgress: () => data.dialogues,
  soundEnabled: () => data.settings.sound,
  complete: id => {
    if (data.dialogues[id]) return;
    const now = new Date();
    data.dialogues[id] = { completedAt: now.toISOString() };
    save(now);
  },
});

function routeDialogues() {
  const route = /^#dialogues(?:\/([a-z]+-\d{2}))?$/u.exec(window.location.hash);
  if (route) {
    home();
    el('home').hidden = true;
    dialogueScreen.show(route[1]);
  } else if (!el('dialogue-screen').hidden) {
    dialogueScreen.hide();
    home();
    el('open-dialogues').focus();
  }
}

window.addEventListener('hashchange', routeDialogues);
home();
updateAudio();
routeDialogues();
