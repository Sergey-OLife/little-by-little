import { stages, stageById, words, dialogues, topics, dialogueById, cardsByStage,
  allCards, cardById, dialogueCardIds } from './course.mjs';
import { Rating, DEFAULT_SETTINGS, SESSION_LIMIT, dayKey, shiftDay, streakFrom,
  dueCards, timeOf, intervalText, normalize, reviewChoices } from './schedule.mjs';

const KEY = 'little-by-little:v2';
const destinations = [
  ['today', 'Сегодня', 'home'],
  ['course', 'Курс', 'auto_stories'],
  ['review', 'Повторение', 'repeat'],
  ['progress', 'Прогресс', 'analytics'],
];
const pageNames = { ...Object.fromEntries(destinations.map(([id, label]) => [id, label])),
  method: 'Как это работает', settings: 'Настройки', dialogue: 'Диалог', session: 'Тренировка' };
const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' });
const nextFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const weekdayFormatter = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });
const number = value => value.toLocaleString('ru-RU');
const main = document.querySelector('#main');
const toast = document.querySelector('#toast');
let storageUnavailable = false;
let state = getSaved() || { cards: {}, passed: {}, days: {}, settings: { ...DEFAULT_SETTINGS } };
let session;
let toastTimer;
let renderedMinute = -1;

function getSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || !saved.cards || !saved.passed || !saved.days) return null;
    return { cards: saved.cards, passed: saved.passed, days: saved.days,
      settings: { ...DEFAULT_SETTINGS, ...saved.settings } };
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
const aud = (ref, label = 'Прослушать') => `<button type="button" class="audio" data-audio="${ref}" aria-label="${label}">${icon('volume_up')}</button>`;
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

function route() {
  const [page, id, section] = (location.hash.slice(1) || 'today').split('/');
  return [Object.hasOwn(pageNames, page) ? page : 'today', id, section];
}

function updateNavigation(page, count, now) {
  const active = page === 'dialogue' ? 'course' : page;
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
  if (stage.id !== 'dialogues') {
    return { done: cardsByStage[stage.id].filter(card => state.passed[card.id]).length, total: words.length };
  }
  return {
    done: dialogues.filter(dialogue => dialogueCardIds(dialogue.id).every(id => state.passed[id])).length,
    total: dialogues.length,
  };
}

function currentStage() {
  return stages.find(stage => {
    const progress = stageProgress(stage);
    return progress.done < progress.total;
  });
}

function statusOf(stage, active) {
  if (!active || stage.number < active.number) return 'done';
  return stage === active ? 'active' : 'locked';
}

function newAllowance(now) {
  return Math.max(0, state.settings.dailyLimit - (state.days[dayKey(now)]?.introduced || 0));
}

