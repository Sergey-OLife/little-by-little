import { levels, lessons, allCards, cardById, lessonById } from './course.mjs';
import { Rating, DEFAULT_SETTINGS, SESSION_LIMIT, dayKey, shiftDay, streakFrom,
  dueCards, timeOf, intervalText, normalize, reviewChoices } from './schedule.mjs';

const KEY = 'little-by-little:v1';
const destinations = [
  ['today', 'Сегодня', 'home'],
  ['course', 'Уроки', 'auto_stories'],
  ['review', 'Повторение', 'repeat'],
  ['progress', 'Прогресс', 'analytics'],
];
const pageNames = { ...Object.fromEntries(destinations.map(([id, label]) => [id, label])),
  method: 'Как это работает', settings: 'Настройки', lesson: 'Урок', session: 'Тренировка' };
const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' });
const nextFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const weekdayFormatter = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });
const main = document.querySelector('#main');
const toast = document.querySelector('#toast');
let storageUnavailable = false;
let state = getSaved() || { cards: {}, days: {}, settings: { ...DEFAULT_SETTINGS } };
let session;
let toastTimer;
let renderedMinute = -1;

function getSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || typeof saved.cards !== 'object' || !saved.cards || !saved.days) return null;
    return { cards: saved.cards, days: saved.days, settings: { ...DEFAULT_SETTINGS, ...saved.settings } };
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
const aud = (id, type = 'speech') => `<button type="button" class="audio" data-audio="${id}" data-part="${type}" aria-label="${type === 'example' ? 'Прослушать пример' : 'Прослушать произношение'}">${icon('volume_up')}</button>`;
const button = (label, action, extra = '', kind = '') => `<button type="button" class="btn ${kind}" data-action="${action}" ${extra}>${label}</button>`;
const link = (label, href, kind = '') => `<a class="btn ${kind}" href="#${href}">${label}</a>`;
const heading = (title, subtitle = '') => `<header class="page-heading"><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</header>`;
const bar = (value, max, label) => `<div class="progress-bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"><span style="width:${100 * value / max}%"></span></div>`;

function countText(n, singular, few, many) {
  const lastTwo = n % 100;
  const last = n % 10;
  return n + ' ' + (lastTwo >= 11 && lastTwo <= 14 ? many : last === 1 ? singular : last >= 2 && last <= 4 ? few : many);
}

function cardCount(n) { return countText(n, 'карточка', 'карточки', 'карточек'); }
function dayCount(n) { return countText(n, 'день', 'дня', 'дней'); }

function route() {
  const [page, id] = (location.hash.slice(1) || 'today').split('/');
  return [Object.hasOwn(pageNames, page) ? page : 'today', id];
}

