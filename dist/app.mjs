import { dialogueById, dialogueCardIds, dialogues } from './course.mjs';
import { blocks, blockById, stages, stageById, cardsByStage, packCardsByStage, allCards, cardById, packs,
  packProgress, REVIEW_MILESTONE } from './packs.mjs';
import { Rating, DEFAULT_SETTINGS, DAY, MINUTE, dayKey, shiftDay, streakFrom,
  dueCards, difficultyScore, timeOf, intervalText, normalize, reviewChoices, scheduledYear,
  nextDialogueReview, isDialogueReviewRecommended } from './schedule.mjs';
import { budgets, phrases, phrasesForWord, pilotDue, listenMap, matchesPhrase } from './pilot.mjs';
import { createPilotUI } from './pilot-ui.mjs';
import { createSpeechPractice } from './speech-practice.mjs';
import { ipaGa } from './data/ipa-ga.mjs';

const KEY = 'little-by-little:v2';
const dialogueRates = [0.75, 1, 1.25];
const destinations = [
  ['today', 'Сегодня', 'home'],
  ['course', 'Курс', 'auto_stories'],
  ['review', 'Повторение', 'repeat'],
  ['progress', 'Прогресс', 'analytics'],
];
const pageNames = { ...Object.fromEntries(destinations.map(([id, label]) => [id, label])),
  method: 'Как это работает', settings: 'Настройки', dialogue: 'Диалог', session: 'Тренировка', pilot: 'Английский в ситуациях', coverage: 'Слова в диалогах',
  tagged: 'Выбранные', problems: 'Проблемные слова', decks: 'Колоды', speaking: 'Речевые техники' };
const cardTags = { lilac: 'Путаю', peach: 'Не идёт', lime: 'Хочу в речь' };
const problemFilters = { all: 'Все', repeated_again: 'Три ошибки за две недели', lilac: 'Путаю', peach: 'Не идёт' };
const CONSOLIDATION_LIMIT = 25;
const CONSOLIDATION_MINUTES = 6;
const DEFAULT_DECK_LIMIT = 15;
const MIN_DAILY_LIMIT = 12;
const MAX_DAILY_LIMIT = 30;
const DAILY_LIMITS = Array.from({ length: MAX_DAILY_LIMIT - MIN_DAILY_LIMIT + 1 },
  (_, index) => MIN_DAILY_LIMIT + index);

// One 12–30 scale for every entry point. A saved value from an older scale is
// moved to the nearest allowed integer instead of being dropped or crashing.
function dailyLimitValue(value) {
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed)) return DEFAULT_SETTINGS.dailyLimit;
  return Math.min(MAX_DAILY_LIMIT, Math.max(MIN_DAILY_LIMIT, parsed));
}
const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' });
const nextFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
const weekdayFormatter = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });
const number = value => value.toLocaleString('ru-RU');
const main = document.querySelector('#main');
const toast = document.querySelector('#toast');
const backgroundStop = document.querySelector('#dialogue-background-stop');
let storageUnavailable = false;
let state = getSaved() || { cards: {}, passed: {}, days: {}, dialogues: {}, tags: {}, decks: {}, settings: { ...DEFAULT_SETTINGS } };
let session;
let pendingImport = null;
let toastTimer;
let renderedMinute = -1;
let speech;

function getSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || !saved.cards || !saved.passed || !saved.days) return null;
    return { cards: saved.cards, passed: saved.passed, days: saved.days, pilot: saved.pilot, dialogues: saved.dialogues ?? {}, tags: saved.tags ?? {}, decks: saved.decks ?? {},
      settings: {
        dialogueRate: dialogueRates.includes(saved.settings?.dialogueRate) ? saved.settings.dialogueRate : 1,
        pilotMinutes: budgets.includes(saved.settings?.pilotMinutes) ? saved.settings.pilotMinutes : DEFAULT_SETTINGS.pilotMinutes,
        dailyLimit: dailyLimitValue(saved.settings?.dailyLimit ?? DEFAULT_SETTINGS.dailyLimit),
        explanationLanguage: saved.settings?.explanationLanguage === 'en' ? 'en' : DEFAULT_SETTINGS.explanationLanguage,
        accent: saved.settings?.accent === 'ga' ? 'ga' : 'rp',
      } };
  } catch {
    storageUnavailable = true;
    return null;
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    storageUnavailable = false;
  } catch {
    storageUnavailable = true;
    tell('Браузер не сохранил прогресс. Он доступен до закрытия страницы.');
  }
}

function readLatest() {
  if (!storageUnavailable) state = getSaved() || state;
}

