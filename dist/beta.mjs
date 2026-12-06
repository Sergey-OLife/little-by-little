import { courseWords, previousBetaWords } from './data/course-words.mjs';
import { ipaGa } from './data/ipa-ga.mjs';
import { classicWords } from './data/classic-words.mjs';
import { createDialogueScreen, dialoguesById } from './dialogue-screen.mjs';
import { Rating, State } from './assets/fsrs.mjs';
import { dayKey, MINUTE, reviewChoices, shiftDay } from './schedule.mjs';

const key = 'little-by-little:beta:v1';
const legacyKey = 'little-by-little:v2';
const catalog = 'course-6200';
const STAGES = ['remember', 'listening', 'active'];
const MIN_NEW = 12;
const MAX_NEW = 30;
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
const defaultSettings = { newLimit: 20, sound: true, pack: 1, stage: 'remember', accent: 'rp' };
const el = id => document.getElementById(id);
const numbers = new Intl.NumberFormat('ru-RU');
const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
const synthesis = window.speechSynthesis;

let data = load();
let study = false;
let current = null;
let revealed = false;
let timer;
let playingClip;
let speaking;
let preload;
let accentMissing = false;

function emptyProgress() {
  return {
    version: 1, catalog, updatedAt: null, cards: {}, archived: {}, migration: null,
    session: null, daily: null, settings: { ...defaultSettings }, dialogues: {},
  };
}

function limitValue(value) {
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed)) return defaultSettings.newLimit;
  return Math.min(MAX_NEW, Math.max(MIN_NEW, parsed));
}