function updateNavigation(page, count, now) {
  const active = page === 'lesson' ? 'course' : page;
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

function targetLevel() {
  if (Object.hasOwn(levels, state.settings.level)) return state.settings.level;
  return Object.keys(levels).find(level => allCards.some(c => c.level === level && !state.cards[c.id])) || 'A2';
}

function newAllowance(now) {
  return Math.max(0, state.settings.dailyLimit - (state.days[dayKey(now)]?.introduced || 0));
}

function newCards(now, lesson = null) {
  const pool = lesson ? lesson.cards : allCards.filter(card => card.level === targetLevel());
  return pool.filter(card => !state.cards[card.id]).slice(0, newAllowance(now));
}

function explored(cards) {
  return cards.filter(card => state.cards[card.id]).length;
}

function tile(lesson) {
  const started = explored(lesson.cards);
  return `<a class="lesson-tile" href="#lesson/${lesson.id}">
    <div class="tile-top"><span class="tile-icon tone-${lesson.color}">${icon(lesson.icon)}</span>${pill(lesson.level, levels[lesson.level].color)}</div>
    <h3>${lesson.title}</h3><p>${lesson.label}</p>
    <div class="tile-bottom"><span>${started ? `${started} из ${lesson.cards.length} начато` : cardCount(lesson.cards.length)}</span>${icon('chevron_right')}</div>
    ${started ? bar(started, lesson.cards.length, 'Начато карточек') : ''}
  </a>`;
}

function stat(symbol, tone, amount, label) {
  return `<div class="stat"><span class="stat-icon tone-${tone}">${icon(symbol)}</span><span><strong>${amount}</strong><small>${label}</small></span></div>`;
}

function dashboard(now, due) {
  const upcoming = newCards(now);
  const featured = lessons.filter(lesson => lesson.level === targetLevel()).slice(0, 3);
  const canStudy = due.length || upcoming.length;
  const firstLesson = upcoming.length ? lessonById.get(upcoming[0].lessonId) : null;
  const heroTitle = due.length ? 'Время повторить' : firstLesson ?
    (explored(allCards) ? 'Продолжим учиться' : 'Начните с первых фраз') : 'На сегодня всё';
  const heroBody = due.length ? 'Вспомните знакомые слова и фразы, пока они ещё свежи.' :
    firstLesson ? (firstLesson.id === 'hello' ? 'Приветствия, вежливые фразы и первые ответы на английском.' :
      `Следующая тема — «${firstLesson.title}».`) : 'Следующие карточки появятся здесь, когда подойдёт время повторения.';
  return `<header class="page-heading today-heading"><div><h1>План на сегодня</h1><p>Сначала повторение, затем новые карточки.</p></div><time class="date" datetime="${dayKey(now)}">${icon('calendar_today')}${dateFormatter.format(now)}</time></header>
    <section class="hero" aria-label="Тренировка на сегодня">
      <div class="hero-content"><div class="hero-tag">${icon('stacked_cards')} ${due.length ? 'Повторение' : upcoming.length ? 'Новые карточки · ' + targetLevel() : 'Тренировка завершена'}</div>
        <h2>${heroTitle}</h2><p>${heroBody}</p>
        ${canStudy ? button(icon('play_arrow') + ' Начать тренировку', 'start', 'data-mode="today"') : link('Открыть уроки', 'course')}
      </div>
      <div class="hero-art" aria-hidden="true"><img src="assets/hero.webp" alt="" fetchpriority="high"><span class="art-star">✦</span></div>
    </section>
    <section class="stats" aria-label="Сводка на сегодня">
      ${stat('repeat', 'lime', due.length, 'К повторению')}
      ${stat('stacked_cards', 'lilac', upcoming.length, 'Новых карточек')}
      ${stat('local_fire_department', 'peach', dayCount(streakFrom(state.days, now)), 'Серия занятий')}
    </section>
    <section><div class="section-heading"><h2>Уроки уровня ${targetLevel()}</h2><a class="text-link" href="#course">Все уроки</a></div>
      <div class="lesson-grid">${featured.map(tile).join('')}</div>
    </section>
    <div class="course-tip">${icon('info')}<span>Сначала вспомните ответ, затем проверьте себя.</span><a class="text-link" href="#method">О методе</a></div>`;
}

function catalog(filter) {
  const tabs = [['', 'Все уровни'], ...Object.keys(levels).map(level => [level, level + ' · ' + levels[level].title])];
  return heading('Уроки', 'Выберите тему, чтобы познакомиться с материалом и потренироваться.') +
    `<nav class="tabs" aria-label="Фильтр по уровню">${tabs.map(([value, label]) => `<a class="tab${(filter || '') === value ? ' active' : ''}" href="#course${value ? '/' + value : ''}" ${(filter || '') === value ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>` +
    Object.entries(levels).filter(([level]) => !filter || level === filter).map(([level, data]) => `<section class="catalog-group">
      <h2 class="level-title">${pill(level, data.color)} ${data.title}</h2><p class="muted">${data.description}</p>
      <div class="lesson-grid">${lessons.filter(lesson => lesson.level === level).map(tile).join('')}</div></section>`).join('');
}

function lessonPage(id, now) {
  const lesson = lessonById.get(id);
  if (!lesson) return catalog();
  const started = explored(lesson.cards);
  const due = dueCards(lesson.cards, state.cards, now).length;
  const fresh = newCards(now, lesson).length;
  return `<a class="back" href="#course/${lesson.level}">${icon('chevron_left')} Уроки ${lesson.level}</a>` +
    heading(lesson.title, lesson.label) +
    `<div class="lesson-layout"><section class="panel">
      <h2>Что пригодится</h2><p>${esc(lesson.note)}</p>
      <div class="level-progress"><p><span>Начато</span><strong>${started} из ${lesson.cards.length}</strong></p>${bar(started, lesson.cards.length, 'Начато карточек в уроке')}</div>
      <div class="lesson-actions">
        ${due || fresh ? button(icon('play_arrow') + ' Тренировать урок', 'start', `data-mode="lesson" data-id="${id}"`) : ''}
        ${button('Свободная практика', 'start', `data-mode="practice" data-id="${id}"`, 'light')}
      </div>
      <p class="muted" style="margin-top:12px;font-size:.83rem">${due || fresh ? `К повторению — ${due}. Новых — ${fresh}.` : 'Сейчас у урока нет запланированных карточек.'} Свободная практика не меняет расписание.</p>
      </section><section class="panel"><h2>Карточки урока</h2>
        <ul class="word-list">${lesson.cards.map(c => `<li><strong lang="en">${esc(c.answers[0])}</strong>${aud(c.id)}<small>${esc(c.prompt)}</small></li>`).join('')}</ul>
      </section></div>`;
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
  const started = explored(allCards);
  const answers = Object.values(state.days).reduce((total, day) => total + day.answers, 0);
  return heading('Прогресс', 'Здесь видны начатые карточки и регулярность занятий.') +
    `<section class="stats" aria-label="Прогресс курса">
      ${stat('stacked_cards', 'lime', started, 'Начато карточек')}
      ${stat('check', 'lilac', answers, 'Ответов за всё время')}
      ${stat('repeat', 'peach', due.length, 'К повторению')}
    </section>
    <div class="progress-grid"><section class="panel"><h2>Последние 7 дней</h2><p class="muted">Ответы в запланированных тренировках.</p>
      <div class="week" role="list">${week.map((d, i) => {
        const value = state.days[dayKey(d)]?.answers || 0;
        return `<div class="day${i === 6 ? ' today' : ''}" role="listitem" aria-label="${dateFormatter.format(d)} · ${countText(value, 'ответ', 'ответа', 'ответов')}">
          <b aria-hidden="true">${value}</b><div class="bar" aria-hidden="true"><span style="height:${value ? Math.max(8, 100 * value / max) : 0}%"></span></div><span aria-hidden="true">${weekdayFormatter.format(d)}</span></div>`;
      }).join('')}</div>
    </section>
    <section class="panel"><h2>Карточки по уровням</h2><p class="muted">Учитываются карточки, на которые вы ответили хотя бы раз.</p>
      ${Object.entries(levels).map(([id, data]) => {
        const cards = allCards.filter(c => c.level === id);
        const count = explored(cards);
        return `<div class="level-progress"><p><span>${id} · ${data.title}</span><strong>${count} / ${cards.length}</strong></p>${bar(count, cards.length, 'Начато на уровне ' + id)}</div>`;
      }).join('')}
    </section></div>`;
}

function settingsPage() {
  function options(values, selected) {
    return values.map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`).join('');
  }
  return heading('Настройки', 'Изменения сохраняются в этом браузере.') +
    `<div class="settings-layout"><section class="panel">
      <div class="settings-row"><label for="dailyLimit">Новых карточек в день</label><p>Лимит действует на все уроки. Для повторений дневного лимита нет.</p>
      <select id="dailyLimit" data-setting="dailyLimit">${options([[0, '0 · только повторение'], [4, '4 карточки'], [8, '8 карточек'], [12, '12 карточек'], [16, '16 карточек']], state.settings.dailyLimit)}</select></div>
      <div class="settings-row"><label for="level">Уровень новых карточек</label><p>Определяет, что появится в тренировке «Сегодня». В уроках можно выбрать любую тему.</p>
      <select id="level" data-setting="level">${options([['auto', 'По порядку · A0, A1, A2'], ...Object.entries(levels).map(([id, l]) => [id, id + ' · ' + l.title])], state.settings.level)}</select></div>
      <div class="settings-row"><label for="accent">Произношение</label><p>Используется доступный английский голос браузера.</p>
      <select id="accent" data-setting="accent">${options([['en-GB', 'Британское'], ['en-US', 'Американское']], state.settings.accent)}</select></div>
    </section></div>`;
}