function tell(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const icon = name => `<span class="icon" aria-hidden="true">${name}</span>`;
const pill = (label, tone) => `<span class="pill tone-${tone}">${label}</span>`;
const aud = (ref, label = 'Прослушать произношение') => `<button type="button" class="audio" data-audio="${ref}" aria-label="${label}" aria-pressed="false">${icon('volume_up')}</button>`;
const ipa = (text, label) => `<span class="phonetics" aria-label="${label}">[${esc(text)}]</span>`;
// GA is reference-only: the recordings stay British. The compact table lives in the shared course data.
const gaWords = new Map();
for (const [word, value] of Object.entries(ipaGa)) {
  if (typeof value !== 'string' || !value.trim()) continue;
  gaWords.set(word, value.trim());
}
const accent = () => state.settings.accent === 'ga' ? 'ga' : 'rp';
const ipaValue = value => String(value).trim().replace(/^\[/, '').replace(/\]$/, '').trim();
function wordIpa(word, card) {
  const rp = word?.details?.[0];
  const rpMarkup = rp ? ipa(rp, 'Транскрипция слова') : '';
  if (accent() === 'rp') return rpMarkup;
  const field = word?.ipaGa ?? card?.ipaGa;
  const spelling = String(word?.en ?? '');
  const ga = field === undefined ? gaWords.get(spelling) ?? gaWords.get(spelling.toLowerCase()) : field;
  if (ga) return ipa(ipaValue(ga), 'GA-транскрипция слова');
  return rpMarkup + '<span class="accent-note muted">GA-транскрипция недоступна</span>';
}
const button = (label, action, extra = '', kind = '') => `<button type="button" class="btn ${kind}" data-action="${action}" ${extra}>${label}</button>`;
const link = (label, href, kind = '') => `<a class="btn ${kind}" href="#${href}">${label}</a>`;
const back = (label, href) => `<a class="back" href="#${href}">${icon('chevron_left')} ${label}</a>`;
const heading = (title, subtitle = '') => `<header class="page-heading"><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</header>`;
const bar = (value, max, label) => `<div class="progress-bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"><span style="width:${100 * value / max}%"></span></div>`;

function countText(n, singular, few, many) {
  const lastTwo = n % 100;
  const last = n % 10;
  return number(n) + ' ' + (lastTwo >= 11 && lastTwo <= 14 ? many : last === 1 ? singular : last >= 2 && last <= 4 ? few : many);
}

const cardCount = n => countText(n, 'карточка', 'карточки', 'карточек');
const dayCount = n => countText(n, 'день', 'дня', 'дней');
const stageCount = stage => number(stage.size) + ' ' + stage.unit;
const listeningUses = listenMap(dialogues);
const commonCards = [...new Map(stages.flatMap(stage => cardsByStage[stage.id]).map(card => [card.id, card])).values()];
const scheduledCards = [...commonCards, ...phrases];
const pilot = createPilotUI({
  esc, icon, ipa, aud, button, link, back, heading, examplePanel, analysisPanel, exampleCaption, sceneImage, render,
  state: () => state,
  mutate: work => updateProgress(() => {
    readLatest();
    work(state);
    persist();
    render();
  }),
  dismiss: () => {
    if (!session?.phraseOffer) return;
    session.phraseOffer = null;
    pilot.reset();
    renderSessionStep();
  },
});
const speechPractice = createSpeechPractice({ main, render, back, heading, link, button, aud, ipa, esc });

function situationLink(now) {
  const due = pilotDue(state.cards, now).length;
  return `<section class="panel pilot-panel pilot-invite"><div><h2>Английский в ситуациях</h2><p class="muted">${pilot.plan(now)}</p></div>
    <div class="lesson-actions">${due ? link('Повторить фразы · ' + due, 'pilot/due') : ''}
    ${link('Выбрать ситуацию', 'pilot', 'light')}</div></section>`;
}

function route() {
  const [page, id, section] = (location.hash.slice(1) || 'today').split('/');
  return [Object.hasOwn(pageNames, page) ? page : 'today', id, section];
}

function updateNavigation(page, count, now) {
  const active = page === 'dialogue' || page === 'speaking' ? 'course' : page;
  const nav = destinations.map(([id, label, symbol]) => `<a class="nav-link${active === id ? ' active' : ''}" href="#${id}" ${active === id ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span>${id === 'review' && count ? `<span class="nav-count" title="Карточек к повторению">${count}</span>` : ''}</a>`).join('');
  document.querySelector('#nav').innerHTML = nav;
  document.querySelector('#mobile-nav').innerHTML = nav;
  document.querySelector('#page-label').textContent = pageNames[page];
  const streak = streakFrom(state.days, now);
  const streakEl = document.querySelector('#header-streak');
  streakEl.innerHTML = icon('local_fire_department') + streak;
  streakEl.setAttribute('aria-label', 'Серия занятий · ' + dayCount(streak));
  document.title = pageNames[page] + ' · Little by Little';
}

function stageProgress(stage) {
  const block = blockById.get(stage.blockId);
  const excluded = deckSettings(stage.id).excluded;
  const handled = id => state.passed[id] || excluded?.[id];
  const done = stage.kind === 'dialogues' ?
    block.dialogues.filter(dialogue => dialogueCardIds(dialogue.id).every(handled)).length :
    packCardsByStage[stage.id].filter(card => handled(card.id)).length;
  return { done, total: stage.size };
}

function currentStage() {
  for (const pack of packs) {
    if (!pack.ready) break;
    if (packProgress(pack, state, excludedCard).complete) continue;
    return pack.stages.find(stage => {
      const progress = stageProgress(stage);
      return progress.done < progress.total;
    }) ?? pack.stages.find(stage => stage.kind === 'dialogues');
  }
}

function packBlocking(packId, active) {
  const firstUnfinished = active ? packs[active.pack_id - 1] : packs.find(pack => !pack.ready);
  return firstUnfinished?.id < packId ? firstUnfinished : null;
}

function packBlockReason(pack) {
  const prefix = 'Ступень ' + pack.id + '. ';
  if (!pack.ready) return prefix + 'Материалы готовятся.';
  const { newLeft, dialoguesLeft, activeLeft } = packProgress(pack, state, excludedCard);
  if (newLeft) return prefix + 'Введите оставшиеся новые слова в разделе «Запомнить».';
  if (dialoguesLeft) return prefix + 'Завершите все семь шагов в оставшихся диалогах.';
  if (activeLeft) return prefix + 'Завершите раздел «Перевод в актив».';
  return prefix + 'Завершите все этапы.';
}

function statusOf(stage, active) {
  if (packBlocking(stage.pack_id, active)) return 'locked';
  if (stage === active) return 'active';
  const { done, total } = stageProgress(stage);
  return done === total ? 'done' : 'locked';
}

function deckSettings(id) {
  return state.decks[id] ?? {};
}

function excludedCard(card) {
  return deckSettings(card.stage).excluded?.[card.id] === true;
}

function deckDue(pool, now) {
  return dueCards(pool.filter(card => !excludedCard(card)), state.cards, now);
}

function deckLimit(deck) {
  return deck.is_paused ? 0 : deck.new_limit ?? DEFAULT_DECK_LIMIT;
}

function newAllowance(now, stageId) {
  const day = state.days[dayKey(now)];
  const common = state.settings.dailyLimit - (day?.introduced ?? 0);
  const deck = deckLimit(deckSettings(stageId)) - (day?.introducedByDeck?.[stageId] ?? 0);
  return Math.max(0, Math.min(common, deck));
}

function newCards(now, active, pool = commonCards) {
  if (!active) return [];
  return pool.filter(card => card.stage === active.id && card.pack_id === active.pack_id && !state.cards[card.id] && !excludedCard(card))
    .slice(0, newAllowance(now, active.id));
}

function stat(symbol, tone, amount, label) {
  return `<div class="stat"><span class="stat-icon tone-${tone}">${icon(symbol)}</span><span><strong>${amount}</strong><small>${label}</small></span></div>`;
}

function stageTile(stage, active) {
  const { done, total } = stageProgress(stage);
  const status = statusOf(stage, active);
  const label = status === 'done' ? 'Пройден' : status === 'active' ? 'Текущий этап' : 'Закрыт';
  return `<a class="lesson-tile stage-tile ${status}" href="#course/${stage.id}">
    <div class="tile-top"><span class="tile-icon tone-${stage.color}">${icon(stage.icon)}</span>${pill('Этап ' + stage.number, stage.color)}</div>
    <h3>${stage.title}</h3><p>${stage.description}</p>
    <div class="tile-bottom"><span>${stageCount(stage)}</span><span class="tile-status">${label}</span></div>
    ${status !== 'locked' ? bar(done, total, 'Пройдено на этапе') : ''}
  </a>`;
}

function blockTile(block, active) {
  const complete = block.stages.filter(stage => statusOf(stage, active) === 'done').length;
  const current = active?.blockId === block.id;
  const label = complete === block.stages.length ? 'Пройден' : current ? 'Текущий блок' : 'Закрыт';
  return `<a class="lesson-tile stage-tile ${current ? 'active' : complete ? 'done' : 'locked'}" href="#course/${block.id}">
    <div class="tile-top"><span class="tile-icon tone-${block.color}">${icon(block.icon)}</span>${pill('Блок ' + block.number, block.color)}</div>
    <h3>${block.title}</h3><p>${block.description}</p>
    <div class="tile-bottom"><span>${number(block.stages[0].size)} слов</span><span class="tile-status">${label}</span></div>
    ${current || complete ? bar(complete, block.stages.length, 'Пройдено этапов блока') : ''}
  </a>`;
}

function dashboard(now, due, active) {
  const upcoming = newCards(now, active);
  const canStudy = due.length || upcoming.length;
  const finishDialogues = active?.kind === 'dialogues' &&
    packProgress(packs[active.pack_id - 1], state, excludedCard).dialoguesLeft > 0;
  const heroTitle = due.length ? 'Время повторить' : upcoming.length ? active.title : finishDialogues ? 'Завершите диалоги' : 'На сегодня всё';
  const heroBody = due.length ? 'Сначала вспомните карточки, для которых подошёл срок повторения.' :
    upcoming.length ? active.description : finishDialogues ? 'Пройдите семь шагов в каждом диалоге текущей ступени.' : active ?
      'Загляните в расписание, чтобы увидеть ближайшие повторения.' : 'Все три блока пройдены. Возвращайтесь к карточкам по расписанию.';
  return `<header class="page-heading today-heading"><div><h1>План на сегодня</h1><p>Сначала повторение, затем новые карточки.</p></div><time class="date" datetime="${dayKey(now)}">${icon('calendar_today')}${dateFormatter.format(now)}</time></header>
    <section class="hero" aria-label="Тренировка на сегодня">
      <div class="hero-content"><div class="hero-tag">${icon('stacked_cards')} ${due.length ? 'Повторение' : upcoming.length ? blockById.get(active.blockId).title + ' · ' + stageCount(active) : 'План выполнен'}</div>
        <h2>${heroTitle}</h2><p>${heroBody}</p>
        ${canStudy ? button(icon('play_arrow') + ' Начать тренировку', 'start', 'data-mode="today"') :
          finishDialogues ? link('К диалогам', 'course/' + active.id) : link('Открыть расписание', 'review')}
      </div>
      <div class="hero-art" aria-hidden="true"><img src="assets/hero.webp" alt="" fetchpriority="high"><span class="art-star">✦</span></div>
    </section>
    <section class="stats" aria-label="Сводка на сегодня">
      ${stat('repeat', 'lime', due.length, 'К повторению')}
      ${stat('stacked_cards', 'lilac', upcoming.length, 'Новых карточек')}
      ${stat('local_fire_department', 'peach', dayCount(streakFrom(state.days, now)), 'Серия занятий')}
    </section>
    ${situationLink(now)}
    <section><div class="section-heading"><h2>Маршрут курса</h2><a class="text-link" href="#course">Весь курс</a></div>
      <div class="lesson-grid">${blocks.map(block => blockTile(block, active)).join('')}</div>
    </section>
    <div class="course-tip">${icon('info')}<span>Сначала вспомните ответ, затем проверьте себя.</span><a class="text-link" href="#method">О методе</a></div>`;
}

function packTile(pack, active) {
  const title = `Ступень ${pack.id} · ${number(pack.target)} слов`;
  if (!pack.ready) return `<article class="lesson-tile pack-tile" data-pack-id="${pack.id}" data-pack-state="soon">
    <h2>${title}</h2><p>Скоро</p></article>`;
  const blocker = packBlocking(pack.id, active);
  if (blocker) return `<article class="lesson-tile pack-tile" data-pack-id="${pack.id}" data-pack-state="locked">
    <h2>${title}</h2><p id="pack-reason-${pack.id}">${packBlockReason(blocker)}</p>
    <button type="button" class="btn light" disabled aria-describedby="pack-reason-${pack.id}">Ступень закрыта</button></article>`;
  const complete = packProgress(pack, state, excludedCard).complete;
  return `<article class="lesson-tile pack-tile" data-pack-id="${pack.id}" data-pack-state="${complete ? 'complete' : 'ready'}">
    <h2>${title}</h2><p>${number(pack.size)} новых слов</p>
    ${complete ? '<p>' + pill('Ступень пройдена', 'lime') + '</p>' : ''}
    <div class="lesson-actions">${pack.blocks.map(block => link(block.title, 'course/' + block.id, 'light')).join('')}</div>
  </article>`;
}

function coursePage(active) {
  return heading('Курс английского', 'Число на ступени показывает общий словарный запас.') +
    `<div class="lesson-grid">${packs.map(pack => packTile(pack, active)).join('')}</div>
    <div class="lesson-actions">${link('Речевые техники', 'speaking', 'light')}</div>`;
}

function packSignals(pack, block) {
  const { inReview, newLeft, dialoguesLeft, activeLeft } = packProgress(pack, state, excludedCard);
  const moduleOpen = inReview >= REVIEW_MILESTONE;
  return `<section class="panel pack-signals"><h2>Сигналы ступени</h2>
    <ul class="word-list">
      <li data-pack-signal="1"><span><strong>Сигнал 1 · Карточки в повторении</strong>
        <small id="module-2-count">${number(inReview)} / ${REVIEW_MILESTONE}</small></span>
        ${moduleOpen ? link('Открыть модуль 2', 'course/' + block.id + '/module2', 'light') :
          '<button type="button" class="btn light" disabled aria-describedby="module-2-count">Модуль 2</button>'}</li>
      <li data-pack-signal="2"><strong>Сигнал 2 · Новые слова</strong><span>${newLeft ? 'Осталось · ' + number(newLeft) : 'Все слова введены'}</span></li>
      ${pack.dialogues.length ? `<li data-pack-signal="3"><strong>Сигнал 3 · Диалоги</strong>
        <span>${dialoguesLeft ? 'Осталось · ' + number(dialoguesLeft) : 'Все диалоги пройдены'}</span></li>` : ''}
      <li><strong>Перевод в актив</strong><span>${activeLeft ? 'Осталось · ' + number(activeLeft) : 'Этап пройден'}</span></li>
    </ul></section>`;
}

function moduleTwoPage(pack, block) {
  const { inReview } = packProgress(pack, state, excludedCard);
  return back('К ступени', 'course/' + block.id) + heading('Модуль 2', 'Дополнительная практика') +
    `<section class="panel">${inReview >= REVIEW_MILESTONE ?
      `<div class="lesson-actions">${link('Выбранные', 'tagged', 'light')}${link('Проблемные слова и вечерний закреп', 'problems', 'light')}
        ${link('Общая колода', 'decks', 'light')}</div>` :
      `<p>Модуль откроется, когда в повторении будет ${REVIEW_MILESTONE} карточек из раздела «Запомнить».</p>
        <p class="muted">Сейчас · ${number(inReview)}.</p>`}</section>`;
}

function lockedPackPage(title, blocker) {
  return back('Карта ступеней', 'course') + heading(title) +
    `<section class="panel empty"><h2>Ступень пока закрыта</h2><p class="muted">${packBlockReason(blocker)}</p>
      ${blocker.blocks.length ? `<div class="lesson-actions">${link('К незавершённой ступени', 'course/' + blocker.blocks[0].id)}</div>` : ''}
    </section>`;
}

function blockPage(block, active, section) {
  const blocker = packBlocking(block.pack_id, active);
  if (blocker) return lockedPackPage(block.title, blocker);
  const pack = packs[block.pack_id - 1];
  if (section === 'module2') return moduleTwoPage(pack, block);
  return back('Карта ступеней', 'course') + heading(block.title, block.description) +
    `<div class="lesson-grid">${block.stages.map(stage => stageTile(stage, active)).join('')}</div>` +
    packSignals(pack, block);
}

function lockedPage(stage, active) {
  const blocker = packBlocking(stage.pack_id, active);
  if (blocker) return lockedPackPage(stage.title, blocker);
  const previous = stages[stage.position - 1];
  const { done, total } = stageProgress(active);
  const title = blockById.get(stage.blockId).title;
  return back(title, 'course/' + stage.blockId) + heading(stage.title, stage.description) +
    `<section class="panel empty"><span class="stat-icon empty-icon tone-${stage.color}">${icon(stage.icon)}</span>
    <h2>Этап пока закрыт</h2><p class="muted">Он откроется после этапа «${previous.title}» в блоке «${blockById.get(previous.blockId).title}».</p>
    <p class="muted">Сейчас открыт этап «${active.title}». Пройдено ${number(done)} из ${number(total)}.</p>
    <div class="lesson-actions">${link('К текущему этапу', 'course/' + active.id)}</div></section>`;
}

function countPage(section, max) {
  const page = Number(section);
  return Number.isInteger(page) && page >= 1 && page <= max ? page : 1;
}

const PAGE_SIZE = 25;

function stageControls(stage, now, active) {
  const pool = cardsByStage[stage.id];
  const due = deckDue(pool, now).length;
  const fresh = newCards(now, active, pool).length;
  const { done, total } = stageProgress(stage);
  return `<section class="panel stage-summary"><div>
    <div class="level-progress"><p><span>${stage.kind === 'dialogues' ? 'Понято диалогов' : 'Пройдено слов'}</span><strong>${number(done)} / ${number(total)}</strong></p>${bar(done, total, 'Прогресс этапа')}</div>
    <p class="muted stage-counts">К повторению · ${number(due)} <span>Новых сегодня · ${number(fresh)}</span></p>
    </div>${due || fresh ? button(icon('play_arrow') + ' Начать тренировку', 'start', `data-mode="stage" data-id="${stage.id}"`) : link('К расписанию', 'review', 'light')}</section>`;
}

function wordPage(stage, section, now, active) {
  const block = blockById.get(stage.blockId);
  const words = packCardsByStage[stage.id].map(card => card.word);
  const pages = Math.ceil(words.length / PAGE_SIZE);
  const page = countPage(section, pages);
  const offset = (page - 1) * PAGE_SIZE;
  const pool = words.slice(offset, offset + PAGE_SIZE);
  const base = 'course/' + stage.id + '/';
  const recognition = stage.kind === 'read';
  return back(block.title, 'course/' + block.id) + heading(stage.title, stage.description) + stageControls(stage, now, active) +
    (stage.id === 'read' ? situationLink(now) : '') +
    (!recognition ? `<div class="lesson-actions">${link('Речевые техники', 'speaking', 'light')}</div>` : '') + `<section class="panel dictionary">
      <div class="section-heading"><h2 class="level-title">Слова ${offset + 1}–${offset + pool.length} ${pill(pool[0].level, 'lime')}</h2>
      ${button('Свободная практика', 'start', `data-mode="practice-words" data-id="${stage.id}" data-section="${page}"`, 'light')}</div>
      <ol class="word-list indexed-words" start="${offset + 1}">${pool.map(word => `<li>
        <span class="word-rank" aria-hidden="true">${word.blockRank}</span>
        <span><strong lang="${recognition ? 'en-GB' : 'ru'}">${esc(recognition ? word.en : word.ru)}</strong>${recognition ? wordIpa(word) : ''}<small lang="${recognition ? 'ru' : 'en-GB'}">${esc(recognition ? word.ru : word.en)}</small>${recognition ? '' : wordIpa(word)}</span>
        ${aud('word:' + word.rank, 'Прослушать английское слово')}${state.passed[stage.id + '-' + word.rank] ? `<span class="word-check" title="Ответ вспомнили">${icon('check')}</span>` : '<span></span>'}
        <details class="word-details"><summary>Пример и разбор</summary>${examplePanel(word)}</details>
        </li>`).join('')}</ol>
      <nav class="pagination" aria-label="Страницы слов">
        ${page > 1 ? link('Назад', base + (page - 1), 'light') : '<span></span>'}
        <span>Страница ${page} из ${pages}</span>
        ${page < pages ? link('Дальше', base + (page + 1), 'light') : '<span></span>'}
      </nav>
    </section>`;
}

function dialogueReviewProgress(id) {
  if (Number.isInteger(state.dialogues[id]?.reviews_done)) return state.dialogues[id];
  const replies = dialogueCardIds(id);
  if (!replies.every(cardId => state.passed[cardId])) return null;
  // Older saves only record completion and the reply cards' last review times.
  const last = Math.max(...replies.map(cardId => timeOf(state.cards[cardId]?.last_review)).filter(Number.isFinite));
  return Number.isFinite(last) ? nextDialogueReview(0, new Date(last)) : null;
}

function saveDialogueProgress(id, changes) {
  state.dialogues[id] = { ...dialogueReviewProgress(id), ...state.dialogues[id], ...changes };
}

const dialogueSteps = [
  { title: 'Послушайте без текста', instruction: 'Постарайтесь уловить, о чём говорят.', audio: true },
  { title: 'Послушайте с текстом', instruction: 'Следите глазами за английскими репликами.', audio: true, text: true },
  { title: 'Прочитайте про себя', instruction: 'Прочитайте реплики. Если смысл ускользает, откройте перевод.', text: true, translation: true },
  { title: 'Послушайте ещё раз с текстом', instruction: 'Заметьте, какие слова дикторы произносят слитно.', audio: true, text: true },
  { title: 'Прочитайте вслух за диктором', instruction: 'Выберите реплику, послушайте её и прочитайте вслух следом за диктором.', audio: true, text: true, repeat: true },
  { title: 'Прочитайте вслух самостоятельно', instruction: 'Прочитайте обе роли в своём темпе.', text: true },
  { title: 'Послушайте и повторите без текста', instruction: 'Послушайте реплики по одной и повторите каждую вслух по памяти.', audio: true, repeat: true },
];
const dialogueLessons = {
  steps: { field: 'current_step', tasks: dialogueSteps },
  lite: { field: 'lite_step', tasks: [dialogueSteps[0], dialogueSteps[1], dialogueSteps[3], dialogueSteps[6]] },
};
const dialogueStepCount = dialogueSteps.length;
const dialogueCompleted = id => state.dialogues[id]?.full_algorithm_completed === true;
function dialogueStep(id, mode = 'steps') {
  const { field, tasks } = dialogueLessons[mode];
  const step = state.dialogues[id]?.[field];
  return Number.isInteger(step) && step > 0 && step <= tasks.length ? step : 1;
}
const dialogueRate = () => state.settings.dialogueRate ?? 1;
const dialogueStepProgress = (step, total = dialogueStepCount) => `<div class="level-progress">
  <p><strong>Шаг ${step} из ${total}</strong></p>${bar(step, total, 'Шаги диалога')}</div>`;

function dialogueCatalog(stage, section, now, active) {
  const block = blockById.get(stage.blockId);
  const tab = countPage(section, block.topics.length) - 1;
  return back(block.title, 'course/' + block.id) + heading(stage.title, stage.description) + stageControls(stage, now, active) +
    `<nav class="tabs" aria-label="Темы диалогов">${block.topics.map((topic, index) =>
      `<a class="tab${tab === index ? ' active' : ''}" href="#course/${stage.id}/${index + 1}" ${tab === index ? 'aria-current="page"' : ''}>${topic}</a>`).join('')}</nav>
    <div class="lesson-grid">${block.dialogues.filter(dialogue => dialogue.topic === block.topics[tab]).map(dialogue => {
      const progress = dialogueCardIds(dialogue.id).filter(id => state.passed[id]).length;
      const review = isDialogueReviewRecommended(dialogueReviewProgress(dialogue.id), now);
      return `<a class="lesson-tile dialogue-tile" href="#dialogue/${dialogue.id}"><div class="tile-top">
        <span class="tile-icon tone-lilac">${icon('volume_up')}</span>${review ? pill('Рекомендуем повторить', 'lilac') : ''}</div><h3>${dialogue.title}</h3>
        <div class="tile-bottom"><span>${progress} из 2 реплик</span>
          ${dialogueCompleted(dialogue.id) ? '<span>Диалог пройден</span>' : icon('chevron_right')}</div></a>`;
    }).join('')}</div>`;
}

const listen = (id, line, label, attributes = '') =>
  `<button type="button" class="btn listen-btn" data-audio="sequence:${id}:${line}" ${attributes} aria-pressed="false">
    ${icon('volume_up')} <span>${label}</span></button>`;

function transcript(dialogue, { translation = 'shown', audio = true } = {}) {
  return `<ol class="transcript" aria-label="Реплики диалога">${dialogue.turns.map((turn, index) => `<li>
    <span class="speaker tone-${index % 2 ? 'lilac' : 'lime'}">${index % 2 ? 'Б' : 'А'}</span>
    <span><strong lang="en-GB">${esc(turn.en)}</strong>${turn.keyword ? `<small class="dialogue-keyword" lang="en-GB">${esc(turn.keyword)}</small>` : ''}
    ${translation === 'none' ? '' : `<small${translation === 'hidden' ? ' data-dialogue-translation hidden' : ''}>${esc(turn.ru)}</small>`}</span>
    ${audio ? aud('dialogue:' + dialogue.id + ':' + index, 'Прослушать реплику ' + (index + 1)) : ''}
  </li>`).join('')}</ol>`;
}

function dialogueLesson(dialogue, mode) {
  const { id } = dialogue;
  const { tasks } = dialogueLessons[mode];
  const step = dialogueStep(id, mode);
  const task = tasks[step - 1];
  return `<section class="panel dialogue-lesson">
    ${dialogueStepProgress(step, tasks.length)}
    <h2>${task.title}</h2>
    <p class="muted">${task.instruction}</p>
    ${task.audio ? `<div class="lesson-actions">
      ${listen(id, dialogue.turns.length - 1, 'Слушать диалог', 'data-dialogue-lesson-audio')}
      <label class="dialogue-rate" for="dialogue-rate">Скорость
        <select id="dialogue-rate">${dialogueRates.map(rate => `<option value="${rate}"${rate === dialogueRate() ? ' selected' : ''}>${number(rate)}×</option>`).join('')}</select>
      </label>
    </div>` : ''}
    ${task.text ? transcript(dialogue, { translation: task.translation ? 'hidden' : 'none', audio: false }) : ''}
    ${task.repeat ? `<div class="lesson-actions" role="group" aria-label="Повторение по репликам">
      ${dialogue.turns.map((_, index) => `<button type="button" class="btn light" data-dialogue-lesson-audio
        data-audio="dialogue:${id}:${index}" aria-pressed="false">${icon('volume_up')} Реплика ${index + 1}</button>`).join('')}
    </div>` : ''}
    <div class="lesson-actions">
      ${task.translation ? button('Показать перевод', 'toggle-dialogue-translation', 'aria-expanded="false"', 'light') : ''}
      ${button(step === tasks.length ? 'Завершить диалог' : 'Дальше', 'next-dialogue-step',
        `data-id="${id}" data-mode="${mode}" data-step="${step}"`)}
    </div>
  </section>`;
}

function dialoguePage(id, section, now, active) {
  const dialogue = dialogueById.get(id);
  if (!dialogue) return coursePage(active);
  const stage = stageById.get(dialogue.stageId);
  if (statusOf(stage, active) === 'locked') return lockedPage(stage, active);
  const completed = dialogueCompleted(id);
  if (section === 'steps' || (section === 'lite' && completed)) {
    const subtitle = dialogue.topic + (section === 'lite' ? ' · Лайт' : '');
    return back('К диалогу', 'dialogue/' + id) + heading(dialogue.title, subtitle) + dialogueLesson(dialogue, section);
  }
  const block = blockById.get(dialogue.blockId);
  const pool = dialogueCardIds(id).map(id => cardById.get(id));
  const due = deckDue(pool, now).length;
  const fresh = newCards(now, active, pool).length;
  const progress = pool.filter(card => state.passed[card.id]).length;
  const review = isDialogueReviewRecommended(dialogueReviewProgress(id), now);
  const startLabel = dialogueStep(id) > 1 ? 'Продолжить по шагам' : completed ? 'Пройти семь шагов ещё раз' : 'Начать по шагам';
  const lessonButtons = `<div class="lesson-actions">
    ${button(startLabel, 'begin-dialogue-lesson', `data-id="${id}" data-mode="steps"`, completed ? 'light' : '')}
    ${button('Лайт', 'begin-dialogue-lesson',
      `data-id="${id}" data-mode="lite"${completed ? '' : ' disabled aria-describedby="dialogue-lite-hint"'}`, 'light')}
  </div>`;
  const practice = `<div class="level-progress"><p><span>Пройдено</span><strong>${progress} из 2</strong></p>${bar(progress, 2, 'Пройдено реплик')}</div>
    <div class="lesson-actions">
      ${due || fresh ? button(icon('play_arrow') + ' Начать тренировку', 'start', `data-mode="dialogue" data-id="${id}"`) : ''}
      ${button('Свободная практика', 'start', `data-mode="practice-dialogue" data-id="${id}"`, 'light')}
    </div>`;
  const last = dialogue.turns.length - 1;
  const player = `<div class="lesson-actions dialogue-playback">
    ${listen(id, last, 'Слушать весь диалог', completed ? 'data-dialogue-main-play' : '')}
    ${listen(id, last, 'Слушать по кругу в фоне', 'data-dialogue-background')}
    ${review ? listen(id, last, 'Повторить диалог по расписанию', 'data-dialogue-review') : ''}
  </div>
  <details class="dialogue-script"><summary>Текст и перевод</summary>${transcript(dialogue)}</details>
  <details class="dialogue-script"><summary>Примеры реплик и разбор</summary>${pool.map(replyExample).join('')}</details>`;
  const title = back('К диалогам', 'course/' + stage.id + '/' + (block.topics.indexOf(dialogue.topic) + 1)) + heading(dialogue.title, dialogue.topic);
  const reminder = review ? '<p>' + pill('Рекомендуем повторить', 'lilac') + '</p>' : '';
  if (completed) return title + `<section class="panel dialogue-lesson">
    <p>${pill('Диалог пройден', 'lime')}</p>
    ${reminder}
    ${player}
    ${lessonButtons}
    <details class="dialogue-script"><summary>Тренировка реплик</summary>${practice}</details>
  </section>`;
  return title + `<div class="lesson-layout"><section class="panel">
    <h2>Поймите две реплики на слух</h2><p class="muted">Пройдите шаги и проверьте себя в тренировке.</p>
    ${dialogueStepProgress(dialogueStep(id))}
    ${lessonButtons}
    <p id="dialogue-lite-hint" class="muted">Лайт откроется, когда вы пройдёте все семь шагов.</p>
    ${reminder}
    ${practice}
    </section><section class="panel"><h2>Послушайте</h2>
    ${player}
    </section></div>`;
}

function nextDue(now, pool = commonCards) {
  return pool.filter(card => !excludedCard(card)).map(card => state.cards[card.id]).filter(card => card && timeOf(card.due) > +now)
    .map(card => timeOf(card.due)).sort((a, b) => a - b)[0];
}

function yearPlan(now, future) {
  const months = scheduledYear(future.map(card => state.cards[card.id].due), now);
  const max = Math.max(...months.map(month => month.count));
  return `<section class="panel year-plan">
    <h2>Следующие 12 месяцев</h2>
    <p class="muted">${max ? 'Здесь видны уже назначенные повторения. После каждого ответа расписание обновляется.' :
      'На этот период пока нет назначенных повторений.'}</p>
    ${max ? `<ul class="year-grid">${months.map(({ from, until, count }) => `<li><strong>${number(count)}</strong>
      <div class="year-meter" aria-hidden="true"><span style="width:${100 * count / max}%"></span></div>
      <span>${shortDate.formatRange(from, shiftDay(until, -1))}</span></li>`).join('')}</ul>` : ''}
  </section>`;
}

function reviewPage(now, due) {
  const phrasesDue = pilotDue(state.cards, now);
  const future = scheduledCards.filter(c => !excludedCard(c) && state.cards[c.id] && timeOf(state.cards[c.id].due) > +now);
  const upcoming = new Map();
  for (const card of future) {
    const key = dayKey(new Date(state.cards[card.id].due));
    upcoming.set(key, (upcoming.get(key) || 0) + 1);
  }
  const closest = nextDue(now, scheduledCards);
  return heading('Повторение', 'Карточки возвращаются по вашему расписанию.') +
    `<section class="panel empty"><span class="stat-icon empty-icon tone-lime">${icon('repeat')}</span>
      <h2>${due.length ? 'К повторению · ' + cardCount(due.length) : phrasesDue.length ? 'Слова и реплики на сегодня повторены' : 'Сейчас повторять нечего'}</h2>
      <p class="muted">${due.length ? 'Сначала появятся самые давно ожидающие карточки.' :
        closest ? 'Ближайшее повторение — ' + nextFormatter.format(closest) + '.' : 'Карточки появятся здесь после первой тренировки.'}</p>
      <div class="lesson-actions">${due.length ? button(icon('play_arrow') + ' Начать повторение', 'start', 'data-mode="review"') : link('Открыть уроки', 'course', 'light')}
        ${link('Общая колода', 'decks', 'light')}${link('Выбранные', 'tagged', 'light')}${link('Проблемные слова', 'problems', 'light')}</div>
    </section>` + `<section class="panel pilot-panel pilot-invite"><div><h2>Фразы из ситуаций</h2>
    <p class="muted">${phrasesDue.length ? 'К повторению · ' + phrasesDue.length : 'Сейчас нет фраз к повторению.'}</p></div>
    ${phrasesDue.length ? link('Повторить фразы', 'pilot/due') : link('К ситуациям', 'pilot', 'light')}</section>` + (upcoming.size ? `<section class="panel empty" style="margin-top:14px;text-align:left"><h2>Ближайшие повторения</h2>
      <ul class="word-list">${[...upcoming].sort().slice(0, 7).map(([key, count]) => {
        const [year, month, day] = key.split('-').map(Number);
        return `<li><strong>${dateFormatter.format(new Date(year, month - 1, day))}</strong><span>${cardCount(count)}</span></li>`;
      }).join('')}</ul></section>` : '') + yearPlan(now, future);
}

function selectedCards() {
  return allCards.filter(card => !excludedCard(card) && Object.hasOwn(cardTags, state.tags[card.id]?.tag_color));
}

function cardTitle(card) {
  return esc(card.word?.en ?? card.dialogue.turns[card.turn].en);
}

function taggedPage() {
  const cards = selectedCards();
  return back('К повторению', 'review') + heading('Выбранные', 'Повторяйте карточки с метками в удобный момент.') +
    `<section class="panel">${cards.length ?
      `${button('Повторить выбранные', 'start', 'data-mode="practice-tagged"')}
      <ul class="word-list">${cards.map(card => {
        const { tag_color, consecutive_successful_reviews } = state.tags[card.id];
        return `<li><span><strong lang="en-GB">${cardTitle(card)}</strong><small>${stageById.get(card.stage).title}</small>
          ${consecutive_successful_reviews >= 3 ? '<small>Три успешных ответа подряд. Можно снять метку.</small>' : ''}</span>
          ${pill(cardTags[tag_color], tag_color)} ${button('Снять метку', 'remove-tag', `data-id="${card.id}"`, 'light')}</li>`;
      }).join('')}</ul>` :
      '<p class="muted">Поставьте метку на карточке после показа ответа, чтобы добавить её сюда.</p>'}</section>`;
}

function cardTagControl(card) {
  const color = state.tags[card.id]?.tag_color;
  return `<p class="card-tag"><label for="card-tag">Метка</label>
    <select id="card-tag" data-card-tag="${card.id}">
      <option value="">Без метки</option>
      ${Object.entries(cardTags).map(([value, name]) =>
        `<option value="${value}"${color === value ? ' selected' : ''}>${name}</option>`).join('')}
    </select></p>`;
}

function problemCategories(card) {
  const categories = [];
  if (state.cards[card.id]?.problem_category === 'repeated_again') categories.push('repeated_again');
  const color = state.tags[card.id]?.tag_color;
  if (color === 'lilac' || color === 'peach') categories.push(color);
  return categories;
}

function consolidationPlan(now) {
  const day = state.days[dayKey(now)];
  const seen = new Set(day?.consolidated);
  const repeated = new Set(day?.consolidation_bonus);
  const ranked = allCards.filter(card => card.word && state.cards[card.id] && !excludedCard(card))
    .map(card => ({ card, problem: problemCategories(card).length > 0, last: timeOf(state.cards[card.id].last_review) }))
    .sort((a, b) => Number(b.problem) - Number(a.problem) || b.last - a.last);
  const words = new Map();
  for (const item of ranked) {
    if (!words.has(item.card.word.rank)) words.set(item.card.word.rank, item);
  }
  const base = [...words.values()].filter(({ card }) => !seen.has(card.word.rank))
    .slice(0, Math.max(0, CONSOLIDATION_LIMIT - seen.size));
  const bonus = [...words.values()].filter(({ card, problem }) => problem && seen.has(card.word.rank) && !repeated.has(card.word.rank))
    .concat(base.filter(({ problem }) => problem));
  return [
    ...base.map(({ card }) => ({ card, kind: 'prompt' })),
    ...bonus.map(({ card }) => ({ card, kind: 'prompt', bonus: true })),
  ];
}

function problemsPage(filter, now) {
  if (!Object.hasOwn(problemFilters, filter)) filter = 'all';
  const groups = new Map();
  for (const card of allCards) {
    if (!card.word || excludedCard(card)) continue;
    const categories = problemCategories(card);
    if (!categories.length) continue;
    const group = groups.get(card.word.rank) ?? { card, categories: new Set() };
    for (const category of categories) group.categories.add(category);
    groups.set(card.word.rank, group);
  }
  const words = [...groups.values()].filter(({ categories }) => filter === 'all' || categories.has(filter));
  const queue = consolidationPlan(now);
  const done = state.days[dayKey(now)]?.consolidated?.length ?? 0;
  return back('К повторению', 'review') + heading('Проблемные слова') +
    `<section class="panel"><h2>Вечерний закреп</h2>
      <p class="muted">До ${CONSOLIDATION_LIMIT} знакомых слов за день, ${CONSOLIDATION_MINUTES} минут на проход. Трудные слова прозвучат ещё раз.</p>
      <p class="muted">Сегодня повторено слов · ${done} из ${CONSOLIDATION_LIMIT}.</p>
      <div class="lesson-actions">${queue.length ? button('Начать закреп', 'start', 'data-mode="practice-consolidate"') :
        '<p class="muted">На сегодня карточек для закрепа больше нет.</p>'}</div>
    </section>
    <nav class="tabs" aria-label="Категории проблемных слов">${Object.entries(problemFilters).map(([id, label]) =>
      `<a class="tab${id === filter ? ' active' : ''}" href="#problems/${id}"${id === filter ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <section class="panel">${words.length ? `<ul class="word-list">${words.map(({ card, categories }) =>
      `<li><strong lang="en-GB">${cardTitle(card)}</strong><span>${[...categories].map(id => problemFilters[id]).join(' · ')}</span></li>`).join('')}</ul>` :
      '<p class="muted">В этой категории пока нет слов.</p>'}</section>`;
}

function progressPage(now, due) {
  const week = Array.from({ length: 7 }, (_, i) => shiftDay(now, i - 6));
  const max = Math.max(1, ...week.map(d => state.days[dayKey(d)]?.answers || 0));
  const passed = allCards.filter(card => state.passed[card.id]).length;
  const answers = Object.values(state.days).reduce((total, day) => total + day.answers, 0);
  const heard = new Set(Object.values(state.days).flatMap(day => day.heard || []));
  const heardToday = state.days[dayKey(now)]?.heard?.length || 0;
  return heading('Прогресс', 'Здесь видны пройденные блоки и регулярность занятий.') +
    `<section class="stats" aria-label="Прогресс курса">
      ${stat('check', 'lime', number(passed), 'Карточек вспомнили')}
      ${stat('stacked_cards', 'lilac', number(answers), 'Ответов за всё время')}
      ${stat('repeat', 'peach', due.length, 'К повторению')}
    </section>
    <section class="panel heard-summary"><h2>Повторено на слух</h2>
      <p class="muted">Знакомые слова из диалогов предыдущего блока. Сегодня · ${number(heardToday)}. За всё время · ${number(heard.size)}.</p>
      ${link('Слова в диалогах', 'coverage', 'light')}
    </section>
    <div class="progress-grid"><section class="panel"><h2>Последние 7 дней</h2><p class="muted">Ответы в запланированных тренировках.</p>
      <div class="week" role="list">${week.map((d, i) => {
        const value = state.days[dayKey(d)]?.answers || 0;
        return `<div class="day${i === 6 ? ' today' : ''}" role="listitem" aria-label="${dateFormatter.format(d)} · ${countText(value, 'ответ', 'ответа', 'ответов')}">
          <b aria-hidden="true">${value}</b><div class="bar" aria-hidden="true"><span style="height:${value ? Math.max(8, 100 * value / max) : 0}%"></span></div><span aria-hidden="true">${weekdayFormatter.format(d)}</span></div>`;
      }).join('')}</div>
    </section>
    <section class="panel"><h2>Этапы курса</h2><p class="muted">Для диалога учитываются обе ответные реплики.</p>
      ${blocks.map(block => `<section class="progress-block"><h3>${block.title}</h3>${block.stages.map(stage => {
        const { done, total } = stageProgress(stage);
        return `<div class="level-progress"><p><span>${stage.title}</span><strong>${number(done)} / ${number(total)}</strong></p>
          ${bar(done, total, 'Пройдено на этапе «' + stage.title + '»')}</div>`;
      }).join('')}</section>`).join('')}
    </section></div>`;
}

function coveragePage(query = '') {
  const q = normalize(query);
  const covered = blocks.map(block => {
    const count = block.words.filter(word => listeningUses.get(word.en.toLowerCase())?.some(use => use.block === block.id)).length;
    return `<li><strong>${esc(block.title)}</strong> · ${count} из ${block.size}</li>`;
  });
  const results = (listeningUses.get(q) || []).filter(use => use.target.startsWith('pilot/') ||
    statusOf(stageById.get(dialogueById.get(use.target.split('/')[1]).stageId), currentStage()) !== 'locked');
  return back('Прогресс', 'progress') + heading('Слова в диалогах', 'Сколько разных слов каждого блока звучит в его диалогах и ситуациях.') +
    `<section class="panel pilot-panel"><ul class="pilot-result">${covered.join('')}</ul>
    <form id="coverage-search" class="response-form"><label for="coverage-field">Английское слово</label>
    <div><input id="coverage-field" name="word" lang="en-GB" value="${esc(query)}" autocomplete="off" required><button class="btn" type="submit">Искать</button></div></form>
    ${q ? results.length ? `<ul class="word-list">${results.map(use => `<li><a href="#${use.target}">${esc(use.title)}</a>
      <span>${use.part === 'practice' ? 'Первый диалог · ' : use.part === 'transfer' ? 'Новый диалог · ' : ''}реплика ${use.turn}</span></li>`).join('')}</ul>` :
      '<p class="muted">В доступных диалогах этого слова пока нет.</p>' : ''}</section>`;
}

function dailyLimitSelect() {
  return `<select id="dailyLimit" data-setting="dailyLimit" aria-describedby="daily-limit-hint">${DAILY_LIMITS.map(value =>
    `<option value="${value}" ${value === state.settings.dailyLimit ? 'selected' : ''}>${cardCount(value)}</option>`).join('')}</select>
    <p id="daily-limit-hint" class="muted">От ${MIN_DAILY_LIMIT} до ${MAX_DAILY_LIMIT} карточек в день, шаг 1.</p>`;
}

function decksPage(id, now, active, due) {
  const stage = stageById.get(id);
  if (!stage) {
    const fresh = newCards(now, active).length;
    return back('К повторению', 'review') + heading('Общая колода') +
      `<section class="panel">
        <p>Карточки по расписанию из начатых колод и новые карточки текущего этапа.</p>
        <p class="muted">К повторению · ${due.length}. Новых сегодня · ${fresh}.</p>
        <div class="settings-row"><label for="dailyLimit">Общий лимит новых в день</label>${dailyLimitSelect()}</div>
        <div class="lesson-actions">${due.length || fresh ? button('Начать общую тренировку', 'start', 'data-mode="common"') : ''}</div>
      </section>
      <section class="panel"><h2>Настройки колод</h2><ul class="word-list">${stages.map(item =>
        `<li><span><strong>${item.title}</strong><small>${blockById.get(item.blockId).title}</small></span>
          ${link('Настроить', 'decks/' + item.id, 'light')}</li>`).join('')}</ul></section>`;
  }
  const deck = deckSettings(id);
  const excluded = cardsByStage[id].filter(excludedCard);
  return back('К колодам', 'decks') + heading(stage.title, blockById.get(stage.blockId).title) +
    `<section class="panel"><h2>Новые карточки</h2>
      <p class="muted">Лимит этой колоды · <span data-effective-deck-limit>${deckLimit(deck)}</span> в день. Пауза оставляет повторения по расписанию.</p>
      <div class="settings-row"><label for="deck-limit">Лимит новых в день</label>
        <input id="deck-limit" type="number" min="0" max="32" step="1" value="${deck.new_limit ?? DEFAULT_DECK_LIMIT}" data-deck-limit="${id}">
        <label><input type="checkbox" data-deck-pause="${id}"${deck.is_paused ? ' checked' : ''}> Пауза новых карточек</label>
      </div>
    </section>
    <section class="panel"><h2>Исключённые карточки</h2>
      ${excluded.length ? `<ul class="word-list">${excluded.map(card =>
        `<li><strong lang="en-GB">${cardTitle(card)}</strong>
          ${button('Вернуть в колоду', 'restore-card', `data-id="${card.id}"`, 'light')}</li>`).join('')}</ul>` :
        '<p class="muted">Здесь появятся карточки, которые вы исключите во время тренировки.</p>'}
    </section>
    <section class="panel"><details class="dialogue-script"><summary>Сбросить прогресс колоды</summary>
      <form class="settings-row" id="reset-deck" data-id="${id}">
        <p>Будут удалены оценки, сроки и метки карточек этой колоды. Чтобы подтвердить, введите «СБРОС».</p>
        <label for="reset-word">Подтверждение сброса</label>
        <input type="text" name="confirmation" id="reset-word" required autocomplete="off">
        <button type="submit" class="btn">Сбросить прогресс</button>
      </form>
    </details></section>`;
}

function progressPayload() {
  return { app: 'little-by-little', schema: 2, exportedAt: new Date().toISOString(), state };
}

function readProgress(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Файл не читается как JSON.');
  }
  const data = parsed?.state ?? parsed;
  if (!data || typeof data !== 'object' || typeof data.cards !== 'object' || Array.isArray(data.cards)) {
    throw new Error('В файле нет прогресса карточек.');
  }
  if (!data.settings || typeof data.settings !== 'object') throw new Error('В файле нет настроек.');
  return data;
}

function describeProgress(data) {
  const cards = Object.keys(data.cards).length;
  const streak = streakFrom(data.days ?? {});
  return 'Карточек в прогрессе: ' + number(cards) + '. Серия: ' + streak + ' дн.';
}

function exportProgress() {
  if (typeof URL?.createObjectURL !== 'function') {
    tell('Браузер не даёт скачать файл. Скопируйте текст вручную.');
    return;
  }
  const blob = new Blob([JSON.stringify(progressPayload())], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'little-by-little-' + dayKey() + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  tell('Файл с прогрессом сохранён.');
}

function settingsPage() {
  return heading('Настройки', 'Изменения сохраняются в этом браузере.') +
    `<div class="settings-layout"><section class="panel">
      <div class="settings-row"><label for="dailyLimit">Новых карточек в день</label>
        <p>Лимит действует на текущем этапе. Для повторений дневного лимита нет.</p>
        ${dailyLimitSelect()} ${link('К настройкам колод', 'decks', 'light')}</div>
      <div class="settings-row"><label for="explanationLanguage">Язык пояснений</label>
        <select id="explanationLanguage" data-setting="explanationLanguage">
          <option value="ru" ${state.settings.explanationLanguage === 'ru' ? 'selected' : ''}>Русский</option>
          <option lang="en" value="en" ${state.settings.explanationLanguage === 'en' ? 'selected' : ''}>English</option>
        </select></div>
      <div class="settings-row"><label for="pilotMinutes">Время на ситуации</label>
        <p>Ориентир для занятий с диалогами и фразами.</p>
        <select id="pilotMinutes" data-setting="pilotMinutes">${budgets.map(minutes =>
          `<option value="${minutes}" ${minutes === state.settings.pilotMinutes ? 'selected' : ''}>${minutes} мин</option>`).join('')}</select></div>
      <div class="settings-row"><h2 class="setting-title">Произношение</h2>
        <label for="accent">Акцент транскрипции</label>
        <select id="accent" data-setting="accent">
          <option value="rp" ${accent() === 'rp' ? 'selected' : ''}>RP (британский)</option>
          <option value="ga" ${accent() === 'ga' ? 'selected' : ''}>GA (американский)</option>
        </select>
        <p>Встроенная озвучка слов, предложений и диалогов на британском английском. Выбор акцента меняет только транскрипцию.</p>
        ${accent() === 'ga' ? '<p class="muted" id="accent-note">Озвучка в этом курсе британская; GA-транскрипция — справочная.</p>' : ''}</div>
      <div class="settings-row"><h2 class="setting-title">Сохранение прогресса</h2>
        <p>Прогресс хранится в этом браузере. Скачайте копию перед чисткой кеша или переустановкой.</p>
        <div class="lesson-actions">${button('Скачать прогресс', 'export-progress', '', 'light')}</div>
        <label for="progress-text">Загрузить прогресс</label>
        <p class="muted">Вставьте содержимое файла. Текущий прогресс заменится после подтверждения.</p>
        <textarea id="progress-text" rows="3" spellcheck="false" placeholder="Содержимое файла прогресса"></textarea>
        <div class="lesson-actions">${button('Проверить файл', 'check-progress', '', 'light')}</div>
        ${pendingImport ? `<div class="import-preview" role="status">
          <p><strong>Файл проверен.</strong> ${describeProgress(pendingImport)}</p>
          <p class="muted">Замена удалит текущие сроки и историю ответов.</p>
          <div class="lesson-actions">${button('Заменить прогресс', 'confirm-progress')}
            ${button('Отменить', 'cancel-progress', '', 'light')}</div></div>` : ''}</div>
    </section></div>`;
}

function methodPage() {
  return heading('Как это работает') +
    `<div class="method-layout">
      <section class="panel"><h2>Три словарных блока</h2>
        <p>Сначала 1 000 слов частотной основы, затем 1 000 новых слов по материалам VOA Special English, потом ещё 620 частотных слов. В каждом блоке три этапа: запомнить значения, понять реплики на слух и перевести знакомые слова с русского на английский.</p>
        <p>Следующий этап открывается, когда вы хотя бы раз вспомнили ответ на каждую карточку текущего этапа. Карточки предыдущих этапов возвращаются в общую очередь по расписанию.</p>
      </section>
      <section class="panel"><h2>Вспомните, проверьте, оцените</h2>
        <p>Сначала попробуйте ответить по памяти. Затем откройте образец и оцените, как легко вспомнился ответ. Если вы ответили иначе, но смысл и грамматика верны, можете засчитать ответ.</p>
        <p>FSRS 6 рассчитывает интервалы по вашим ответам, от нескольких минут до нескольких лет. Цель модели — 90% прогнозируемой вероятности вспомнить карточку к следующему повторению. В расписании видны назначения на ближайшие 12 месяцев.</p>
        <p>Новая карточка проходит четыре касания. Первое — знакомство: оно не проверяет память и не меняет расписание. Дальше идут три контрольных возврата: через минуту, через десять минут и на следующий день. Ошибка на любом возврате отправляет карточку в обучение заново.</p>
        <p>Очередь тренировки не ограничена двадцатью карточками. В неё входят все карточки со сроком на сегодня и дневной лимит новых. Поэтому в день после пропуска тренировка длиннее обычной.</p>
        <p>Свободная практика не меняет расписание.</p>
      </section>
      <section class="panel"><h2>Озвучка и примеры</h2>
        <p>У каждой карточки есть пример с переводом, британская транскрипция и отдельный разбор порядка слов. В заданиях на слух примером служит ответная реплика. Пояснения можно читать на русском или английском. Уровень у карточки показывает глубину объяснения. На A0 оно короткое, на A1 добавляется полезное сочетание, а на A2 — дополнительный оттенок или способ употребления. Слова, предложения и диалоги озвучены британским синтетическим голосом Cori.</p>
        <ul class="sources"><li><a href="https://huggingface.co/rhasspy/piper-voices/blob/v1.0.0/en/en_GB/cori/high/MODEL_CARD" target="_blank" rel="noopener">Голос Cori для Piper</a></li></ul>
      </section>
      <section class="panel"><h2>Английский в ситуациях</h2>
        <p>Сначала послушайте диалог и ответьте по смыслу. Затем посмотрите текст и повторите реплику. Проверьте себя в новом диалоге и соберите похожую фразу. Фразы можно добавлять в расписание отдельно.</p>
        <p>Через 7 и 28 дней после ситуации открываются короткие проверки слова, понимания новой реплики и собственного ответа.</p>
        <ul class="sources"><li><a href="https://solloenglish.com/system.html" target="_blank" rel="noopener">Описание подхода SolloEnglish</a></li>
        <li><a href="https://doi.org/10.1111/j.1467-9922.2009.00559.x" target="_blank" rel="noopener">Vandergrift и Tafaghodtari, исследование аудирования</a></li>
        <li><a href="https://huggingface.co/rhasspy/piper-voices/blob/v1.0.0/en/en_GB/alan/medium/MODEL_CARD" target="_blank" rel="noopener">Голос Alan для Piper</a></li></ul>
      </section>
      <section class="panel"><h2>Откуда взялись слова</h2>
        <p>Порядок определён по числу употреблений в субтитрах SUBTLEX-US. Из списка убраны имена собственные и обрывки сокращений. Частые формы вроде go, went и going считаются отдельными позициями. Разговорные и грубые слова снабжены пометками.</p>
        <p>Словарные списки не пересекаются. В диалогах используются слова текущего блока и слова, которые уже звучали в диалогах предыдущего блока. Дослушанные знакомые слова отмечаются в прогрессе. Карточки с оценкой ответа рассчитываются отдельно.</p>
        <ul class="sources">
          <li><a href="https://doi.org/10.3758/BRM.41.4.977" target="_blank" rel="noopener">Brysbaert и New, 2009</a></li>
          <li><a href="data/SUBTLEX-US.txt">Данные и лицензия SUBTLEX-US</a></li>
          <li><a href="https://learningenglish.voanews.com/a/voa-word-book/6607229.html" target="_blank" rel="noopener">VOA Learning English Word Book</a></li>
          <li><a href="data/VOA-and-frequency.txt">Как собраны дополнительные списки</a></li>
        </ul>
      </section>
      <section class="panel"><h2>Исследования повторения</h2>
        <ul class="sources">
          <li>Метаанализ 48 экспериментов показал пользу распределённой практики в изучении второго языка. <a href="https://doi.org/10.1111/lang.12479" target="_blank" rel="noopener">Kim и Webb, 2022</a></li>
          <li>Изучающие английский лучше запоминали слова, когда пытались вспомнить их на нескольких занятиях и получали обратную связь. Авторы проверяли эти приёмы вместе. <a href="https://doi.org/10.1177/13621688211053525" target="_blank" rel="noopener">Karatas и соавторы, 2025</a></li>
          <li>В репликации эксперимента интервалы помогли осознанному запоминанию значений слов. В задании на неявное знание преимущества не выявили. <a href="https://doi.org/10.14746/ssllt.49487" target="_blank" rel="noopener">Исследование 2026 года</a></li>
          <li>Интервалы рассчитывает открытый планировщик с целевой вероятностью 90%. <a href="https://www.npmjs.com/package/ts-fsrs/v/5.4.2" target="_blank" rel="noopener">ts-fsrs</a></li>
        </ul>
      </section>
    </div>`;
}

function start({ mode, id, section }) {
  readLatest();
  const now = new Date();
  const active = currentStage();
  const practice = mode.startsWith('practice-');
  const consolidation = mode === 'practice-consolidate' ? consolidationPlan(now) : null;
  let pool = commonCards;
  if (mode === 'practice-tagged') pool = selectedCards();
  if (mode === 'stage' || mode === 'practice-words') {
    const stage = stageById.get(id);
    if (!stage || statusOf(stage, active) === 'locked') return;
    pool = cardsByStage[id];
    if (mode === 'practice-words') {
      pool = packCardsByStage[id];
      const offset = (countPage(section, Math.ceil(pool.length / PAGE_SIZE)) - 1) * PAGE_SIZE;
      pool = pool.slice(offset, offset + PAGE_SIZE);
    }
  }
  if (mode === 'dialogue' || mode === 'practice-dialogue') {
    const dialogue = dialogueById.get(id);
    if (!dialogue || statusOf(stageById.get(dialogue.stageId), active) === 'locked') return;
    pool = dialogueCardIds(id).map(cardId => cardById.get(cardId));
  }
  if (practice) pool = pool.filter(card => !excludedCard(card));

  // dueCards sorts by due time, which stable sorting retains for equal scores.
  const due = practice ? [] : deckDue(pool, now)
    .sort((a, b) => difficultyScore(b, state.cards) - difficultyScore(a, state.cards));
  const fresh = practice || mode === 'review' ? [] : newCards(now, active, pool);
  const total = consolidation?.length ?? (practice ? pool.length : due.length + fresh.length);
  if (!total) {
    tell('Пока нет карточек для этой тренировки.');
    render();
    return;
  }
  const items = consolidation ?? (practice ? pool : due).map(card => ({ card, kind: 'prompt' }));
  for (let i = 0; i < fresh.length; i += 4) {
    const group = fresh.slice(i, i + 4);
    items.push(...group.map(card => ({ card, kind: 'intro' })), ...group.map(card => ({ card, kind: 'prompt' })));
  }
  session = { items, total, index: 0, typed: '', origin: location.hash.slice(1) || 'today',
    requeued: {},
    mode, practice, initialStage: active?.id, started: 0, answered: 0, skipped: 0 };
  if (consolidation) session.consolidation = { day: dayKey(now), until: +now + CONSOLIDATION_MINUTES * MINUTE };
  prepareCurrent(now);
  location.hash = 'session';
}

function advance(now) {
  session.index += 1;
  session.typed = '';
  session.exercise = null;
  prepareCurrent(now);
}

function prepareCurrent(now) {
  while (session.index < session.items.length) {
    const { card, kind, notBefore } = session.items[session.index];
    const saved = state.cards[card.id];
    if (excludedCard(card) || (!session.practice && ((notBefore && notBefore > +now) ||
      (saved ? kind === 'intro' || timeOf(saved.due) > +now : !newAllowance(now, card.stage))))) {
      session.index += 1;
      if (kind === 'prompt' && !notBefore) session.skipped += 1;
      continue;
    }
    session.stage = kind;
    session.expectedReps = saved?.reps || 0;
    session.expectedDeckReset = deckSettings(card.stage).resets ?? 0;
    session.hint = null;
    session.hintAsked = false;
    return;
  }
  session.stage = 'done';
}

function sessionPage(now, active) {
  if (!session) return `<section class="panel empty"><h2>Тренировки пока нет</h2><p class="muted">Откройте свой план или выберите этап.</p><div class="lesson-actions">${link('План на сегодня', 'today')}</div></section>`;
  const { items, index, stage, origin, practice } = session;
  if (session.phraseOffer) return '<div class="session">' + pilot.inline(session.phraseOffer) + '</div>';
  if (stage === 'done') {
    const closest = nextDue(now);
    const due = deckDue(commonCards, now).length;
    const initialStage = stageById.get(session.initialStage);
    const nextStage = !practice && initialStage && active && active.position > initialStage.position ? active : null;
    return `<div class="session"><section class="panel empty">
      <span class="stat-icon empty-icon tone-lime">${icon('check')}</span><h2>${session.consolidation ? 'Закреп завершён' : nextStage ? 'Открылся следующий этап' : 'Тренировка завершена'}</h2>
      <p class="muted">Ответов — ${session.answered}.${session.started ? ' Новых карточек — ' + session.started + '.' : ''}${session.skipped ? ' Пропущено — ' + session.skipped + '.' : ''}</p>
      ${practice ? '<p class="muted">Расписание не изменилось.</p>' : nextStage ? '<p class="muted">' + blockById.get(nextStage.blockId).title + ' · ' + nextStage.title + '</p>' :
        due ? '<p class="muted">Ещё к повторению — ' + due + '.</p>' : closest ? '<p class="muted">Ближайшее повторение — ' + nextFormatter.format(closest) + '.</p>' : ''}
      <div class="lesson-actions">${nextStage ? link('К следующему этапу', 'course/' + nextStage.id) : due && !practice ? link('К повторению', 'review') : ''}
        ${link('Готово', esc(origin), nextStage || (due && !practice) ? 'light' : '')}</div>
    </section></div>`;
  }
  const { card } = items[index];
  const courseStage = stageById.get(card.stage);
  const completed = session.answered + session.skipped;
  return `<div class="session"><div class="session-header">
    <div class="session-meta"><a class="back" href="#${esc(origin)}">${icon('close')} Выйти</a><span>${stage === 'intro' ? 'Знакомство с карточками' : (completed + 1) + ' из ' + session.total}</span></div>
    ${bar(completed, session.total, 'Прогресс тренировки')}
  </div>
  <section class="panel session-card" aria-label="Текущая карточка">
    <header>${pill('Этап ' + courseStage.number, courseStage.color)}<span class="muted">${card.dialogue ? card.dialogue.title : courseStage.title}</span>
      ${card.word ? pill(card.word.level, 'lime') : ''}</header>
    ${stage === 'intro' ? introCard(card) : stage === 'answer' ? shownAnswer(card) : promptCard(card)}
    ${stage === 'answer' ? cardTagControl(card) : ''}
    ${stage === 'answer' && !session.consolidation ? `<button type="button" class="text-link exclude-card"
      data-action="exclude-card" data-id="${card.id}">Исключить из колоды</button>` : ''}
  </section>
  ${stage === 'answer' ? (practice ? practiceActions(session.mode) : ratings(card, now)) : ''}
  </div>`;
}

function practiceActions(mode) {
  const actions = mode === 'practice-tagged' || mode === 'practice-consolidate' ?
    button('Не вспомнил', 'next-practice', 'data-value="again"', 'light') + button('Вспомнил', 'next-practice', 'data-value="success"') :
    button('Дальше', 'next-practice');
  return `<div class="lesson-actions centered">${actions}</div>`;
}

function explanationCopy(ru, en, language) {
  return `<p class="example-copy" lang="ru" data-explanation-copy="ru" ${language === 'ru' ? '' : 'hidden'}>${esc(ru)}</p>
    <p class="example-copy" lang="en-GB" data-explanation-copy="en" ${language === 'en' ? '' : 'hidden'}>${esc(en)}</p>`;
}

function analysisPanel(order, word) {
  const language = state.settings.explanationLanguage;
  const example = word?.example;
  const extra = example?.extra;
  return `<section class="card-analysis">
    <div class="example-controls"><h3>Разбор примера</h3>
      <div class="language-toggle" role="group" aria-label="Язык разбора">
        <button type="button" data-explanation-language="ru" aria-pressed="${language === 'ru'}">Русский</button>
        <button type="button" lang="en" data-explanation-language="en" aria-pressed="${language === 'en'}">English</button>
      </div>
    </div>
    ${example ? `<div class="example-usage"><p class="example-label">Как употребляется</p>
      ${explanationCopy(example.usageRu, example.usageEn, language)}</div>` : ''}
    <div class="sentence-order">
      <p class="example-label">Почему слова в таком порядке</p>
      <ol>${order.map(([part, ru, en]) => `<li><strong lang="en-GB">${esc(part)}</strong>
        ${explanationCopy(ru, en, language)}</li>`).join('')}</ol>
    </div>
    ${extra ? `<div class="example-extra">
      <p class="example-label">${word.level === 'A1' ? 'Полезное сочетание' : 'Ещё один вариант употребления'}</p>
      <p class="example-phrase" lang="en-GB">${esc(extra.phrase)}</p>
      ${explanationCopy(extra.ru, extra.en, language)}
    </div>` : ''}
  </section>`;
}

function exampleCaption(pronunciation, translation) {
  return `<div class="example-pronunciation"><p class="example-label">Произношение предложения</p>
    ${ipa(pronunciation, 'Транскрипция предложения')}</div>
    <p class="example-label">Перевод</p>
    <p class="example-copy">${esc(translation)}</p>`;
}

function sceneImage(id) {
  return `<img class="scene-illustration" src="assets/animation/${id}.webp" alt="" width="608" height="384" loading="lazy" decoding="async">`;
}

function examplePanel(word) {
  const { sentence, translation } = word.example;
  const [, pronunciation, order] = word.details;
  const pattern = new RegExp('\\b(' + word.en + ')\\b', 'gi');
  const highlighted = sentence.split(pattern).map((part, index) =>
    index % 2 ? `<mark>${esc(part)}</mark>` : esc(part)).join('');
  return `<div class="card-study">
    <section class="card-example">
      <h3>Пример</h3>
      <figure class="word-example">
        <div class="example-art">
          ${sceneImage('w-' + word.rank)}
          <div class="example-bubble"><p lang="en-GB">${highlighted}</p>
            ${aud('example:' + word.rank, 'Прослушать предложение')}
          </div>
        </div>
        <figcaption class="example-caption">${exampleCaption(pronunciation, translation)}</figcaption>
      </figure>
    </section>
    ${analysisPanel(order, word)}
  </div>`;
}

function replyExample(card) {
  const line = card.dialogue.turns[card.turn];
  const [pronunciation, order] = card.details;
  return `<div class="card-study">
    <section class="card-example">
      <h3>Пример реплики</h3>
      <figure class="word-example">
        <div class="example-art">
          ${sceneImage('d-' + card.dialogue.id + '-' + card.turn)}
          <div class="example-bubble"><p lang="en-GB">${esc(line.en)}</p>
            ${aud('dialogue:' + card.dialogue.id + ':' + card.turn, 'Прослушать реплику')}
          </div>
        </div>
        <figcaption class="example-caption">${exampleCaption(pronunciation, line.ru)}</figcaption>
      </figure>
    </section>
    ${analysisPanel(order)}
  </div>`;
}

function model(card) {
  if (card.dialogue) {
    return replyExample(card) +
      `<details class="dialogue-script"><summary>Диалог целиком</summary>${transcript(card.dialogue)}</details>`;
  }
  const { en, ru, rank } = card.word;
  return `<div class="answer-item"><div class="answer-title"><h3 lang="en-GB">${esc(en)}</h3>
    ${wordIpa(card.word, card)}
    ${aud('word:' + rank, 'Прослушать английское слово')}</div>
    <p class="muted">${esc(ru)}</p></div>
    ${examplePanel(card.word)}`;
}

function introCard(card) {
  if (card.dialogue) {
    return `<p class="eyebrow">Знакомство с диалогом</p><h2 class="session-prompt">Послушайте диалог целиком</h2>
      ${listen(card.dialogue.id, card.dialogue.turns.length - 1, 'Слушать диалог')}
      <details class="dialogue-script"><summary>Пример реплики и разбор</summary>${replyExample(card)}</details>
      <details class="dialogue-script"><summary>Текст и перевод диалога</summary>${transcript(card.dialogue)}</details>
      <div class="lesson-actions centered">${button('Дальше', 'next-intro')}</div>`;
  }
  return `<p class="eyebrow intro-label">Новая карточка</p>${model(card)}
    <div class="lesson-actions centered">${button('Дальше', 'next-intro')}</div>`;
}

function promptCard(card) {
  const dialogue = card.dialogue;
  const label = dialogue ? 'На слух' : card.lang === 'ru' ? 'Что значит это слово?' : 'Как это по-английски?';
  const promptLang = dialogue || card.lang === 'en' ? 'ru' : 'en-GB';
  const cue = dialogue ? listen(dialogue.id, card.turn, 'Слушать фрагмент') :
    card.lang === 'ru' ? wordIpa(card.word, card) + aud('word:' + card.word.rank, 'Прослушать английское слово') : '';
  const asking = session?.hintAsked === true;
  return `<p class="eyebrow">${label}</p><div class="recall-cue"><h2 class="session-prompt" id="prompt" lang="${promptLang}">${esc(card.prompt)}</h2>
    ${dialogue ? '' : cue}</div>
    ${dialogue ? `<div class="listen-prompt">${cue}<p class="muted">Передайте по-русски смысл последней реплики.</p></div>` : ''}
    ${asking ? `<div class="hint-question"><p class="rating-label" id="hint-question" tabindex="-1">Вспомнили сами?</p>
      <div class="lesson-actions centered" role="group" aria-labelledby="hint-question">
        ${button('Да', 'hint-answer', 'data-value="yes"')}${button('Нет', 'hint-answer', 'data-value="no"', 'light')}</div></div>` :
      `<form class="response" id="response">
    <input type="text" name="answer" aria-label="Ответ ${card.lang === 'ru' ? 'на русском' : 'на английском'}" aria-describedby="prompt" placeholder="${dialogue ? 'Смысл реплики' : 'Ваш ответ'}" lang="${card.lang === 'en' ? 'en-GB' : 'ru'}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="250">
    <button type="submit" class="btn">Проверить</button></form>
    ${card.lang === 'en' ? activeExercise(card.word) : ''}`}
    <button type="button" class="text-link reveal-action" data-action="reveal">${dialogue ? 'Показать текст и перевод' : 'Показать ответ'}</button>`;
}

function activeExercise(word) {
  return `<details class="dialogue-script active-exercise" id="active-exercise">
    <summary>Упражнение</summary>
    <p id="active-exercise-tip">Если вспомнили слово, переведите предложение вслух или придумайте с этим словом свою фразу.</p>
    <p><strong>${esc(word.example.translation)}</strong></p>
    <label for="active-phrase">Ваша фраза (по желанию)</label>
    <textarea id="active-phrase" lang="en-GB" rows="2" maxlength="350" aria-describedby="active-exercise-tip" spellcheck="false"></textarea>
  </details>`;
}

function activeExerciseReview(word) {
  const phrase = session.exercise?.phrase;
  return `<section class="active-exercise">
    <button type="button" class="btn light" data-active-exercise-closed disabled aria-describedby="active-exercise-closed">Упражнение</button>
    <p class="muted" id="active-exercise-closed">Упражнение открывается до показа ответа.</p>
    ${session.exercise ? `<p>${phrase ? 'Ваша фраза · <span lang="en-GB">' + esc(phrase) + '</span>' : 'Вспомните свою фразу.'}</p>
      <p class="muted">${phrase && matchesPhrase(phrase, { answer: word.example.sentence }) ? 'Фраза совпала с примером.' :
        'Сверьтесь с примером ниже. Подходит ли слово по смыслу? Понятно ли, что вы хотели сказать?'}
        Оцените только то, как вспомнили слово.</p>` : ''}
  </section>`;
}

function shownAnswer(card) {
  const typed = normalize(session.typed);
  const accepted = new Set(card.answers.map(normalize));
  const correct = typed && (accepted.has(typed) || (card.lang === 'ru' &&
    session.typed.split(/[,;/]+/).map(normalize).filter(Boolean).every(value => accepted.has(value))));
  return `<p class="eyebrow">Ответ</p><h2 class="session-prompt" tabindex="-1" lang="${card.dialogue || card.lang === 'en' ? 'ru' : 'en-GB'}">${esc(card.prompt)}</h2>
    ${card.lang === 'en' ? activeExerciseReview(card.word) : ''}
    ${model(card)}
    ${typed ? `<p class="feedback${correct ? ' correct' : ''}" role="status">${correct ? 'Совпало!' : 'Ваш вариант · ' + esc(session.typed) + '. Сверьте смысл с образцом.'}</p>` : ''}`;
}

function ratings(c, now) {
  const choices = reviewChoices(state.cards[c.id], now);
  const labels = (c.dialogue ?
    [[Rating.Again, 'Не понял'], [Rating.Hard, 'С трудом'], [Rating.Good, 'Понял'], [Rating.Easy, 'Легко']] :
    [[Rating.Again, 'Не вспомнил'], [Rating.Hard, 'Трудно'], [Rating.Good, 'Вспомнил'], [Rating.Easy, 'Легко']])
    .filter(([rating]) => hintRatings().includes(rating));
  return `<p class="rating-label" id="ratings">${c.dialogue ? 'Как вы поняли реплику на слух?' : 'Как вы вспомнили ответ?'}</p><div class="ratings" role="group" aria-labelledby="ratings">
    ${labels.map(([rating, label]) => `<button type="button" data-action="grade" data-value="${rating}" ${rating === Rating.Again ? 'title="Ответ не вспомнился или был неверным"' : rating === Rating.Hard ? 'title="Вспомнил верно, но с усилием"' : ''}>${label}<small>${intervalText(now, choices[rating].card.due)}</small></button>`).join('')}
  </div>`;
}

// A hint opened with "Да" does not count as a failed recall; "Нет" leaves only Again.
function hintRatings() {
  if (session?.hint === 'yes') return [Rating.Again, Rating.Good];
  if (session?.hint === 'no') return [Rating.Again];
  return [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];
}

function captureAttempt(value) {
  if (session?.stage !== 'prompt') return false;
  session.typed = String(value ?? '').trim();
  const exercise = main.querySelector('#active-exercise');
  const phrase = exercise?.querySelector('textarea')?.value.trim() ?? '';
  session.exercise = exercise && (exercise.open || phrase) ? { phrase } : null;
  return true;
}

function reveal() {
  if (session?.stage !== 'prompt') return;
  if (endConsolidation(new Date())) return;
  session.hintAsked = false;
  session.stage = 'answer';
  render();
  main.querySelector('.session-prompt')?.focus({ preventScroll: true });
}

function askHint() {
  if (session?.stage !== 'prompt') return;
  if (endConsolidation(new Date())) return;
  const input = main.querySelector('#response input');
  if (input) {
    if (!captureAttempt(input.value)) return;
  } else if (!session.hintAsked) return;
  session.hintAsked = true;
  render();
  main.querySelector('#hint-question')?.focus({ preventScroll: true });
}

function answerHint(value) {
  if (session?.stage !== 'prompt' || !session.hintAsked) return;
  session.hint = value === 'yes' ? 'yes' : 'no';
  reveal();
}

function endConsolidation(now) {
  const limit = session?.consolidation;
  if (!limit || session.stage === 'done' || (+now < limit.until && dayKey(now) === limit.day)) return false;
  session.stage = 'done';
  renderSessionStep();
  return true;
}

function recordConsolidation({ card, bonus }, now) {
  const date = dayKey(now);
  const day = state.days[date] ?? { introduced: 0, answers: 0 };
  const list = bonus ? 'consolidation_bonus' : 'consolidated';
  day[list] ??= [];
  if (!day[list].includes(card.word.rank) && (bonus || day[list].length < CONSOLIDATION_LIMIT)) day[list].push(card.word.rank);
  state.days[date] = day;
}

function requeueIfSoon(card, next, now) {
  const wait = timeOf(next.due) - +now;
  const done = session.requeued[card.id] || 0;
  if (!(wait > 0 && wait <= 15 * MINUTE) || done >= 2) return;
  session.requeued[card.id] = done + 1;
  session.items.push({ card, kind: 'prompt', notBefore: timeOf(next.due) });
  session.total += 1;
}

function markTagAnswer(id, success) {
  const tag = state.tags[id];
  if (!tag) return;
  const streak = success ? Math.min((tag.consecutive_successful_reviews ?? 0) + 1, 3) : 0;
  if (streak === 3 && tag.consecutive_successful_reviews !== 3) {
    tell('Три успешных ответа подряд. Можно снять метку в разделе «Выбранные».');
  }
  tag.consecutive_successful_reviews = streak;
}

function setCardTag(id, color, fromList = false) {
  if (!cardById.has(id) || (color && !Object.hasOwn(cardTags, color))) return;
  updateProgress(() => {
    readLatest();
    if (color && state.tags[id]?.tag_color !== color) state.tags[id] = { tag_color: color, consecutive_successful_reviews: 0 };
    else if (!color) delete state.tags[id];
    persist();
    if (fromList && route()[0] === 'tagged') {
      render();
      main.focus({ preventScroll: true });
    }
  });
}

function grade(rating) {
  if (session?.stage !== 'answer' || session.practice || ![1, 2, 3, 4].includes(rating)) return;
  readLatest();
  const { card } = session.items[session.index];
  const now = new Date();
  const saved = state.cards[card.id];
  if (excludedCard(card) || (deckSettings(card.stage).resets ?? 0) !== session.expectedDeckReset ||
    (saved?.reps || 0) !== session.expectedReps || (!saved && (!newAllowance(now, card.stage) || currentStage()?.id !== card.stage))) {
    session.skipped += 1;
    tell('Расписание обновилось в другом окне. Карточка пропущена.');
  } else {
    const next = reviewChoices(saved, now)[rating].card;
    const dialogueId = card.dialogue?.id;
    const earlierDialogueReview = dialogueId && dialogueReviewProgress(dialogueId);
    const previousFailures = Array.isArray(saved?.again_reviews) ? saved.again_reviews : [];
    if (previousFailures.length || rating === Rating.Again) {
      // The course marks a card after three failures within fourteen days.
      const failures = previousFailures.filter(at => at >= +now - 14 * DAY && at <= +now);
      if (rating === Rating.Again) failures.push(+now);
      next.again_reviews = failures.slice(-3);
      if (failures.length >= 3) next.problem_category = 'repeated_again';
    }
    if (saved?.problem_category) next.problem_category = saved.problem_category;
    state.cards[card.id] = next;
    markTagAnswer(card.id, rating !== Rating.Again);
    requeueIfSoon(card, next, now);
    if (rating !== Rating.Again) {
      state.passed[card.id] = true;
      if (dialogueId && dialogueCardIds(dialogueId).every(cardId => state.passed[cardId]) &&
        !Number.isInteger(state.dialogues[dialogueId]?.reviews_done)) {
        saveDialogueProgress(dialogueId, earlierDialogueReview ?? nextDialogueReview(0, now));
      }
    }
    const date = dayKey(now);
    const day = state.days[date] || { introduced: 0, answers: 0 };
    day.answers += 1;
    if (!saved) {
      day.introduced += 1;
      day.introducedByDeck ??= {};
      day.introducedByDeck[card.stage] = (day.introducedByDeck[card.stage] ?? 0) + 1;
      session.started += 1;
    }
    state.days[date] = day;
    session.answered += 1;
    if (rating !== Rating.Again && card.stage === 'write' &&
      (!session.typed || matchesPhrase(session.typed, { answer: card.word.en }))) {
      session.phraseOffer = phrasesForWord.get(card.word.rank)?.find(phrase => !state.cards[phrase.id]) || null;
    }
    persist();
  }
  advance(now);
  renderSessionStep();
}

function renderSessionStep() {
  const moveFocus = session.stage === 'prompt';
  render();
  if (moveFocus && matchMedia('(pointer: fine)').matches) main.querySelector('input')?.focus();
  else main.focus({ preventScroll: true });
}

function stopSpeech() {
  if (!speech) return;
  const { player, button, background } = speech;
  speech = null;
  player.pause();
  button.setAttribute('aria-pressed', 'false');
  if (background) syncBackgroundPlayback();
}

function syncBackgroundPlayback() {
  backgroundStop.hidden = !speech?.background;
  for (const button of main.querySelectorAll('[data-dialogue-background]')) {
    button.setAttribute('aria-pressed', String(Boolean(speech?.background && speech.ref === button.dataset.audio)));
  }
}

function recordHeard(turns) {
  const ranks = turns.flatMap(turn => turn.repeated);
  if (!ranks.length) return;
  updateProgress(() => {
    readLatest();
    const date = dayKey();
    const day = state.days[date] || { introduced: 0, answers: 0 };
    const heard = new Set(day.heard || []);
    const before = heard.size;
    for (const rank of ranks) heard.add(rank);
    if (heard.size === before) return;
    day.heard = [...heard];
    state.days[date] = day;
    persist();
  });
}

function completeDialogueReview(id, expectedDate) {
  updateProgress(() => {
    readLatest();
    const progress = dialogueReviewProgress(id);
    const now = new Date();
    if (progress?.next_review_date !== expectedDate || dayKey(now) < expectedDate) return;
    saveDialogueProgress(id, nextDialogueReview(progress.reviews_done + 1, now));
    persist();
    render();
  });
}

function playSpeech(button) {
  const ref = button.dataset.audio;
  const background = button.hasAttribute('data-dialogue-background');
  if (speech?.button === button || (background && speech?.background && speech.ref === ref)) {
    if (ref.startsWith('pilot:') && /-check-(7|28)$/.test(ref)) return;
    stopSpeech();
    return;
  }
  stopSpeech();
  const [kind, id, index] = ref.split(':');
  const rate = background || button.hasAttribute('data-dialogue-lesson-audio') ? dialogueRate : () => pilot.rate(ref);
  const reviewDate = button.hasAttribute('data-dialogue-review') ? dialogueReviewProgress(id)?.next_review_date : null;
  const root = 'assets/audio-gb/';
  const sequence = kind === 'sequence' ? 'dialogue' : kind === 'pilot-sequence' ? 'pilot' : '';
  const clips = sequence ?
    Array.from({ length: Number(index) + 1 }, (_, line) => root + sequence + '/' + id + '-' + line + '.mp3') :
    [root + kind + '/' + id + (kind === 'dialogue' ? '-' + index : '') + '.mp3'];
  let next = 1;
  const player = new Audio(clips[0]);
  player.playbackRate = rate();
  speech = { player, button, background, ref };
  button.setAttribute('aria-pressed', 'true');
  if (background) syncBackgroundPlayback();
  const finish = error => {
    if (speech?.player !== player) return;
    stopSpeech();
    if (error) tell('Озвучка не загрузилась. Попробуйте ещё раз.');
  };
  player.addEventListener('ended', () => {
    if (speech?.player !== player) return;
    if (next === clips.length) {
      if (!background) finish(false);
      pilot.reached(ref);
      if (kind === 'sequence' || kind === 'dialogue') {
        const turns = dialogueById.get(id).turns;
        recordHeard(kind === 'sequence' ? turns.slice(0, Number(index) + 1) : [turns[Number(index)]]);
        if (reviewDate && kind === 'sequence' && Number(index) + 1 === turns.length) completeDialogueReview(id, reviewDate);
      }
      if (!background) return;
      next = 0;
    }
    player.src = clips[next++];
    player.playbackRate = rate();
    player.play().catch(() => finish(true));
  });
  player.addEventListener('error', () => finish(true), { once: true });
  player.play().catch(() => finish(true));
}

function render() {
  if (!speech?.background) stopSpeech();
  const [page, id, section] = route();
  const now = new Date();
  renderedMinute = Math.floor(+now / 60000);
  const due = deckDue(commonCards, now);
  const active = currentStage();
  updateNavigation(page, due.length + pilotDue(state.cards, now).length, now);
  switch (page) {
    case 'course': {
      const stage = stageById.get(id);
      if (!stage) {
        const block = blockById.get(id);
        main.innerHTML = block ? blockPage(block, active, section) : coursePage(active);
      }
      else if (statusOf(stage, active) === 'locked') main.innerHTML = lockedPage(stage, active);
      else if (stage.kind === 'dialogues') main.innerHTML = dialogueCatalog(stage, section, now, active);
      else main.innerHTML = wordPage(stage, section, now, active);
      break;
    }
    case 'dialogue': main.innerHTML = dialoguePage(id, section, now, active); break;
    case 'review': main.innerHTML = reviewPage(now, due); break;
    case 'tagged': main.innerHTML = taggedPage(); break;
    case 'problems': main.innerHTML = problemsPage(id, now); break;
    case 'decks': main.innerHTML = decksPage(id, now, active, due); break;
    case 'progress': main.innerHTML = progressPage(now, due); break;
    case 'settings': main.innerHTML = settingsPage(); break;
    case 'method': main.innerHTML = methodPage(); break;
    case 'pilot': main.innerHTML = pilot.page(id, section, now); break;
    case 'speaking': main.innerHTML = speechPractice.page(id); break;
    case 'coverage': {
      let query = '';
      try { query = decodeURIComponent(id || ''); } catch {}
      main.innerHTML = coveragePage(query);
      break;
    }
    case 'session': main.innerHTML = sessionPage(now, active); break;
    default: main.innerHTML = dashboard(now, due, active);
  }
  syncBackgroundPlayback();
}

function updateProgress(callback) {
  if (window.navigator.locks) {
    window.navigator.locks.request(KEY, callback).catch(() => tell('Не удалось сохранить изменение. Попробуйте ещё раз.'));
  } else {
    callback();
  }
}

function updateDeck(id, change, after = () => {}) {
  if (!stageById.has(id)) return;
  updateProgress(() => {
    readLatest();
    const deck = state.decks[id] ??= {};
    change(deck);
    persist();
    const [page, deckId] = route();
    if (page === 'decks' && deckId === id) after(deck);
  });
}

function refreshDeckScreen() {
  render();
  main.focus({ preventScroll: true });
}

function showDeckLimit(deck) {
  const limit = main.querySelector('[data-effective-deck-limit]');
  if (limit) limit.textContent = deckLimit(deck);
}

function excludeCurrentCard(id) {
  const current = session;
  const index = current?.index;
  const card = current?.items[index]?.card;
  if (current?.stage !== 'answer' || card?.id !== id) return;
  updateProgress(() => {
    if (current !== session || session.index !== index || session.stage !== 'answer') return;
    readLatest();
    const deck = state.decks[card.stage] ??= {};
    deck.excluded ??= {};
    deck.excluded[id] = true;
    persist();
    session.skipped += 1;
    advance(new Date());
    renderSessionStep();
  });
}

function restoreCard(id) {
  const card = cardById.get(id);
  if (!card || !excludedCard(card)) return;
  updateDeck(card.stage, deck => {
    if (deck.excluded) delete deck.excluded[id];
  }, refreshDeckScreen);
}

function resetDeck(id) {
  const stage = stageById.get(id);
  if (!stage) return;
  updateDeck(id, deck => {
    deck.resets = (deck.resets ?? 0) + 1;
    for (const card of cardsByStage[id]) {
      delete state.cards[card.id];
      delete state.passed[card.id];
      delete state.tags[card.id];
    }
    if (stage.kind === 'dialogues') {
      for (const dialogue of blockById.get(stage.blockId).dialogues) delete state.dialogues[dialogue.id];
    }
    for (const day of Object.values(state.days)) {
      const introduced = day.introducedByDeck?.[id];
      if (!introduced) continue;
      day.introduced = Math.max(0, day.introduced - introduced);
      delete day.introducedByDeck[id];
    }
  }, () => {
    tell('Прогресс колоды сброшен.');
    refreshDeckScreen();
  });
}

function setExplanationLanguage(language) {
  if (language !== 'ru' && language !== 'en') return;
  updateProgress(() => {
    readLatest();
    state.settings.explanationLanguage = language;
    persist();
    for (const button of main.querySelectorAll('[data-explanation-language]')) {
      button.setAttribute('aria-pressed', String(button.dataset.explanationLanguage === language));
    }
    for (const copy of main.querySelectorAll('[data-explanation-copy]')) {
      copy.hidden = copy.dataset.explanationCopy !== language;
    }
  });
}

function setAccent(value) {
  const next = value === 'ga' ? 'ga' : 'rp';
  updateProgress(() => {
    readLatest();
    state.settings.accent = next;
    persist();
    render();
    main.querySelector('#accent')?.focus({ preventScroll: true });
    tell(next === 'ga' ? 'GA-транскрипция включена.' : 'RP-транскрипция включена.');
  });
}

function updateDialogueLesson(id, mode, expectedStep) {
  if (!Object.hasOwn(dialogueLessons, mode)) return;
  updateProgress(() => {
    const [page, currentId, section] = route();
    if (page !== 'dialogue' || id !== currentId) return;
    readLatest();
    if (mode === 'lite' && !dialogueCompleted(id)) return;
    const { field, tasks } = dialogueLessons[mode];
    const step = dialogueStep(id, mode);
    if (expectedStep === undefined) {
      saveDialogueProgress(id, { [field]: step });
      persist();
      location.hash = 'dialogue/' + id + '/' + mode;
      return;
    }
    if (section !== mode || step !== expectedStep) return;
    if (step === tasks.length) {
      saveDialogueProgress(id, { [field]: 1, full_algorithm_completed: true });
      persist();
      location.hash = 'dialogue/' + id;
      return;
    }
    saveDialogueProgress(id, { [field]: step + 1 });
    persist();
    render();
    main.focus({ preventScroll: true });
  });
}

backgroundStop.addEventListener('click', () => {
  if (!speech?.background) return;
  stopSpeech();
  main.focus({ preventScroll: true });
});

main.addEventListener('click', event => {
  const action = event.target.closest('button');
  if (!action) return;
  if (action.dataset.audio) {
    playSpeech(action);
    return;
  }
  if (action.dataset.explanationLanguage) {
    setExplanationLanguage(action.dataset.explanationLanguage);
    return;
  }
  if (action.dataset.action?.startsWith('pilot-')) {
    pilot.handle(action.dataset.action.slice(6), action.dataset.value);
    return;
  }
  if (action.dataset.action?.startsWith('speaking-')) {
    speechPractice.handle(action.dataset.action.slice(9));
    return;
  }
  const now = new Date();
  switch (action.dataset.action) {
    case 'start': start(action.dataset); break;
    case 'exclude-card': excludeCurrentCard(action.dataset.id); break;
    case 'restore-card': restoreCard(action.dataset.id); break;
    case 'export-progress': exportProgress(); break;
    case 'check-progress':
      try {
        pendingImport = readProgress(main.querySelector('#progress-text').value);
        tell('Файл проверен.');
      } catch (error) {
        pendingImport = null;
        tell(error.message);
      }
      render();
      break;
    case 'cancel-progress':
      pendingImport = null;
      tell('Замена отменена.');
      render();
      break;
    case 'confirm-progress':
      if (pendingImport) {
        const imported = pendingImport;
        pendingImport = null;
        state = { cards: {}, passed: {}, days: {}, dialogues: {}, tags: {}, decks: {}, ...imported,
          settings: { ...DEFAULT_SETTINGS, ...imported.settings,
            dailyLimit: dailyLimitValue(imported.settings?.dailyLimit ?? DEFAULT_SETTINGS.dailyLimit) } };
        persist();
        tell('Прогресс заменён. Карточек: ' + number(Object.keys(state.cards).length) + '.');
        render();
      }
      break;
    case 'remove-tag': setCardTag(action.dataset.id, '', true); break;
    case 'begin-dialogue-lesson':
      updateDialogueLesson(action.dataset.id, action.dataset.mode);
      break;
    case 'next-dialogue-step':
      updateDialogueLesson(action.dataset.id, action.dataset.mode, Number(action.dataset.step));
      break;
    case 'toggle-dialogue-translation': {
      const show = action.getAttribute('aria-expanded') === 'false';
      action.setAttribute('aria-expanded', String(show));
      action.textContent = show ? 'Скрыть перевод' : 'Показать перевод';
      for (const translation of main.querySelectorAll('[data-dialogue-translation]')) translation.hidden = !show;
      break;
    }
    case 'next-intro':
      if (session?.stage !== 'intro') return;
      advance(now);
      renderSessionStep();
      break;
    case 'reveal': askHint(); break;
    case 'hint-answer': answerHint(action.dataset.value); break;
    case 'grade': {
      const current = session;
      const index = current?.index;
      const score = Number(action.dataset.value);
      updateProgress(() => {
        if (current === session && index === session?.index) grade(score);
      });
      break;
    }
    case 'next-practice': {
      const current = session;
      const index = current?.index;
      if (current?.stage !== 'answer' || !current.practice) return;
      updateProgress(() => {
        if (current !== session || index !== session.index || session.stage !== 'answer') return;
        const now = new Date();
        if (endConsolidation(now)) return;
        if (session.mode === 'practice-tagged' || session.consolidation) {
          readLatest();
          const item = session.items[index];
          if (session.consolidation) recordConsolidation(item, now);
          else markTagAnswer(item.card.id, action.dataset.value === 'success');
          persist();
        }
        session.answered += 1;
        advance(now);
        renderSessionStep();
      });
      break;
    }
  }
});

main.addEventListener('submit', event => {
  if (event.target.id === 'reset-deck') {
    event.preventDefault();
    const input = event.target.elements.confirmation;
    if (input.value !== 'СБРОС') {
      tell('Введите «СБРОС», чтобы подтвердить сброс этой колоды.');
      input.focus();
      return;
    }
    resetDeck(event.target.dataset.id);
    return;
  }
  if (event.target.id === 'pilot-answer') {
    event.preventDefault();
    pilot.submit(event.target.elements.answer.value);
    return;
  }
  if (event.target.id === 'coverage-search') {
    event.preventDefault();
    location.hash = 'coverage/' + encodeURIComponent(event.target.elements.word.value.trim());
    return;
  }
  if (event.target.id !== 'response') return;
  event.preventDefault();
  const input = event.target.elements.answer;
  if (!normalize(input.value)) {
    tell('Введите ответ или нажмите «Показать ответ».');
    input.focus();
    return;
  }
  if (captureAttempt(input.value)) reveal();
});

main.addEventListener('change', event => {
  if (event.target.id === 'speech-duration') {
    speechPractice.setDuration(Number(event.target.value));
    return;
  }
  const { deckLimit: limitDeckId, deckPause: pauseDeckId } = event.target.dataset;
  if (limitDeckId) {
    const value = event.target.valueAsNumber;
    if (event.target.validity.valid && Number.isInteger(value)) updateDeck(limitDeckId, deck => { deck.new_limit = value; }, showDeckLimit);
    else event.target.value = deckSettings(limitDeckId).new_limit ?? DEFAULT_DECK_LIMIT;
    return;
  }
  if (pauseDeckId) {
    const paused = event.target.checked;
    updateDeck(pauseDeckId, deck => { deck.is_paused = paused; }, showDeckLimit);
    return;
  }
  if (event.target.dataset.cardTag) {
    setCardTag(event.target.dataset.cardTag, event.target.value);
    return;
  }
  if (event.target.id === 'dialogue-rate') {
    const rate = Number(event.target.value);
    if (!dialogueRates.includes(rate)) return;
    updateProgress(() => {
      readLatest();
      state.settings.dialogueRate = rate;
      persist();
      if (speech?.background || speech?.button.hasAttribute('data-dialogue-lesson-audio')) speech.player.playbackRate = rate;
    });
    return;
  }
  if (event.target.id === 'pilot-rate') {
    pilot.speed(event.target.value);
    if (speech?.ref.startsWith('pilot')) speech.player.playbackRate = pilot.rate(speech.ref);
    return;
  }
  const { setting } = event.target.dataset;
  if (setting === 'accent') {
    setAccent(event.target.value);
    return;
  }
  if (!Object.hasOwn(DEFAULT_SETTINGS, setting)) return;
  const value = event.target.value;
  if (setting === 'explanationLanguage') {
    setExplanationLanguage(value);
    return;
  }
  updateProgress(() => {
    readLatest();
    if (setting === 'dailyLimit' && DAILY_LIMITS.includes(Number(value))) state.settings.dailyLimit = Number(value);
    else if (setting === 'pilotMinutes' && budgets.includes(Number(value))) state.settings.pilotMinutes = Number(value);
    persist();
    if (setting === 'dailyLimit' && route()[0] === 'decks') {
      render();
      main.querySelector('#dailyLimit')?.focus({ preventScroll: true });
    }
    if (!storageUnavailable) tell('Настройки сохранены.');
  });
});

main.addEventListener('input', event => {
  if (event.target.hasAttribute('data-speech-draft')) speechPractice.setDraft(event.target.value);
});

window.addEventListener('hashchange', () => {
  if (route()[0] !== 'session') session = null;
  speechPractice.reset();
  pilot.reset();
  readLatest();
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
});

window.addEventListener('pagehide', speechPractice.reset);
window.addEventListener('pageshow', event => {
  if (event.persisted && route()[0] === 'speaking') render();
});

window.addEventListener('storage', event => {
  if (event.key !== KEY) return;
  readLatest();
  if (route()[0] !== 'session' && !document.activeElement?.matches('select')) render();
});

function refreshTime() {
  const [page] = route();
  if (page === 'speaking') speechPractice.tick();
  if (page === 'session' && endConsolidation(new Date())) return;
  if (['today', 'review', 'course', 'dialogue', 'progress', 'problems', 'decks'].includes(page) &&
    Math.floor(Date.now() / 60000) !== renderedMinute &&
    !document.activeElement?.matches('a, button, input, select, summary')) render();
}

setInterval(refreshTime, 15000);
window.addEventListener('focus', refreshTime);
render();