function newCards(now, active, pool = allCards) {
  if (!active) return [];
  return pool.filter(card => card.stage === active.id && !state.cards[card.id]).slice(0, newAllowance(now));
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
    <div class="tile-bottom"><span>${stage.total}</span><span class="tile-status">${label}</span></div>
    ${status !== 'locked' ? bar(done, total, 'Пройдено на этапе') : ''}
  </a>`;
}

function dashboard(now, due, active) {
  const upcoming = newCards(now, active);
  const canStudy = due.length || upcoming.length;
  const heroTitle = due.length ? 'Время повторить' : upcoming.length ? active.title : 'На сегодня всё';
  const heroBody = due.length ? 'Сначала вспомните карточки, для которых подошёл срок повторения.' :
    upcoming.length ? active.description : active ?
      'Загляните в расписание, чтобы увидеть ближайшие повторения.' : 'Все три этапа пройдены. Возвращайтесь к карточкам по расписанию.';
  return `<header class="page-heading today-heading"><div><h1>План на сегодня</h1><p>Сначала повторение, затем новые карточки.</p></div><time class="date" datetime="${dayKey(now)}">${icon('calendar_today')}${dateFormatter.format(now)}</time></header>
    <section class="hero" aria-label="Тренировка на сегодня">
      <div class="hero-content"><div class="hero-tag">${icon('stacked_cards')} ${due.length ? 'Повторение' : upcoming.length ? 'Этап ' + active.number + ' · ' + active.total : 'План выполнен'}</div>
        <h2>${heroTitle}</h2><p>${heroBody}</p>
        ${canStudy ? button(icon('play_arrow') + ' Начать тренировку', 'start', 'data-mode="today"') : link('Открыть расписание', 'review')}
      </div>
      <div class="hero-art" aria-hidden="true"><img src="assets/hero.webp" alt="" fetchpriority="high"><span class="art-star">✦</span></div>
    </section>
    <section class="stats" aria-label="Сводка на сегодня">
      ${stat('repeat', 'lime', due.length, 'К повторению')}
      ${stat('stacked_cards', 'lilac', upcoming.length, 'Новых карточек')}
      ${stat('local_fire_department', 'peach', dayCount(streakFrom(state.days, now)), 'Серия занятий')}
    </section>
    <section><div class="section-heading"><h2>Маршрут курса</h2><a class="text-link" href="#course">Весь курс</a></div>
      <div class="lesson-grid">${stages.map(stage => stageTile(stage, active)).join('')}</div>
    </section>
    <div class="course-tip">${icon('info')}<span>Сначала вспомните ответ, затем проверьте себя.</span><a class="text-link" href="#method">О методе</a></div>`;
}

function coursePage(active) {
  return heading('Курс A0–A2', 'Начните со значений слов, затем переходите к диалогам и переводу на английский.') +
    `<div class="lesson-grid">${stages.map(stage => stageTile(stage, active)).join('')}</div>`;
}

function lockedPage(stage, active) {
  const previous = stages[stage.number - 2];
  const { done, total } = stageProgress(active);
  return heading(stage.title, stage.description) +
    `<section class="panel empty"><span class="stat-icon empty-icon tone-${stage.color}">${icon(stage.icon)}</span>
    <h2>Этап пока закрыт</h2><p class="muted">Этот этап откроется после завершения этапа «${previous.title}».</p>
    <p class="muted">На текущем этапе «${active.title}» пройдено ${number(done)} из ${number(total)}.</p>
    <div class="lesson-actions">${link('К текущему этапу', 'course/' + active.id)}</div></section>`;
}

function countPage(section, max) {
  const page = Number(section);
  return Number.isInteger(page) && page >= 1 && page <= max ? page : 1;
}

const PAGE_SIZE = 25;

function stageControls(stage, now, active) {
  const pool = cardsByStage[stage.id];
  const due = dueCards(pool, state.cards, now).length;
  const fresh = newCards(now, active, pool).length;
  const { done, total } = stageProgress(stage);
  return `<section class="panel stage-summary"><div>
    <div class="level-progress"><p><span>Пройдено ${stage.unit}</span><strong>${number(done)} / ${number(total)}</strong></p>${bar(done, total, 'Прогресс этапа')}</div>
    <p class="muted stage-counts">К повторению · ${number(due)} <span>Новых сегодня · ${number(fresh)}</span></p>
    </div>${due || fresh ? button(icon('play_arrow') + ' Начать тренировку', 'start', `data-mode="stage" data-id="${stage.id}"`) : link('К расписанию', 'review', 'light')}</section>`;
}

function wordPage(stage, section, now, active) {
  const pages = Math.ceil(words.length / PAGE_SIZE);
  const page = countPage(section, pages);
  const offset = (page - 1) * PAGE_SIZE;
  const pool = words.slice(offset, offset + PAGE_SIZE);
  const base = 'course/' + stage.id + '/';
  const recognition = stage.id === 'read';
  return back('Все этапы', 'course') + heading(stage.title, stage.description) + stageControls(stage, now, active) +
    `<section class="panel dictionary">
      <div class="section-heading"><h2>Слова ${offset + 1}–${offset + pool.length}</h2>
      ${button('Свободная практика', 'start', `data-mode="practice-words" data-id="${stage.id}" data-section="${page}"`, 'light')}</div>
      <ol class="word-list indexed-words" start="${offset + 1}">${pool.map(word => `<li>
        <span class="word-rank" aria-hidden="true">${word.rank}</span>
        <span><strong lang="${recognition ? 'en' : 'ru'}">${esc(recognition ? word.en : word.ru)}</strong><small lang="${recognition ? 'ru' : 'en'}">${esc(recognition ? word.ru : word.en)}</small></span>
        ${aud('word:' + word.rank)}${state.passed[stage.id + '-' + word.rank] ? `<span class="word-check" title="Ответ вспомнили">${icon('check')}</span>` : '<span></span>'}
        </li>`).join('')}</ol>
      <nav class="pagination" aria-label="Страницы слов">
        ${page > 1 ? link('Назад', base + (page - 1), 'light') : '<span></span>'}
        <span>Страница ${page} из ${pages}</span>
        ${page < pages ? link('Дальше', base + (page + 1), 'light') : '<span></span>'}
      </nav>
    </section>`;
}

function dialogueCatalog(stage, section, now, active) {
  const tab = countPage(section, topics.length) - 1;
  return back('Все этапы', 'course') + heading(stage.title, stage.description) + stageControls(stage, now, active) +
    `<nav class="tabs" aria-label="Темы диалогов">${topics.map((topic, index) =>
      `<a class="tab${tab === index ? ' active' : ''}" href="#course/dialogues/${index + 1}" ${tab === index ? 'aria-current="page"' : ''}>${topic}</a>`).join('')}</nav>
    <div class="lesson-grid">${dialogues.filter(dialogue => dialogue.topic === topics[tab]).map(dialogue => {
      const progress = dialogueCardIds(dialogue.id).filter(id => state.passed[id]).length;
      return `<a class="lesson-tile dialogue-tile" href="#dialogue/${dialogue.id}"><div class="tile-top">
        <span class="tile-icon tone-lilac">${icon('handshake')}</span></div><h3>${dialogue.title}</h3>
        <div class="tile-bottom"><span>${progress} из 2 реплик</span>${icon('chevron_right')}</div></a>`;
    }).join('')}</div>`;
}

function transcript(dialogue, upto = dialogue.turns.length, translations = true) {
  return `<ol class="transcript" aria-label="Реплики диалога">${dialogue.turns.slice(0, upto).map((turn, index) => `<li>
    <span class="speaker tone-${index % 2 ? 'lilac' : 'lime'}">${index % 2 ? 'Б' : 'А'}</span>
    <span><strong lang="en">${esc(turn.en)}</strong>${translations ? `<small>${esc(turn.ru)}</small>` : ''}</span>
    ${aud('dialogue:' + dialogue.id + ':' + index, 'Прослушать реплику ' + (index + 1))}
  </li>`).join('')}</ol>`;
}

function dialoguePage(id, now, active) {
  const stage = stageById.get('dialogues');
  if (statusOf(stage, active) === 'locked') return lockedPage(stage, active);
  const dialogue = dialogueById.get(id);
  if (!dialogue) return dialogueCatalog(stage, 1, now, active);
  const pool = dialogueCardIds(id).map(id => cardById.get(id));
  const due = dueCards(pool, state.cards, now).length;
  const fresh = newCards(now, active, pool).length;
  const progress = pool.filter(card => state.passed[card.id]).length;
  return back('К диалогам', 'course/dialogues/' + (topics.indexOf(dialogue.topic) + 1)) +
    heading(dialogue.title, dialogue.topic) + `<div class="lesson-layout"><section class="panel">
    <h2>Вспомните две реплики</h2><p class="muted">У каждой реплики своё расписание повторений.</p>
    <div class="level-progress"><p><span>Пройдено</span><strong>${progress} из 2</strong></p>${bar(progress, 2, 'Пройдено реплик')}</div>
    <div class="lesson-actions">
      ${due || fresh ? button(icon('play_arrow') + ' Тренировать реплики', 'start', `data-mode="dialogue" data-id="${id}"`) : ''}
      ${button('Свободная практика', 'start', `data-mode="practice-dialogue" data-id="${id}"`, 'light')}
    </div></section><section class="panel"><h2>Диалог</h2>${transcript(dialogue)}</section></div>`;
}

function nextDue(now, pool = allCards) {
  return pool.map(card => state.cards[card.id]).filter(card => card && timeOf(card.due) > +now)
    .map(card => timeOf(card.due)).sort((a, b) => a - b)[0];
}

function reviewPage(now, due) {
  const future = allCards.filter(c => state.cards[c.id] && timeOf(state.cards[c.id].due) > +now);
  const upcoming = new Map();
  for (const card of future) {
    const key = dayKey(new Date(state.cards[card.id].due));
    upcoming.set(key, (upcoming.get(key) || 0) + 1);
  }
  const closest = nextDue(now);
  return heading('Повторение', 'Карточки возвращаются по вашему расписанию.') +
    `<section class="panel empty"><span class="stat-icon empty-icon tone-lime">${icon('repeat')}</span>
      <h2>${due.length ? 'К повторению · ' + cardCount(due.length) : 'Сейчас повторять нечего'}</h2>
      <p class="muted">${due.length ? 'Сначала появятся самые давно ожидающие карточки.' :
        closest ? 'Ближайшее повторение — ' + nextFormatter.format(closest) + '.' : 'Карточки появятся здесь после первой тренировки.'}</p>
      <div class="lesson-actions">${due.length ? button(icon('play_arrow') + ' Начать повторение', 'start', 'data-mode="review"') : link('Открыть уроки', 'course', 'light')}</div>
    </section>` + (upcoming.size ? `<section class="panel empty" style="margin-top:14px;text-align:left"><h2>Ближайшие повторения</h2>
      <ul class="word-list">${[...upcoming].sort().slice(0, 7).map(([key, count]) => {
        const [year, month, day] = key.split('-').map(Number);
        return `<li><strong>${dateFormatter.format(new Date(year, month - 1, day))}</strong><span>${cardCount(count)}</span></li>`;
      }).join('')}</ul></section>` : '');
}

function progressPage(now, due) {
  const week = Array.from({ length: 7 }, (_, i) => shiftDay(now, i - 6));
  const max = Math.max(1, ...week.map(d => state.days[dayKey(d)]?.answers || 0));
  const passed = allCards.filter(card => state.passed[card.id]).length;
  const answers = Object.values(state.days).reduce((total, day) => total + day.answers, 0);
  return heading('Прогресс', 'Здесь видны пройденные этапы и регулярность занятий.') +
    `<section class="stats" aria-label="Прогресс курса">
      ${stat('check', 'lime', number(passed), 'Карточек вспомнили')}
      ${stat('stacked_cards', 'lilac', number(answers), 'Ответов за всё время')}
      ${stat('repeat', 'peach', due.length, 'К повторению')}
    </section>
    <div class="progress-grid"><section class="panel"><h2>Последние 7 дней</h2><p class="muted">Ответы в запланированных тренировках.</p>
      <div class="week" role="list">${week.map((d, i) => {
        const value = state.days[dayKey(d)]?.answers || 0;
        return `<div class="day${i === 6 ? ' today' : ''}" role="listitem" aria-label="${dateFormatter.format(d)} · ${countText(value, 'ответ', 'ответа', 'ответов')}">
          <b aria-hidden="true">${value}</b><div class="bar" aria-hidden="true"><span style="height:${value ? Math.max(8, 100 * value / max) : 0}%"></span></div><span aria-hidden="true">${weekdayFormatter.format(d)}</span></div>`;
      }).join('')}</div>
    </section>
    <section class="panel"><h2>Этапы курса</h2><p class="muted">Для диалога учитываются обе ответные реплики.</p>
      ${stages.map(stage => {
        const { done, total } = stageProgress(stage);
        return `<div class="level-progress"><p><span>${stage.title}</span><strong>${number(done)} / ${number(total)}</strong></p>
          ${bar(done, total, 'Пройдено на этапе «' + stage.title + '»')}</div>`;
      }).join('')}
    </section></div>`;
}

function settingsPage() {
  return heading('Настройки', 'Изменения сохраняются в этом браузере.') +
    `<div class="settings-layout"><section class="panel">
      <div class="settings-row"><label for="dailyLimit">Новых карточек в день</label>
        <p>Лимит действует на текущем этапе. Для повторений дневного лимита нет.</p>
        <select id="dailyLimit" data-setting="dailyLimit">${[0, 4, 8, 12, 16, 24, 32].map(value =>
          `<option value="${value}" ${value === state.settings.dailyLimit ? 'selected' : ''}>${value ? cardCount(value) : '0 · только повторение'}</option>`).join('')}</select></div>
      <div class="settings-row"><label for="accent">Произношение</label>
        <p>Используется доступный английский голос браузера.</p>
        <select id="accent" data-setting="accent">${[['en-US', 'Американское'], ['en-GB', 'Британское']].map(([value, label]) =>
          `<option value="${value}" ${value === state.settings.accent ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
    </section></div>`;
}

function methodPage() {
  return heading('Как это работает') +
    `<div class="method-layout">
      <section class="panel"><h2>Три этапа</h2>
        <p>Сначала вспоминайте значения 1 000 английских слов и форм. Затем тренируйте две ответные реплики в каждом из 70 диалогов. На третьем этапе вспоминайте те же английские слова по русским значениям.</p>
        <p>Следующий этап открывается, когда вы хотя бы раз вспомнили ответ на каждую карточку текущего этапа. Карточки предыдущих этапов возвращаются в общую очередь по расписанию.</p>
      </section>
      <section class="panel"><h2>Вспомните, проверьте, оцените</h2>
        <p>Сначала попробуйте ответить по памяти. Затем откройте образец и оцените, как легко вспомнился ответ. Если вы ответили иначе, но смысл и грамматика верны, можете засчитать ответ.</p>
        <p>FSRS 6 рассчитывает интервал для каждой карточки по вашим оценкам и времени повторений. Цель модели — 90% прогнозируемой вероятности вспомнить карточку к следующему повторению. Свободная практика не меняет расписание.</p>
      </section>
      <section class="panel"><h2>Откуда взялись слова</h2>
        <p>Порядок определён по числу употреблений в субтитрах SUBTLEX-US. Из списка убраны имена собственные и обрывки сокращений. Частые формы вроде go, went и going считаются отдельными позициями. Разговорные и грубые слова снабжены пометками.</p>
        <p>Каждое английское слово в 280 репликах входит в этот список. В диалогах используются полные формы, если сокращения нет в словаре.</p>
        <ul class="sources">
          <li><a href="https://doi.org/10.3758/BRM.41.4.977" target="_blank" rel="noopener">Brysbaert и New, 2009</a></li>
          <li><a href="data/SUBTLEX-US.txt">Данные и лицензия SUBTLEX-US</a></li>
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
  let pool = allCards;
  if (mode === 'stage' || mode === 'practice-words') {
    const stage = stageById.get(id);
    if (!stage || statusOf(stage, active) === 'locked') return;
    pool = cardsByStage[id];
    if (mode === 'practice-words') {
      const offset = (countPage(section, Math.ceil(words.length / PAGE_SIZE)) - 1) * PAGE_SIZE;
      pool = pool.slice(offset, offset + PAGE_SIZE);
    }
  }
  if (mode === 'dialogue' || mode === 'practice-dialogue') {
    if (!dialogueById.has(id) || statusOf(stageById.get('dialogues'), active) === 'locked') return;
    pool = dialogueCardIds(id).map(cardId => cardById.get(cardId));
  }

  const due = practice ? [] : dueCards(pool, state.cards, now).slice(0, SESSION_LIMIT);
  const remaining = SESSION_LIMIT - due.length;
  const fresh = practice || mode === 'review' ? [] : newCards(now, active, pool).slice(0, remaining);
  const total = practice ? pool.length : due.length + fresh.length;
  if (!total) {
    tell('Пока нет карточек для этой тренировки.');
    render();
    return;
  }
  const items = (practice ? pool : due).map(card => ({ card, kind: 'prompt' }));
  for (let i = 0; i < fresh.length; i += 4) {
    const group = fresh.slice(i, i + 4);
    items.push(...group.map(card => ({ card, kind: 'intro' })), ...group.map(card => ({ card, kind: 'prompt' })));
  }
  session = { items, total, index: 0, typed: '', origin: location.hash.slice(1) || 'today',
    practice, initialStage: active?.id, started: 0, answered: 0, skipped: 0 };
  prepareCurrent(now);
  location.hash = 'session';
}

function advance(now) {
  session.index += 1;
  session.typed = '';
  prepareCurrent(now);
}

function prepareCurrent(now) {
  while (session.index < session.items.length) {
    const { card, kind } = session.items[session.index];
    const saved = state.cards[card.id];
    if (!session.practice && (saved ? kind === 'intro' || timeOf(saved.due) > +now : !newAllowance(now))) {
      session.index += 1;
      if (kind === 'prompt') session.skipped += 1;
      continue;
    }
    session.stage = kind;
    session.expectedReps = saved?.reps || 0;
    return;
  }
  session.stage = 'done';
}

function sessionPage(now, active) {
  if (!session) return `<section class="panel empty"><h2>Тренировки пока нет</h2><p class="muted">Откройте свой план или выберите этап.</p><div class="lesson-actions">${link('План на сегодня', 'today')}</div></section>`;
  const { items, index, stage, origin, practice } = session;
  if (stage === 'done') {
    const closest = nextDue(now);
    const due = dueCards(allCards, state.cards, now).length;
    const nextStage = !practice && session.initialStage && active && active.id !== session.initialStage ? active : null;
    return `<div class="session"><section class="panel empty">
      <span class="stat-icon empty-icon tone-lime">${icon('check')}</span><h2>${nextStage ? 'Открылся следующий этап' : 'Тренировка завершена'}</h2>
      <p class="muted">Ответов — ${session.answered}.${session.started ? ' Новых карточек — ' + session.started + '.' : ''}${session.skipped ? ' Пропущено — ' + session.skipped + '.' : ''}</p>
      ${practice ? '<p class="muted">Расписание не изменилось.</p>' : nextStage ? '<p class="muted">' + nextStage.title + '</p>' :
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
    <header>${pill('Этап ' + courseStage.number, courseStage.color)}<span class="muted">${card.dialogue ? card.dialogue.title : courseStage.title}</span></header>
    ${stage === 'intro' ? introCard(card) : stage === 'answer' ? shownAnswer(card) : promptCard(card)}
  </section>
  ${stage === 'answer' ? (practice ? `<div class="lesson-actions centered">${button('Дальше', 'next-practice')}</div>` : ratings(card, now)) : ''}
  </div>`;
}

function model(card) {
  if (card.dialogue) {
    return `<div class="answer-item"><div class="answer-title"><h3 lang="en">${esc(card.answers[0])}</h3>
      ${aud('dialogue:' + card.dialogue.id + ':' + card.turn)}</div></div>${transcript(card.dialogue)}`;
  }
  const { en, ru, rank } = card.word;
  const recognition = card.lang === 'ru';
  return `<div class="answer-item"><div class="answer-title"><h3 lang="${card.lang}">${esc(recognition ? ru : en)}</h3>
    ${aud('word:' + rank, 'Прослушать английское слово')}</div>
    <p class="muted" lang="${recognition ? 'en' : 'ru'}">${esc(recognition ? en : ru)}</p></div>`;
}

function introCard(card) {
  return `<p class="eyebrow">Новая карточка</p><h2 class="session-prompt" lang="${card.lang === 'ru' ? 'en' : 'ru'}">${esc(card.prompt)}</h2>${model(card)}
    <div class="lesson-actions centered">${button('Дальше', 'next-intro')}</div>`;
}

function promptCard(card) {
  const label = card.dialogue ? 'Ответьте по-английски' : card.lang === 'ru' ? 'Что значит это слово?' : 'Как это по-английски?';
  return `${card.dialogue ? transcript(card.dialogue, card.turn, false) : ''}
    <p class="eyebrow">${label}</p><h2 class="session-prompt" id="prompt" lang="${card.lang === 'ru' ? 'en' : 'ru'}">${esc(card.prompt)}</h2>
    <form class="response" id="response">
    <input type="text" name="answer" aria-label="Ответ ${card.lang === 'ru' ? 'на русском' : 'на английском'}" aria-describedby="prompt" placeholder="Ваш ответ" lang="${card.lang}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="250">
    <button type="submit" class="btn">Проверить</button></form>
    <button type="button" class="text-link reveal-action" data-action="reveal">Показать ответ</button>`;
}

function shownAnswer(card) {
  const typed = normalize(session.typed);
  const accepted = new Set(card.answers.map(normalize));
  const correct = typed && (accepted.has(typed) || (card.lang === 'ru' &&
    session.typed.split(/[,;/]+/).map(normalize).filter(Boolean).every(value => accepted.has(value))));
  return `<p class="eyebrow">Ответ</p><h2 class="session-prompt" tabindex="-1" lang="${card.lang === 'ru' ? 'en' : 'ru'}">${esc(card.prompt)}</h2>
    ${model(card)}
    ${typed ? `<p class="feedback${correct ? ' correct' : ''}" role="status">${correct ? 'Совпало!' : 'Ваш вариант · ' + esc(session.typed) + '. Сверьте смысл с образцом.'}</p>` : ''}`;
}

function ratings(c, now) {
  const choices = reviewChoices(state.cards[c.id], now);
  const labels = [[Rating.Again, 'Не вспомнил'], [Rating.Hard, 'Трудно'], [Rating.Good, 'Вспомнил'], [Rating.Easy, 'Легко']];
  return `<p class="rating-label" id="ratings">Как вы вспомнили ответ?</p><div class="ratings" role="group" aria-labelledby="ratings">
    ${labels.map(([rating, label]) => `<button type="button" data-action="grade" data-value="${rating}" ${rating === Rating.Again ? 'title="Ответ не вспомнился или был неверным"' : rating === Rating.Hard ? 'title="Вспомнил верно, но с усилием"' : ''}>${label}<small>${intervalText(now, choices[rating].card.due)}</small></button>`).join('')}
  </div>`;
}

function reveal(value) {
  if (session?.stage !== 'prompt') return;
  session.typed = value.trim();
  session.stage = 'answer';
  render();
  main.querySelector('.session-prompt')?.focus({ preventScroll: true });
}

function grade(rating) {
  if (session?.stage !== 'answer' || session.practice || ![1, 2, 3, 4].includes(rating)) return;
  readLatest();
  const { card } = session.items[session.index];
  const now = new Date();
  const saved = state.cards[card.id];
  if ((saved?.reps || 0) !== session.expectedReps || (!saved && !newAllowance(now))) {
    session.skipped += 1;
    tell('Расписание обновилось в другом окне. Карточка пропущена.');
  } else {
    const result = reviewChoices(saved, now)[rating];
    state.cards[card.id] = result.card;
    if (rating !== Rating.Again) state.passed[card.id] = true;
    const date = dayKey(now);
    const day = state.days[date] || { introduced: 0, answers: 0 };
    day.answers += 1;
    if (!saved) {
      day.introduced += 1;
      session.started += 1;
    }
    state.days[date] = day;
    session.answered += 1;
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

function playSpeech(ref) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    tell('Озвучка недоступна в этом браузере.');
    return;
  }
  const [kind, id, index] = ref.split(':');
  const word = kind === 'word' ? words[Number(id) - 1]?.en : null;
  const speech = word || dialogueById.get(id)?.turns[Number(index)]?.en;
  if (!speech) return;
  const synthesis = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(word === 'a' ? 'The word a.' : speech);
  const accent = state.settings.accent;
  utterance.lang = accent;
  utterance.rate = kind === 'dialogue' ? 0.9 : 0.85;
  const voices = synthesis.getVoices();
  const english = voices.find(voice => voice.lang.replace('_', '-').toLowerCase() === accent.toLowerCase()) ||
    voices.find(voice => /^en(?:[-_]|$)/i.test(voice.lang));
  if (english) utterance.voice = english;
  utterance.onerror = event => {
    if (event.error !== 'interrupted' && event.error !== 'canceled') tell('Озвучка не запустилась. Проверьте, доступен ли английский голос.');
  };
  synthesis.cancel();
  synthesis.speak(utterance);
}

function render() {
  const [page, id, section] = route();
  const now = new Date();
  renderedMinute = Math.floor(+now / 60000);
  const due = dueCards(allCards, state.cards, now);
  const active = currentStage();
  updateNavigation(page, due.length, now);
  switch (page) {
    case 'course': {
      const stage = stageById.get(id);
      if (!stage) main.innerHTML = coursePage(active);
      else if (statusOf(stage, active) === 'locked') main.innerHTML = lockedPage(stage, active);
      else if (stage.id === 'dialogues') main.innerHTML = dialogueCatalog(stage, section, now, active);
      else main.innerHTML = wordPage(stage, section, now, active);
      break;
    }
    case 'dialogue': main.innerHTML = dialoguePage(id, now, active); break;
    case 'review': main.innerHTML = reviewPage(now, due); break;
    case 'progress': main.innerHTML = progressPage(now, due); break;
    case 'settings': main.innerHTML = settingsPage(); break;
    case 'method': main.innerHTML = methodPage(); break;
    case 'session': main.innerHTML = sessionPage(now, active); break;
    default: main.innerHTML = dashboard(now, due, active);
  }
}

function updateProgress(callback) {
  if (window.navigator.locks) {
    window.navigator.locks.request(KEY, callback).catch(() => tell('Не удалось сохранить изменение. Попробуйте ещё раз.'));
  } else {
    callback();
  }
}

main.addEventListener('click', event => {
  const action = event.target.closest('button');
  if (!action) return;
  if (action.dataset.audio) {
    playSpeech(action.dataset.audio);
    return;
  }
  const now = new Date();
  switch (action.dataset.action) {
    case 'start': start(action.dataset); break;
    case 'next-intro':
      if (session?.stage !== 'intro') return;
      advance(now);
      renderSessionStep();
      break;
    case 'reveal': reveal(main.querySelector('input')?.value || ''); break;
    case 'grade': {
      const current = session;
      const index = current?.index;
      const score = Number(action.dataset.value);
      updateProgress(() => {
        if (current === session && index === session?.index) grade(score);
      });
      break;
    }
    case 'next-practice':
      if (session?.stage !== 'answer' || !session.practice) return;
      session.answered += 1;
      advance(now);
      renderSessionStep();
      break;
  }
});

main.addEventListener('submit', event => {
  if (event.target.id !== 'response') return;
  event.preventDefault();
  const input = event.target.elements.answer;
  if (!normalize(input.value)) {
    tell('Введите ответ или нажмите «Показать ответ».');
    input.focus();
    return;
  }
  reveal(input.value);
});

main.addEventListener('change', event => {
  const { setting } = event.target.dataset;
  if (!Object.hasOwn(DEFAULT_SETTINGS, setting)) return;
  const value = event.target.value;
  updateProgress(() => {
    readLatest();
    state.settings[setting] = setting === 'dailyLimit' ? Number(value) : value;
    persist();
    if (!storageUnavailable) tell('Настройки сохранены.');
  });
});

window.addEventListener('hashchange', () => {
  if (route()[0] !== 'session') session = null;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  readLatest();
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
});

window.addEventListener('storage', event => {
  if (event.key !== KEY) return;
  readLatest();
  if (route()[0] !== 'session' && !document.activeElement?.matches('select')) render();
});

function refreshTime() {
  const [page] = route();
  if (['today', 'review', 'course', 'dialogue', 'progress'].includes(page) &&
    Math.floor(Date.now() / 60000) !== renderedMinute &&
    !document.activeElement?.matches('a, button, input, select')) render();
}

setInterval(refreshTime, 15000);
window.addEventListener('focus', refreshTime);
render();