function methodPage() {
  return heading('Как это работает') +
    `<div class="method-layout">
      <section class="panel"><h2>Вспомните, проверьте, оцените</h2>
        <p>Сначала попробуйте ответить по памяти. Затем откройте образец, прочитайте или прослушайте пример и оцените, как легко вспомнился ответ. Если написали иначе, но смысл и грамматика верны, оцените себя по своему ответу.</p>
        <p>FSRS 6 рассчитывает интервалы для каждой карточки по вашим оценкам и времени повторений. Цель модели — 90% прогнозируемой вероятности вспомнить карточку к следующему повторению. Короткие шаги после знакомства и ошибки помогают вернуться к сложному материалу.</p>
      </section>
      <section class="panel"><h2>Исследования и программа</h2>
        <ul class="sources">
          <li>В метаанализе 48 экспериментов распределённая практика помогала изучать второй язык. Размер эффекта зависел от материала, числа занятий и срока проверки. <a href="https://doi.org/10.1111/lang.12479" target="_blank" rel="noopener">Kim и Webb, 2022</a></li>
          <li>В исследовании изучающие английский лучше запоминали слова, когда пытались вспомнить их на нескольких занятиях и получали обратную связь. Авторы проверяли эти приёмы вместе. <a href="https://doi.org/10.1177/13621688211053525" target="_blank" rel="noopener">Karatas и соавторы, 2025</a></li>
          <li>В онлайн-эксперименте обучение словам с перерывами дало лучшие результаты, чем обучение за один раз. Эффект зависел от длины перерыва и времени до теста. <a href="https://doi.org/10.1017/S0272263124000706" target="_blank" rel="noopener">Rogers, Nakata и Chiu, 2025</a></li>
          <li>В эксперименте изучающие английский запомнили слова, которые учили целенаправленно. Для грамматики, с которой они знакомились попутно, значимого улучшения не обнаружили. <a href="https://doi.org/10.1002/tesq.70172" target="_blank" rel="noopener">Whyte и соавторы, 2026</a></li>
          <li>Репликация 2026 года показала пользу интервалов для осознанного запоминания значений слов. В задании на неявное знание преимущества не выявили. <a href="https://doi.org/10.14746/ssllt.49487" target="_blank" rel="noopener">Репликация Nakata и Elgort, 2026</a></li>
          <li>Обозначение A0 в приложении соответствует входному уровню Pre-A1. Содержание уроков ориентировано на бытовые ситуации, описанные для Pre-A1, A1 и A2. <a href="https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search" target="_blank" rel="noopener">Дескрипторы CEFR</a></li>
          <li>Расписание рассчитывает открытый планировщик. Выбранная цель в 90% — настройка модели. <a href="https://www.npmjs.com/package/ts-fsrs/v/5.4.2" target="_blank" rel="noopener">ts-fsrs</a></li>
        </ul>
      </section>
    </div>`;
}