function validLimit(value) {
  return Number.isInteger(value) && value >= MIN_NEW && value <= MAX_NEW;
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
  if (settings?.newLimit != null) clean.settings.newLimit = limitValue(settings.newLimit);
  if (typeof settings?.sound === 'boolean') clean.settings.sound = settings.sound;
  if (Number.isInteger(settings?.pack) && settings.pack >= 1 && settings.pack <= packs.length) {
    clean.settings.pack = settings.pack;
  }
  if (STAGES.includes(settings?.stage)) clean.settings.stage = settings.stage;
  if (settings?.accent === 'ga' || settings?.accent === 'rp') clean.settings.accent = settings.accent;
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

const stageNotes = {
  listening: 'Слушайте диалоги и проверяйте, что поняли смысл реплик.',
  active: 'По русскому переводу введите английское слово и проверьте себя.',
};

function renderStages() {
  const stage = data.settings.stage;
  for (const button of el('stage-picker').querySelectorAll('[data-stage]')) {
    button.setAttribute('aria-pressed', String(button.dataset.stage === stage));
  }
  const listening = stage === 'listening';
  el('stage-summary').hidden = listening;
  el('continue').hidden = listening;
  el('start').hidden = listening;
  el('stage-note').hidden = !stageNotes[stage];
  el('stage-note').textContent = stageNotes[stage] ?? '';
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
  el('schedule').hidden = true;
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
  renderStages();
}

function setStage(next) {
  if (!STAGES.includes(next) || next === data.settings.stage) return;
  data.settings.stage = next;
  save();
  home();
}

function settings() {
  el('home').hidden = true;
  el('study').hidden = true;
  el('schedule').hidden = true;
  el('settings').hidden = false;
  const limit = el('new-limit');
  limit.min = String(MIN_NEW);
  limit.max = String(MAX_NEW);
  limit.step = '1';
  limit.value = data.settings.newLimit;
  limit.removeAttribute('aria-invalid');
  el('limit-hint').textContent = `От ${MIN_NEW} до ${MAX_NEW} карточек в день.`;
  el('sound').checked = data.settings.sound;
  el('accent').value = data.settings.accent;
  el('accent-audio-note').hidden = data.settings.accent !== 'ga';
  const report = el('migration-report');
  report.hidden = !data.migration;
  report.textContent = data.migration
    ? `Перенесено карточек с оценками: ${numbers.format(data.migration.moved)}. В архиве: ${numbers.format(Object.keys(data.archived).length)}.`
    : '';
  el('classic-status').hidden = true;
  renderClassicPreview();
  updateEstimate();
}

function updateEstimate() {
  const days = Math.ceil((cards.size - Object.keys(data.cards).length) / data.settings.newLimit);
  el('estimate').textContent = `Дней до знакомства со всеми словами: примерно ${numbers.format(days)}.`;
}

function classicMatches() {
  const preview = { found: 0, matched: 0, cards: [], error: false, missing: true };
  let saved;
  try {
    const raw = localStorage.getItem(legacyKey);
    if (!raw) return preview;
    saved = JSON.parse(raw);
  } catch {
    preview.error = true;
    return preview;
  }
  preview.missing = false;
  if (!saved || typeof saved.cards !== 'object' || Array.isArray(saved.cards)) return preview;
  const latest = new Map();
  for (const [id, state] of Object.entries(saved.cards)) {
    const due = Date.parse(state?.due);
    if (!Number.isFinite(due)) continue;
    preview.found += 1;
    const word = classicWords[id];
    const target = word && byWord.get(normal(word));
    if (!target) continue;
    preview.matched += 1;
    const card = { ...state, due: new Date(due).toISOString() };
    const previous = latest.get(target);
    if (!previous || Date.parse(previous.due) < due) latest.set(target, card);
  }
  preview.cards = [...latest.entries()].map(([id, card]) => ({ id, card }));
  return preview;
}

function renderClassicPreview() {
  const preview = classicMatches();
  const button = el('classic-import');
  const label = el('classic-preview');
  button.disabled = preview.cards.length === 0;
  if (preview.error) {
    label.textContent = 'Не удалось прочитать прогресс классического курса.';
  } else if (preview.missing) {
    label.textContent = 'В этом браузере нет прогресса классического курса.';
  } else if (preview.found === 0) {
    label.textContent = 'В прогрессе классического курса пока нет оценок.';
  } else {
    const words = preview.cards.length;
    label.textContent = `Карточек с оценками: ${numbers.format(preview.found)}. ` +
      `Совпало по слову с британским курсом: ${numbers.format(preview.matched)} ` +
      `(${numbers.format(words)} ${words === 1 ? 'слово' : words >= 2 && words <= 4 ? 'слова' : 'слов'}).`;
  }
  return preview;
}

function transferClassic() {
  const preview = classicMatches();
  if (preview.error) {
    showStatus('Не удалось прочитать прогресс классического курса.');
    return;
  }
  let created = 0;
  let updated = 0;
  let kept = 0;
  for (const { id, card } of preview.cards) {
    const existing = data.cards[id];
    if (existing && Date.parse(existing.due) >= Date.parse(card.due)) {
      kept += 1;
      continue;
    }
    data.cards[id] = card;
    if (existing) updated += 1;
    else created += 1;
  }
  save();
  settings();
  if (!created && !updated) {
    el('classic-status').textContent = kept
      ? 'Все совпавшие оценки уже есть, более поздние оценки британского курса сохранены.'
      : 'Переносить нечего: совпадений по слову нет.';
  } else {
    el('classic-status').textContent =
      `Перенесено новых: ${numbers.format(created)}. Обновлено: ${numbers.format(updated)}. ` +
      `Сохранено более поздних оценок: ${numbers.format(kept)}.`;
  }
  el('classic-status').hidden = false;
  el('classic-status').focus();
}

function monthSchedule(now = new Date()) {
  const months = Array.from({ length: 12 }, (_, index) => ({
    from: new Date(now.getFullYear(), now.getMonth() + index, 1),
    count: 0,
  }));
  const end = new Date(now.getFullYear(), now.getMonth() + 12, 1);
  for (const { id } of selectedWords()) {
    const due = Date.parse(data.cards[id]?.due);
    if (!Number.isFinite(due) || due >= +end) continue;
    let index = 0;
    while (index < months.length - 1 && due >= +months[index + 1].from) index += 1;
    months[index].count += 1;
  }
  return months;
}

function renderSchedule(now = new Date()) {
  const months = monthSchedule(now);
  el('schedule-rows').replaceChildren(...months.map(month => {
    const row = document.createElement('tr');
    const label = document.createElement('th');
    label.scope = 'row';
    label.textContent = monthFormat.format(month.from);
    const cell = document.createElement('td');
    cell.textContent = numbers.format(month.count);
    row.append(label, cell);
    return row;
  }));
  const total = months.reduce((sum, month) => sum + month.count, 0);
  el('schedule-note').textContent = `Всего к повторению за 12 месяцев: ${numbers.format(total)}.`;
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

function gaTranscript(word) {
  const values = [ipaGa[word], ipaGa[String(word).toLowerCase()]];
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

// The GA table is reference only: it changes the printed transcription, never
// the British recording. A missing entry keeps RP and says why.
function transcript(card) {
  if (data.settings.accent !== 'ga') return { text: card.ipa, missing: false };
  const ga = gaTranscript(card.word);
  return ga ? { text: ga, missing: false } : { text: card.ipa, missing: true };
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
  const shown = transcript(card);
  el('ipa').textContent = shown.text;
  accentMissing = shown.missing;
  el('accent-note').textContent = shown.missing ? 'GA-транскрипция недоступна' : '';
  const exampleIpa = card.ipaExample?.trim() ?? '';
  el('example-ipa').textContent = exampleIpa;
  el('example-ipa').hidden = !exampleIpa;
  el('active-translation').textContent = card.translation;
  el('active-example-ru').textContent = card.exampleRu;
  el('translate-input').value = '';
  el('translate-input').removeAttribute('aria-invalid');
  el('translate-result').hidden = true;
  el('translate-result').textContent = '';
  el('message').hidden = true;
  el('card').hidden = false;
  renderAnswer();
  if (focus) (data.settings.stage === 'active' ? el('translate-input') : el('word')).focus();
}

function renderAnswer() {
  const reverse = data.settings.stage === 'active';
  const hiddenWord = reverse && !revealed;
  const card = el('card');
  if (hiddenWord) {
    card.removeAttribute('aria-labelledby');
    card.setAttribute('aria-label', 'Перевод в актив');
  } else {
    card.setAttribute('aria-labelledby', 'word');
    card.removeAttribute('aria-label');
  }
  el('answer').hidden = !revealed;
  el('answer').setAttribute('aria-labelledby', reverse ? 'word' : 'translation');
  el('grades').hidden = !revealed;
  el('reveal').hidden = revealed || reverse;
  el('active-prompt').hidden = !reverse;
  el('word').hidden = hiddenWord;
  el('ipa').hidden = hiddenWord;
  el('accent-note').hidden = hiddenWord || !accentMissing;
  el('speak-word').hidden = !data.settings.sound || hiddenWord;
  el('translate').hidden = !reverse || revealed;
  el('translation').hidden = reverse;
  el('example-ru').hidden = reverse;
}

function checkTranslation(event) {
  event?.preventDefault();
  if (!current || revealed) return;
  const field = el('translate-input');
  const value = field.value.trim();
  const result = el('translate-result');
  if (!value) {
    field.setAttribute('aria-invalid', 'true');
    result.hidden = false;
    result.textContent = 'Введите английское слово.';
    field.focus();
    return;
  }
  const card = cards.get(current);
  const correct = normal(value) === normal(card.word);
  field.removeAttribute('aria-invalid');
  revealed = true;
  result.hidden = false;
  result.textContent = correct ? 'Верно: ' + card.word + '.' : 'Правильный ответ: ' + card.word + '.';
  renderAnswer();
  result.focus();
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
  if (current) renderAnswer();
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
  if (!validLimit(newLimit)) {
    event.target.setAttribute('aria-invalid', 'true');
    el('limit-hint').textContent = `Введите целое число от ${MIN_NEW} до ${MAX_NEW}.`;
    return;
  }
  event.target.removeAttribute('aria-invalid');
  el('limit-hint').textContent = `От ${MIN_NEW} до ${MAX_NEW} карточек в день.`;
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
el('accent').addEventListener('change', event => {
  data.settings.accent = event.target.value === 'ga' ? 'ga' : 'rp';
  save();
  el('accent-audio-note').hidden = data.settings.accent !== 'ga';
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
el('stage-picker').addEventListener('click', event => {
  const button = event.target.closest?.('[data-stage]');
  if (!button) return;
  setStage(button.dataset.stage);
  if (button.dataset.stage === 'listening') {
    window.location.hash = '#dialogues';
    routeDialogues();
  }
});
el('open-schedule').addEventListener('click', () => {
  home();
  el('home').hidden = true;
  renderSchedule();
  el('schedule').hidden = false;
  el('schedule-title').focus();
});
el('close-schedule').addEventListener('click', () => {
  home();
  el('home-title').focus();
});
el('translate').addEventListener('submit', checkTranslation);
el('classic-import').addEventListener('click', transferClassic);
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

const preparedTurns = new WeakSet();

function dialogueForTurn(line) {
  for (const dialogue of dialoguesById.values()) {
    const index = dialogue.turns.findIndex(turn => turn.en === line);
    if (index >= 0) return { dialogue, index };
  }
  return null;
}

function quizChoices(found, correct) {
  const pool = found
    ? found.dialogue.turns
    : [...dialoguesById.values()].flatMap(dialogue => dialogue.turns);
  const distractors = [];
  for (const turn of pool) {
    if (turn.ru !== correct && !distractors.includes(turn.ru)) distractors.push(turn.ru);
    if (distractors.length === 2) break;
  }
  const choices = distractors.slice(0, 2);
  choices.splice((found?.index ?? 0) % 3, 0, correct);
  return choices;
}

function answerTurn(item, chosen, correct) {
  const quiz = item.querySelector('.dialogue-quiz');
  if (quiz.dataset.answered) return;
  quiz.dataset.answered = 'true';
  const line = item.querySelector('.dialogue-en');
  const details = item.querySelector('.dialogue-details');
  const toggle = item.querySelector('.text-button');
  const feedback = quiz.querySelector('.dialogue-quiz-feedback');
  for (const option of quiz.querySelectorAll('.dialogue-quiz-options button')) {
    option.disabled = true;
    if (option.textContent === correct) option.classList.add('is-correct');
  }
  chosen.classList.add(chosen.textContent === correct ? 'is-correct' : 'is-wrong');
  feedback.hidden = false;
  feedback.textContent = chosen.textContent === correct ? 'Верно.' : 'Правильный смысл: ' + correct;
  line.hidden = false;
  details.hidden = false;
  if (toggle) {
    toggle.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    toggle.textContent = 'Скрыть перевод';
  }
}

function prepareTurn(item) {
  if (!item || preparedTurns.has(item)) return;
  const line = item.querySelector('.dialogue-en');
  const details = item.querySelector('.dialogue-details');
  const toggle = item.querySelector('.text-button');
  if (!line || !details) return;
  preparedTurns.add(item);
  const found = dialogueForTurn(line.textContent);
  const correct = details.querySelector('p').textContent;
  const quiz = document.createElement('div');
  quiz.className = 'dialogue-quiz';
  const title = document.createElement('p');
  title.className = 'dialogue-quiz-title';
  title.textContent = 'Что означает эта реплика?';
  title.tabIndex = -1;
  const group = document.createElement('div');
  group.className = 'dialogue-quiz-options';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Выберите смысл реплики');
  for (const choice of quizChoices(found, correct)) {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'button secondary';
    option.textContent = choice;
    option.addEventListener('click', () => answerTurn(item, option, correct));
    group.append(option);
  }
  const feedback = document.createElement('p');
  feedback.className = 'dialogue-quiz-feedback';
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  quiz.append(title, group, feedback);
  item.prepend(quiz);
  line.hidden = true;
  details.hidden = true;
  if (toggle) toggle.hidden = true;
}

function prepareTurns() {
  for (const item of el('dialogue-turns').children) prepareTurn(item);
}

if (window.MutationObserver) {
  new window.MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1 && node.tagName === 'LI') prepareTurn(node);
      }
    }
  }).observe(el('dialogue-turns'), { childList: true });
}

el('dialogue-next').addEventListener('click', () => {
  prepareTurns();
  el('dialogue-turns').lastElementChild?.querySelector('.dialogue-quiz-title')?.focus();
});

let dialogueRoute;

function routeDialogues() {
  const route = /^#dialogues(?:\/([a-z]+-\d{2}))?$/u.exec(window.location.hash);
  const screen = el('dialogue-screen');
  if (route) {
    const id = route[1] ?? '';
    if (!screen.hidden && dialogueRoute === id) return;
    dialogueRoute = id;
    home();
    el('home').hidden = true;
    dialogueScreen.show(route[1]);
    prepareTurns();
  } else if (!screen.hidden) {
    dialogueRoute = undefined;
    dialogueScreen.hide();
    home();
    el('open-dialogues').focus();
  }
}

window.addEventListener('hashchange', routeDialogues);
home();
updateAudio();
routeDialogues();