function start(mode, id) {
  const lesson = lessonById.get(id);
  if ((mode === 'lesson' || mode === 'practice') && !lesson) return;
  readLatest();
  const now = new Date();
  const pool = lesson ? lesson.cards : allCards;
  const due = mode === 'practice' ? [] : dueCards(pool, state.cards, now);
  const fresh = mode === 'today' || mode === 'lesson' ? newCards(now, lesson) : [];
  const planned = mode === 'practice' ? pool : [...due, ...fresh].slice(0, SESSION_LIMIT);
  if (!planned.length) {
    tell('Пока нет карточек для этой тренировки.');
    render();
    return;
  }
  const origin = lesson ? 'lesson/' + id : mode === 'review' ? 'review' : 'today';
  const items = [];
  const dueSet = new Set(due.map(card => card.id));
  for (const card of planned) {
    if (mode === 'practice' || dueSet.has(card.id)) items.push({ card, kind: 'prompt' });
  }
  const newItems = mode === 'practice' ? [] : planned.filter(card => !dueSet.has(card.id));
  for (let i = 0; i < newItems.length; i += 4) {
    const group = newItems.slice(i, i + 4);
    items.push(...group.map(card => ({ card, kind: 'intro' })), ...group.map(card => ({ card, kind: 'prompt' })));
  }
  session = { items, total: planned.length, index: 0, stage: 'prompt', typed: '', origin, mode, started: 0, answered: 0, skipped: 0 };
  prepareCurrent(now);
  location.hash = 'session';
}

function advance(now) {
  session.index += 1;
  session.typed = '';
  prepareCurrent(now);
}

function prepareCurrent(now) {
  const { mode } = session;
  while (session.index < session.items.length) {
    const { card, kind } = session.items[session.index];
    const saved = state.cards[card.id];
    if (mode !== 'practice' && (saved ? kind === 'intro' || timeOf(saved.due) > +now : !newAllowance(now))) {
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

function sessionPage(now) {
  if (!session) return `<section class="panel empty"><h2>Тренировки пока нет</h2><p class="muted">Откройте свой план или выберите урок.</p><div class="lesson-actions">${link('План на сегодня', 'today')}</div></section>`;
  const { items, index, stage, origin, mode } = session;
  const practice = mode === 'practice';
  if (stage === 'done') {
    const closest = nextDue(now);
    const due = dueCards(allCards, state.cards, now).length;
    return `<div class="session"><section class="panel empty">
      <span class="stat-icon empty-icon tone-lime">${icon('check')}</span><h2>Тренировка завершена</h2>
      <p class="muted">Ответов — ${session.answered}.${session.started ? ' Новых карточек — ' + session.started + '.' : ''}${session.skipped ? ' Пропущено — ' + session.skipped + '.' : ''}</p>
      ${practice ? '<p class="muted">Расписание не изменилось.</p>' : due ? '<p class="muted">Ещё к повторению — ' + due + '.</p>' : closest ? '<p class="muted">Ближайшее повторение — ' + nextFormatter.format(closest) + '.</p>' : ''}
      <div class="lesson-actions">${due && !practice ? link('К повторению', 'review') : ''}${link('Готово', origin, due && !practice ? 'light' : '')}</div>
    </section></div>`;
  }
  const c = items[index].card;
  const completed = session.answered + session.skipped;
  const lesson = lessonById.get(c.lessonId);
  return `<div class="session"><div class="session-header">
    <div class="session-meta"><a class="back" href="#${origin}">${icon('close')} Выйти</a><span>${stage === 'intro' ? 'Знакомство с карточками' : (completed + 1) + ' из ' + session.total}</span></div>
    ${bar(completed, session.total, 'Прогресс тренировки')}
  </div>
  <section class="panel session-card" aria-label="Текущая карточка">
    <header>${pill(c.level, levels[c.level].color)}<span class="muted">${lesson.title}</span></header>
    ${stage === 'intro' ? introCard(c) : stage === 'answer' ? shownAnswer(c) : promptCard(c)}
  </section>
  ${stage === 'answer' ? (practice ? `<div class="lesson-actions" style="justify-content:center">${button('Следующая карточка', 'next-practice')}</div>` : ratings(c, now)) : ''}
  </div>`;
}

function model(c, variants = false) {
  return `<div class="answer-item"><div class="answer-title"><h3 lang="en">${esc(c.answers[0])}</h3>${aud(c.id)}</div>
    ${variants && c.answers.length > 1 ? `<p class="muted alternate">Также подходит · <span lang="en">${c.answers.slice(1).map(esc).join(' · ')}</span></p>` : ''}
  </div><p class="example"><span lang="en">${esc(c.example)}</span>${aud(c.id, 'example')}</p><p class="muted">${esc(c.translation)}</p>`;
}

function introCard(c) {
  return `<p class="eyebrow">Новая карточка</p><h2 class="session-prompt">${esc(c.prompt)}</h2>${model(c)}
    <div class="lesson-actions" style="justify-content:center">${button('Дальше', 'next-intro')}</div>`;
}

function promptCard(c) {
  const cloze = c.prompt.includes('___');
  const letter = c.lessonId === 'alphabet';
  return `<p class="eyebrow">${cloze ? 'Заполните пропуск' : letter ? 'Назовите букву' : 'Как это по-английски?'}</p>
    <h2 class="session-prompt" id="prompt">${esc(c.prompt)}</h2><form class="response" id="response">
    <input type="text" name="answer" aria-label="Ответ на английском" aria-describedby="prompt" placeholder="Ваш ответ" lang="en" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="250">
    <button type="submit" class="btn">Проверить</button></form>
    <button type="button" class="text-link reveal-action" data-action="reveal">Показать ответ</button>`;
}

function shownAnswer(c) {
  const typed = normalize(session.typed);
  const correct = typed && c.answers.some(value => normalize(value) === typed);
  return `<p class="eyebrow">Ответ</p><h2 class="session-prompt" tabindex="-1">${esc(c.prompt)}</h2>
    ${model(c, true)}
    ${typed ? `<p class="feedback${correct ? ' correct' : ''}" role="status">${correct ? 'Совпало!' : 'Ваш вариант · ' + esc(session.typed) + '. Сравните его с образцом.'}</p>` : ''}`;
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
  if (session?.stage !== 'answer' || session.mode === 'practice' || ![1, 2, 3, 4].includes(rating)) return;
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

function playSpeech(id, part) {
  const card = cardById.get(id);
  if (!card || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    tell('Озвучка недоступна в этом браузере.');
    return;
  }
  const synthesis = window.speechSynthesis;
  const spoken = part === 'example' ? card.example :
    card.lessonId === 'alphabet' ? 'The letter ' + card.speech + '.' : card.speech;
  const utterance = new SpeechSynthesisUtterance(spoken);
  const accent = state.settings.accent;
  utterance.lang = accent;
  utterance.rate = card.level === 'A0' ? 0.84 : 0.92;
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
  const [page, id] = route();
  const now = new Date();
  renderedMinute = Math.floor(+now / 60000);
  const due = dueCards(allCards, state.cards, now);
  updateNavigation(page, due.length, now);
  switch (page) {
    case 'course': main.innerHTML = catalog(Object.hasOwn(levels, id) ? id : ''); break;
    case 'lesson': main.innerHTML = lessonPage(id, now); break;
    case 'review': main.innerHTML = reviewPage(now, due); break;
    case 'progress': main.innerHTML = progressPage(now, due); break;
    case 'settings': main.innerHTML = settingsPage(); break;
    case 'method': main.innerHTML = methodPage(); break;
    case 'session': main.innerHTML = sessionPage(now); break;
    default: main.innerHTML = dashboard(now, due);
  }
}

main.addEventListener('click', event => {
  const action = event.target.closest('button');
  if (!action) return;
  if (action.dataset.audio) {
    playSpeech(action.dataset.audio, action.dataset.part);
    return;
  }
  const now = new Date();
  switch (action.dataset.action) {
    case 'start': start(action.dataset.mode, action.dataset.id); break;
    case 'next-intro':
      if (session?.stage !== 'intro') return;
      advance(now);
      renderSessionStep();
      break;
    case 'reveal': reveal(main.querySelector('input')?.value || ''); break;
    case 'grade': grade(Number(action.dataset.value)); break;
    case 'next-practice':
      if (session?.stage !== 'answer' || session.mode !== 'practice') return;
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
  readLatest();
  state.settings[setting] = setting === 'dailyLimit' ? Number(event.target.value) : event.target.value;
  persist();
  if (!storageUnavailable) tell('Настройки сохранены.');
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
  if (['today', 'review', 'lesson', 'progress'].includes(page) && Math.floor(Date.now() / 60000) !== renderedMinute &&
    !document.activeElement?.matches('a, button, input, select')) render();
}

setInterval(refreshTime, 15000);
window.addEventListener('focus', refreshTime);
render();
