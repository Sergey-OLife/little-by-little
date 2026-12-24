import { foundationSlice } from './data/foundation-spoken-1k.mjs?v=20261224b';
import { foundationDialogues } from './data/foundation-dialogues.mjs';
import { reviewChoices, Rating, intervalText, dayKey, retrievability } from './schedule.mjs';
import { foundationMethod } from './data/foundation-method.mjs';

const KEY = 'little-by-little:foundation:v1';
const NEW_PER_DAY = 12;
let saved = { mode: 'remember', idx: 0, answers: {}, dopen: null, cards: { remember: {}, active: {} }, days: {} };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}

// Миграция: раньше FSRS-состояние было одним плоским объектом и общим для обеих колод.
if (!saved.cards || typeof saved.cards !== 'object' || Array.isArray(saved.cards)) saved.cards = {};
if (!saved.cards.remember && !saved.cards.active) {
  const legacy = saved.cards;
  saved.cards = { remember: {}, active: {} };
  for (const [k, v] of Object.entries(legacy)) if (k.startsWith('foundation-') && v && typeof v === 'object') saved.cards.remember[k] = v;
}
if (!saved.cards.remember) saved.cards.remember = {};
if (!saved.cards.active) saved.cards.active = {};
if (!saved.days || typeof saved.days !== 'object') saved.days = {};
if (!saved.excluded || typeof saved.excluded !== 'object') saved.excluded = { remember: {}, active: {} };
if (!saved.excluded.remember) saved.excluded.remember = {};
if (!saved.excluded.active) saved.excluded.active = {};
if (!saved.settings || typeof saved.settings !== 'object') saved.settings = {};
if (typeof saved.settings.autoPlay !== 'boolean') saved.settings.autoPlay = true;
if (!Number.isFinite(saved.settings.newPerDay)) saved.settings.newPerDay = NEW_PER_DAY;
saved.settings.newPerDay = Math.min(30, Math.max(10, Math.round(saved.settings.newPerDay)));

const $ = s => document.querySelector(s);
let revealed = false;
let lastInterval = null;
let fsDir = null;
let fsTimer = null;
let wakeTimer = null;
let countdownTimer = null;
let screen = 'home';
let currentId = null;

function persist() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} if (fsDir) { clearTimeout(fsTimer); fsTimer = setTimeout(() => { fsWrite(); }, 250); } }
const fmtMs = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function daysWord(n) {
  n = Math.max(1, Math.round(n) || 1);
  const a = n % 10, b = n % 100;
  const w = a === 1 && b !== 11 ? 'день' : (a >= 2 && a <= 4 && (b < 12 || b > 14)) ? 'дня' : 'дней';
  return n + ' ' + w;
}

// Миграция 22.12.2026: старые сроки Review переводим на дневную границу 00:00.
{
  let changed = false;
  for (const m of ['remember', 'active']) {
    for (const c of Object.values(saved.cards[m] || {})) {
      if (!c || c.state !== 2 || c.touch || !c.due) continue;
      const d = new Date(c.due);
      if (d.getHours() || d.getMinutes() || d.getSeconds() || d.getMilliseconds()) {
        d.setHours(0, 0, 0, 0);
        c.due = d.toISOString();
        changed = true;
      }
    }
  }
  if (changed) persist();
}

function audioButton(ref, label) {
  return `<button type="button" class="audio" data-audio="${ref}" aria-label="${label}">🔊</button>`;
}

function dayEntry(now) {
  const k = dayKey(now);
  if (!saved.days[k]) saved.days[k] = { remember: 0, active: 0 };
  return saved.days[k];
}

function rollTouchForNewDay(now) {
  let changed = false;
  const today = dayKey(now);
  for (const m of ['remember', 'active']) {
    const cc = saved.cards[m] || {};
    for (const c of Object.values(cc)) {
      if (c && c.touch && c.last_review && dayKey(new Date(c.last_review)) !== today) {
        if (c.touch !== 1) { c.touch = 1; changed = true; }
        if (c.carryDay !== today) { c.carryDay = today; changed = true; }
      }
    }
  }
  if (changed) persist();
}

function buildSchedule(mode, now) {
  const store = saved.cards[mode] || {};
  const today = dayKey(now);
  const dueAll = foundationSlice
    .filter(x => store[x.id] && new Date(store[x.id].due).getTime() <= +now)
    .sort((a, b) => new Date(store[a.id].due) - new Date(store[b.id].due));
  // Незавершённое вчера «новое» сегодня заменяет новое слово, а не идёт в повторения.
  const carried = dueAll.filter(x => store[x.id].carryDay === today);
  const due = dueAll.filter(x => store[x.id].carryDay !== today);
  const carriedCount = Object.values(store).filter(c => c && c.carryDay === today).length;
  const introducedRaw = ((saved.days[today] || {})[mode] || 0) + carriedCount;
  const limit = saved.settings.newPerDay;
  const allowance = Math.max(0, limit - introducedRaw);
  const introduced = Math.min(limit, introducedRaw);
  const ex = saved.excluded[mode] || {};
  const fresh = foundationSlice.filter(x => !store[x.id] && !ex[x.id]).slice(0, allowance);
  return { due, carried, fresh, queue: [...due, ...carried, ...fresh], introduced, allowance, limit };
}


function escHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function richLines(text) {
  const out = [];
  for (const raw of String(text).split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('•')) {
      const body = line.replace(/^•\s*/, '');
      const i = body.indexOf(' — ');
      if (i >= 0) out.push('<div class="xp"><span class="xp-en">' + escHtml(body.slice(0, i)) + '</span><span class="xp-ru">' + escHtml(body.slice(i + 3)) + '</span></div>');
      else out.push('<div class="xp"><span class="xp-en">' + escHtml(body) + '</span></div>');
    } else if (/^Конструкция\s*:/i.test(line)) {
      out.push('<p class="xcon">' + escHtml(line) + '</p>');
    } else if (/^Ловушка\s*:/i.test(line)) {
      out.push('<p class="utrap">' + escHtml(line) + '</p>');
    } else {
      out.push('<p>' + escHtml(line) + '</p>');
    }
  }
  return out.join('');
}

function explanationHtml(text, skipDef = false) {
  const lines = String(text).split(/\n+/).map(s => s.trim()).filter(Boolean);
  const out = [];
  const exs = [];
  let defDone = !!skipDef;
  const flush = () => { if (exs.length) { out.push('<div class="e-exs">' + exs.join('') + '</div>'); exs.length = 0; } };
  for (const line of lines) {
    if (line.startsWith('•')) {
      const body = line.replace(/^•\s*/, '');
      const i = body.indexOf(' — ');
      exs.push('<span class="e-ex">' + '<strong class="e-ex-en">' + escHtml(i >= 0 ? body.slice(0, i) : body) + '</strong>' + (i >= 0 ? ' <span class="e-ex-sep">—</span> <span class="e-ex-ru">' + escHtml(body.slice(i + 3)) + '</span>' : '') + '</span>');
      continue;
    }
    flush();
    if (/^Конструкция\s*:/.test(line)) {
      out.push('<div class="u-con"><span class="u-label">Конструкция:</span> ' + escHtml(line.replace(/^Конструкция\s*:\s*/, '')) + '</div>');
    } else if (!defDone) {
      defDone = true;
      const i = line.indexOf(' — ');
      out.push(i >= 0 ? '<p class="e-def"><strong>' + escHtml(line.slice(0, i)) + '</strong> — ' + escHtml(line.slice(i + 3)) + '</p>' : '<p class="e-def"><strong>' + escHtml(line) + '</strong></p>');
    } else if (/[\u0400-\u04FF]/.test(line)) {
      out.push('<p class="e-note">' + escHtml(line) + '</p>');
    } else {
      out.push('<p class="e-en">' + escHtml(line) + '</p>');
    }
  }
  flush();
  return '<div class="expl">' + out.join('') + '</div>';
}
function usageHtml(text) {
  const out = [];
  for (const raw of String(text).split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('•')) {
      const body = line.replace(/^•\s*/, '');
      const i = body.indexOf(' — ');
      const en = i >= 0 ? body.slice(0, i) : body;
      const note = i >= 0 ? body.slice(i + 3) : '';
      out.push('<div class="u-row"><div class="u-en">' + escHtml(en) + '</div><div class="u-note">' + escHtml(note) + '</div></div>');
    } else if (/^Ловушка\s*:/.test(line)) {
      out.push('<div class="u-trap"><span class="u-label">Ловушка:</span> ' + escHtml(line.replace(/^Ловушка\s*:\s*/, '')) + '</div>');
    } else if (/^Конструкция\s*:/.test(line)) {
      out.push('<div class="u-con"><span class="u-label">Конструкция:</span> ' + escHtml(line.replace(/^Конструкция\s*:\s*/, '')) + '</div>');
    } else {
      const i = line.indexOf(' — ');
      if (i >= 0) out.push('<div class="u-row u-lead"><div class="u-en">' + escHtml(line.slice(0, i)) + '</div><div class="u-note">' + escHtml(line.slice(i + 3)) + '</div></div>');
      else out.push('<p class="u-lead">' + escHtml(line) + '</p>');
    }
  }
  return '<div class="usage">' + out.join('') + '</div>';
}
function dialogueList() {
  const card = $('#card');
  $('#today-progress').textContent = `Диалогов: ${foundationDialogues.length} · ${foundationDialogues.reduce((s, d) => s + d.cues.length, 0)} реплик`;
  card.innerHTML = `<h2>Развитие слуха</h2><p class="muted">Слушайте диалог и следите за текстом. Нажмите на реплику — плеер перейдёт к ней.</p>` +
    foundationDialogues.map(d => `<button type="button" class="dlg-item tab" data-dlg="${d.n}" style="display:block;width:100%;text-align:left;margin-bottom:6px">${d.n}. ${d.title} <span class="muted">· ${d.cues.length} реплик · ${fmtMs(d.durationMs)}</span></button>`).join('');
  card.querySelectorAll('button[data-dlg]').forEach(b => b.onclick = () => { saved.dopen = +b.dataset.dlg; render(); });
}

function dialogueView() {
  const d = foundationDialogues.find(x => x.n === saved.dopen);
  if (!d) { saved.dopen = null; return dialogueList(); }
  const card = $('#card');
  $('#today-progress').textContent = `Диалог ${d.n} из ${foundationDialogues.length} · ${d.cues.length} реплик`;
  card.innerHTML = `<button type="button" class="tab" id="dlg-back">← Все диалоги</button>
    <h2 style="margin-top:12px">${d.n}. ${d.title}</h2>
    <audio id="dlg-audio" controls preload="metadata" src="${d.audio}" style="width:100%"></audio>
    <p class="muted"><label><input type="checkbox" id="show-ru"> показать перевод</label></p>
    <ol class="cues" style="padding-left:0;list-style:none">${d.cues.map((c, i) => `<li data-i="${i}" data-s="${c.s}" style="cursor:pointer;padding:6px 0;border-bottom:1px solid #eef1ee"><span class="cue-time muted" style="font-size:13px">${fmtMs(c.s)}</span> <span class="cue-en">${c.en}</span><span class="cue-ru muted" hidden> — ${c.ru}</span></li>`).join('')}</ol>`;
  const audio = $('#dlg-audio');
  $('#dlg-back').onclick = () => { saved.dopen = null; render(); };
  $('#show-ru').onchange = e => card.querySelectorAll('.cue-ru').forEach(x => x.hidden = !e.target.checked);
  card.querySelectorAll('li[data-s]').forEach(li => li.onclick = () => { audio.currentTime = +li.dataset.s / 1000; audio.play().catch(() => {}); });
}

function restartButton() {
  const btn = $('#restart');
  if (btn) btn.onclick = () => { saved.cards = { remember: {}, active: {} }; saved.excluded = { remember: {}, active: {} }; saved.days = {}; saved.answers = {}; saved.idx = 0; lastInterval = null; revealed = false; currentId = null; persist(); render(); };
}

function statsHtml(mode) {
  const store = saved.cards[mode] || {};
  const ids = Object.keys(store);
  const title = mode === 'remember' ? 'Слова Запомнить' : 'Слова в Актив';
  if (!ids.length) return `<section class="stat-block"><h3>${title}</h3><p class="muted">Пока нет оценённых слов.</p></section>`;
  const now = new Date();
  const states = { 1: 0, 2: 0, 3: 0 };
  let sSum = 0, dSum = 0, rSum = 0, reps = 0, lapses = 0;
  for (const id of ids) {
    const c = store[id];
    states[c.state] = (states[c.state] || 0) + 1;
    sSum += c.stability || 0;
    dSum += c.difficulty || 0;
    rSum += retrievability(c, now);
    reps += c.reps || 0;
    lapses += c.lapses || 0;
  }
  const n = ids.length;
  const top = ids.slice().sort((a, b) => (store[b].difficulty || 0) - (store[a].difficulty || 0)).slice(0, 5)
    .map(id => { const w = (foundationSlice.find(x => x.id === id) || {}).word || id; return `${w} — D ${(store[id].difficulty || 0).toFixed(1)}`; }).join(' · ');
  return `<section class="stat-block">
    <h3>${title}</h3>
    <div class="stat-grid">
      <div class="stat-cell"><strong>${n}</strong><span>оценено из ${foundationSlice.length}</span></div>
      <div class="stat-cell"><strong>${(sSum / n).toFixed(1)}</strong><span>средняя S, дней</span></div>
      <div class="stat-cell"><strong>${(dSum / n).toFixed(1)}</strong><span>средняя D</span></div>
      <div class="stat-cell"><strong>${Math.round(rSum / n * 100)}%</strong><span>средняя R сейчас</span></div>
    </div>
    <p class="muted">Учу: ${states[1] || 0} · На повторении: ${states[2] || 0} · Переучиваю: ${states[3] || 0} · Повторов: ${reps} · Срывов: ${lapses}</p>
    ${top ? `<p class="stat-top"><strong>Самые трудные:</strong> ${top}</p>` : ''}
  </section>`;
}

function statsView() {
  const card = $('#card');
  $('#today-progress').textContent = 'Статистика';
  const stamp = new Date().toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  card.innerHTML = `<h2>Статистика</h2>
    ${statsHtml('remember')}
    ${statsHtml('active')}
    <p class="stat-note">S — устойчивость памяти: чем больше, тем дольше помнишь. D — сложность (1–10). R — вероятность вспомнить сейчас по модели FSRS. Данные на ${stamp}.</p>`;
}

function methodView() {
  const card = $('#card');
  $('#today-progress').textContent = 'Методика';
  card.innerHTML = `<h2>Методика</h2>
    <p class="muted">Как осваивать систему — кратко, по шагам. По справочнику SolloEnglish «Как осваивать систему».</p>
    <div class="method-list">
      ${foundationMethod.map(s => `<details class="mspoiler"><summary>${s.title}</summary><div class="mbody">${s.html}</div></details>`).join('')}
    </div>`;
  const ms = [...card.querySelectorAll('details.mspoiler')];
  for (const d of ms) d.addEventListener('toggle', () => {
    if (!d.open) return;
    for (const o of ms) if (o !== d && o.open) o.open = false;
  });
}

function render() {
  const card = $('#card');
  const homeView = document.getElementById('home-view');
  const studyView = document.getElementById('study-view');
  document.querySelectorAll('.tab[data-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === saved.mode)));
  const limitRow = document.getElementById('new-limit-row');
  if (limitRow) limitRow.hidden = saved.mode === 'listen';
  const autoplayToggle = document.getElementById('autoplay-toggle');
if (autoplayToggle) autoplayToggle.addEventListener('change', () => {
  saved.settings.autoPlay = autoplayToggle.checked;
  persist();
});
const limitSel = document.getElementById('new-limit');
  if (limitSel) limitSel.value = String(saved.settings.newPerDay);
  const apT = document.getElementById('autoplay-toggle');
  if (apT) apT.checked = saved.settings.autoPlay !== false;
  if (wakeTimer) { clearTimeout(wakeTimer); wakeTimer = null; }
  if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
  if (homeView) homeView.hidden = screen !== 'home';
  if (studyView) studyView.hidden = screen === 'home';
  { const wc = document.getElementById('card'); if (wc) wc.classList.toggle('wordcard', screen === 'study' && saved.mode !== 'listen'); }
  { const sk = document.getElementById('study-kind'); if (sk) { sk.textContent = ''; delete sk.dataset.kind; } }
  rollTouchForNewDay(new Date());
  if (screen === 'home') {
    const mode = saved.mode;
    if (mode === 'listen') {
      $('#home-stats').textContent = `Диалогов: ${foundationDialogues.length} · ${foundationDialogues.reduce((s, d) => s + d.cues.length, 0)} реплик`;
      $('#start-study').textContent = 'К диалогам';
    } else {
      const nw = new Date();
      const sh = buildSchedule(mode, nw);
      const gr = Object.keys(saved.cards[mode]).length;
      $('#home-stats').textContent = `К повторению: ${sh.due.length} · Новых сегодня: ${sh.introduced}/${sh.limit} · Оценено: ${gr} из ${foundationSlice.length} · Исключено: ${Object.keys(saved.excluded[mode] || {}).length}`;
      $('#start-study').textContent = 'Начать занятие';
    }
    return;
  }
  if (screen === 'stats') { statsView(); return; }
  if (screen === 'method') { methodView(); return; }
  if (saved.mode === 'listen') {
    if (saved.dopen) dialogueView(); else dialogueList();
    return;
  }

  const now = new Date();
  const mode = saved.mode;
  const store = saved.cards[mode];
  const sch = buildSchedule(mode, now);
  let item = sch.queue[0];
  if (currentId) {
    const cur = foundationSlice.find(x => x.id === currentId);
    if (cur) item = cur; else currentId = null;
  }
  if (item && !currentId) currentId = item.id;
  const graded = Object.keys(store).length;
  {
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const todayKey = dayKey(now);
    const remainingIds = Object.keys(store).filter(id => new Date(store[id].due).getTime() < dayEnd && store[id].carryDay !== todayKey);
    const repsToday = ((saved.days[todayKey] || {}).reps || []).filter(id => !store[id] || store[id].carryDay !== todayKey);
    const totalToday = new Set([...repsToday, ...remainingIds]).size;
    $('#today-progress').textContent = `Сегодня: новых ${sch.introduced} из ${sch.limit} · к повторению ${remainingIds.length} из ${totalToday}`;
    const cd = document.getElementById('countdown');
    if (cd) {
      const tickCd = () => {
        const el = document.getElementById('countdown');
        if (!el) return;
        const t = Date.now();
        const fut = Object.values(saved.cards[saved.mode] || {}).map(c => +new Date(c.due)).filter(v => v > t);
        if (!fut.length) { el.textContent = ''; return; }
        const s = Math.ceil((Math.min(...fut) - t) / 1000);
        const h = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
        const pad = n => String(n).padStart(2, '0');
        el.textContent = '· следующее через ' + (h ? h + ':' + pad(mm) + ':' + pad(ss) : pad(mm) + ':' + pad(ss));
      };
      tickCd();
      countdownTimer = setInterval(tickCd, 1000);
    }
  }

  if (!item) {
    {
      const fut = Math.min(...Object.values(store).map(c => +new Date(c.due)).filter(v => v > +now));
      if (Number.isFinite(fut)) {
        wakeTimer = setTimeout(() => render(), Math.min(Math.max(500, fut - Date.now() + 150), 6 * 60 * 60 * 1000));
      }
    }
    if (graded >= foundationSlice.length) {
      card.innerHTML = `<h2>Срез пройден</h2><p class="muted">Оценено ${graded} из ${foundationSlice.length}. Начните заново, чтобы повторить.</p><div class="actions"><button type="button" class="btn primary" id="restart">Начать заново</button></div>`;
    } else {
      const times = foundationSlice.filter(x => store[x.id]).map(x => new Date(store[x.id].due).getTime()).filter(t => t > +now).sort((a, b) => a - b);
      const when = times.length ? intervalText(now, new Date(times[0])) : '…';
      card.innerHTML = `<h2>На сегодня всё</h2><p class="muted">Новых слов в день — ${sch.limit}. Следующее повторение: ${when}.</p><div class="actions"><button type="button" class="btn primary" id="restart">Начать заново</button></div>`;
    }
    restartButton();
    return;
  }

  const isRemember = mode === 'remember';
  const isNew = !store[item.id];
  const touchNow = store[item.id]?.touch || 0;
  {
    const ke = document.getElementById('study-kind');
    if (ke) {
      const st = store[item.id];
      if (isNew) { ke.textContent = 'Новое слово'; ke.dataset.kind = 'new'; }
      else if (touchNow) { ke.textContent = `Повтор · ${touchNow} из 3`; ke.dataset.kind = 'step'; }
      else if (st.state === 3) { ke.textContent = 'Повтор после «Не помню»'; ke.dataset.kind = 'review'; }
      else { ke.textContent = `Повтор · ${daysWord(st.scheduled_days || 1)}`; ke.dataset.kind = 'review'; }
    }
  }
  const knownLabel = touchNow ? `Помню · ${touchNow} из 3` : 'Помню';
  const prompt = isRemember ? item.word : item.translation;
  const explLines = item.explanation ? String(item.explanation).split(/\n+/).map(s => s.trim()).filter(Boolean) : [];
  const explDef = explLines[0] || '';
  const explRest = explLines.slice(1).join('\n');
  const defI = explDef.indexOf(' — ');
  const defRaw = defI >= 0 ? explDef.slice(defI + 3) : explDef;
  const defHtml = escHtml(defRaw ? defRaw[0].toUpperCase() + defRaw.slice(1) : defRaw);
  const spItems = [
    ['tr', 'Перевод примера', `<div class="spoiler-body ex-ru">${item.exampleRu}</div>`],
    item.explanation && !isRemember ? ['ex', 'Пояснение', `<div class="spoiler-body">${explanationHtml(item.explanation)}</div>`] : null,
    item.usage ? ['us', 'Использование', `<div class="spoiler-body">${usageHtml(item.usage)}</div>`] : null,
  ].filter(Boolean);
  const spButtons = spItems.map(([k, label]) => `<button type="button" class="spoiler-btn" data-sp="${k}" aria-expanded="false">${label}</button>`).join('');
  const spPanels = spItems.map(([k, , body]) => `<div class="spoiler-panel" data-sp="${k}" hidden>${body}</div>`).join('');
  const answer = revealed ? `
    <div class="answer">
      ${isRemember ? `<div class="prompt">${item.translation}</div>` : ''}
      <div class="exblock">
        <div class="ex-en">${item.example}${audioButton(item.audioExample, 'Пример')}</div>
        ${item.ipaExample ? `<div class="ex-ipa">${item.ipaExample}</div>` : ''}
      </div>
      ${spPanels}
      <div class="spoiler-row" role="group" aria-label="Разбор примера">${spButtons}</div>
      <div class="actions">
        ${isNew
          ? `<button type="button" class="btn primary" id="remembered">Запомнил</button>
             <button type="button" class="btn secondary" id="know">Знаю</button>
             <button type="button" class="btn secondary" id="exclude">Исключить</button>`
          : `<button type="button" class="btn secondary" id="again">Не помню</button>
             <button type="button" class="btn primary" id="known">${knownLabel}</button>`}
      </div>
    </div>` : `
    <div class="actions">
      <button type="button" class="btn primary" id="show">Показать ответ</button>
    </div>`;

  card.innerHTML = `
    ${revealed && item.image ? `<img class="illus" src="${item.image}" alt="">` : ''}
    ${revealed
      ? (isRemember
        ? `<div class="wordline"><button type="button" class="wordbtn" id="wordbtn" aria-expanded="false" aria-controls="wordinfo"><span class="prompt">${item.word}</span><span class="ipa">${item.ipa || ''}</span></button>${audioButton(item.audioWord, 'Слово')}</div><div class="wordinfo" id="wordinfo" hidden><p class="worddef">${defHtml}</p>${explanationHtml(explRest, true)}</div>`
        : `<div class="prompt">${item.word} <span class="ipa">${item.ipa || ''}</span>${audioButton(item.audioWord, 'Слово')}</div><div class="hint">${item.translation} ${item.hint || ''}</div>`)
      : (isRemember
        ? `<div class="wordline"><span class="prompt">${item.word}</span>${audioButton(item.audioWord, 'Слово')}</div>`
        : `<div class="prompt">${prompt}</div><div class="hint">${item.hint || ''}</div>`)}
    ${!revealed ? `<details class="spoiler"><summary>Пример</summary><div class="spoiler-body"><div class="ex-en">${item.example}${audioButton(item.audioExample, 'Пример')}</div></div></details>` : ''}
    ${answer}`;

  lastInterval = null;
  {
    const wb = document.getElementById('wordbtn');
    const wi = document.getElementById('wordinfo');
    if (wb && wi) wb.addEventListener('click', () => {
      const open = wi.hidden;
      wi.hidden = !open;
      wb.setAttribute('aria-expanded', String(open));
      if (open) {
        for (const x of card.querySelectorAll('.spoiler-btn')) {
          x.setAttribute('aria-expanded', 'false');
          const p = card.querySelector('.spoiler-panel[data-sp="' + x.dataset.sp + '"]');
          if (p) p.hidden = true;
        }
      }
      const im = card.querySelector('.illus');
      if (im) {
        im.classList.remove('img-sliver');
        const ih = im.getBoundingClientRect().height;
        if (ih > 0 && ih < 40) im.classList.add('img-sliver');
      }
    });
  }
  {
    const spb = [...card.querySelectorAll('.spoiler-btn')];
    for (const b of spb) b.addEventListener('click', () => {
      const wasOpen = b.getAttribute('aria-expanded') === 'true';
      for (const x of spb) {
        x.setAttribute('aria-expanded', 'false');
        const p = card.querySelector('.spoiler-panel[data-sp="' + x.dataset.sp + '"]');
        if (p) p.hidden = true;
      }
      if (!wasOpen) {
        b.setAttribute('aria-expanded', 'true');
        const p = card.querySelector('.spoiler-panel[data-sp="' + b.dataset.sp + '"]');
        if (p) p.hidden = false;
      }
      const wi2 = document.getElementById('wordinfo');
      if (wi2) wi2.hidden = true;
      const wb2 = document.getElementById('wordbtn');
      if (wb2) wb2.setAttribute('aria-expanded', 'false');
      const im = card.querySelector('.illus');
      if (im) {
        im.classList.remove('img-sliver');
        const ih = im.getBoundingClientRect().height;
        if (ih > 0 && ih < 40) im.classList.add('img-sliver');
      }
    });
    const dsp = [...card.querySelectorAll('details.spoiler')];
    for (const d of dsp) d.addEventListener('toggle', () => {
      if (!d.open) return;
      for (const o of dsp) if (o !== d && o.open) o.open = false;
    });
  }
  card.querySelectorAll('button[data-audio]').forEach(b => b.addEventListener('click', () => {
    const a = new Audio(b.dataset.audio); a.play().catch(() => {});
  }));
  const show = $('#show');
  if (show) show.onclick = () => {
    revealed = true;
    render();
    if (saved.settings.autoPlay !== false) {
      const seq = [item.audioWord, item.audioExample].filter(Boolean);
      let k = 0;
      const next = () => {
        if (k >= seq.length) return;
        const a = new Audio(seq[k++]);
        a.addEventListener('ended', next, { once: true });
        a.play().catch(() => { next(); });
      };
      next();
    }
  };
  const grade = (value) => {
    const m = saved.mode;
    const st = saved.cards[m];
    const t = new Date();
    rollTouchForNewDay(t);
    if (value === 'exclude') {
      saved.excluded[m][item.id] = true;
      lastInterval = { word: item.word, label: 'Исключено', text: 'не планируется' };
      currentId = null;
      revealed = false;
      persist(); render();
      return;
    }
    const wasNew = !st[item.id];
    const carryToday = st[item.id]?.carryDay === dayKey(t);
    const touch = st[item.id]?.touch || 0;
    const rating = value === 'again' ? Rating.Again
      : value === 'know' ? Rating.Easy
      : value === 'remembered' ? Rating.Good
      : Rating.Good;
    let next = reviewChoices(st[item.id], t)[rating].card;
    if (value === 'know') { next.due = new Date(+t + 24 * 60 * 60 * 1000); next.scheduled_days = 1; delete next.touch; }
    else if (value === 'remembered') { next.touch = 1; next.due = new Date(+t + 60 * 1000); }
    else if (value === 'known' && touch === 1) { next.touch = 2; next.due = new Date(+t + 8 * 60 * 1000); }
    else if (value === 'known' && touch === 2) { next.touch = 3; next.due = new Date(+t + 19 * 60 * 1000); }
    else if (value === 'known' && touch === 3) { delete next.touch; next.due = new Date(+t + 24 * 60 * 60 * 1000); next.scheduled_days = 1; }
    else if (value === 'again' && touch > 0) { next.touch = 1; next.due = new Date(+t + 60 * 1000); }
    else if (touch > 0) { next.touch = touch; }
    // дневная граница: сроки от суток и дальше начинаются с 00:00 нужного дня (due date, как в Anki)
    if (+new Date(next.due) - +t > 12 * 60 * 60 * 1000) {
      const dd = new Date(next.due);
      dd.setHours(0, 0, 0, 0);
      next.due = dd;
    }
    st[item.id] = next;
    if (wasNew && (value === 'remembered' || value === 'know')) {
      const d = dayEntry(t);
      d[m] = (d[m] || 0) + 1;
    } else if (!wasNew && !carryToday) {
      const d = dayEntry(t);
      if (!Array.isArray(d.reps)) d.reps = [];
      if (!d.reps.includes(item.id)) d.reps.push(item.id);
    }
    saved.answers[item.id] = value;
    const labels = { again: 'Не помню', known: 'Помню', remembered: 'Запомнил', know: 'Знаю' };
    lastInterval = { word: item.word, label: labels[value] || value, text: intervalText(t, next.due).replace(/\.$/, '') };
    currentId = null;
    revealed = false;
    persist(); render();
  };
  const again = $('#again'); if (again) again.onclick = () => grade('again');
  const known = $('#known'); if (known) known.onclick = () => grade('known');
  const remembered = $('#remembered'); if (remembered) remembered.onclick = () => grade('remembered');
  const know = $('#know'); if (know) know.onclick = () => grade('know');
  const exclude = $('#exclude'); if (exclude) exclude.onclick = () => grade('exclude');
  restartButton();
}

document.querySelectorAll('.tab[data-mode]').forEach(b => b.addEventListener('click', () => {
  saved.mode = b.dataset.mode; revealed = false; saved.dopen = null; currentId = null; persist(); render();
}));
{
  const toHome = document.getElementById('to-home');
  if (toHome) toHome.addEventListener('click', () => { screen = 'home'; revealed = false; saved.dopen = null; persist(); render(); });
  const methodBtn = document.getElementById('open-method');
  if (methodBtn) methodBtn.addEventListener('click', () => { screen = 'method'; revealed = false; render(); });
  const statsBtn = document.getElementById('open-stats');
  if (statsBtn) statsBtn.addEventListener('click', () => { screen = 'stats'; revealed = false; render(); });
  const startBtn = document.getElementById('start-study');
  if (startBtn) startBtn.addEventListener('click', () => { screen = 'study'; revealed = false; render(); });
}
const limitSel = document.getElementById('new-limit');
if (limitSel) limitSel.addEventListener('change', () => {
  const v = Math.round(Number(limitSel.value));
  if (Number.isFinite(v)) saved.settings.newPerDay = Math.min(30, Math.max(10, v));
  persist(); render();
});
render();


// ---- Папка прогресса: File System Access API (Chrome/Edge на компьютере) ----
const FS_FILENAME = 'little-by-little-progress.json';

function fsStatus(msg) { const el = document.getElementById('folder-status'); if (el) el.textContent = msg; }

function idbOpen() {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no indexedDB'));
    const rq = indexedDB.open('little-by-little-fs', 1);
    rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains('h')) rq.result.createObjectStore('h'); };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
async function idbPut(key, value) { const db = await idbOpen(); await new Promise((res, rej) => { const tx = db.transaction('h', 'readwrite'); tx.objectStore('h').put(value, key); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }
async function idbGet(key) { const db = await idbOpen(); return new Promise((res, rej) => { const rq = db.transaction('h').objectStore('h').get(key); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); }); }

async function folderRead() {
  if (!fsDir) return false;
  try {
    const fh = await fsDir.getFileHandle(FS_FILENAME);
    const f = await fh.getFile();
    const text = await f.text();
    if (!text.trim()) return false;
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && data.cards) {
      Object.assign(saved, data);
      revealed = false;
      render();
      return true;
    }
  } catch (e) { /* файла ещё нет — не ошибка */ }
  return false;
}

async function fsWrite() {
  if (!fsDir) return;
  try {
    const fh = await fsDir.getFileHandle(FS_FILENAME, { create: true });
    const w = await fh.createWritable();
    await w.write(JSON.stringify(saved));
    await w.close();
  } catch (e) {}
}

async function enableFolder(dir) {
  fsDir = dir;
  try { await idbPut('dir', dir); } catch {}
  const loaded = await folderRead();
  if (!loaded) await fsWrite();
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
  fsStatus('Папка прогресса: ' + dir.name + ' / ' + FS_FILENAME + (loaded ? ' (загружен)' : ' (создан)'));
}

const fsPickBtn = document.getElementById('pick-folder');
if (fsPickBtn) fsPickBtn.addEventListener('click', async () => {
  try {
    let dir = fsDir;
    if (!dir) { try { dir = await idbGet('dir'); } catch {} }
    if (dir) {
      const perm = await dir.requestPermission({ mode: 'readwrite' });
      if (perm === 'granted') { await enableFolder(dir); return; }
    }
    if (!('showDirectoryPicker' in window)) { fsStatus('Выбор папки не поддерживается этим браузером — прогресс в localStorage'); return; }
    dir = await window.showDirectoryPicker({ mode: 'readwrite' });
    await enableFolder(dir);
  } catch (e) { /* отмена диалога */ }
});

(async () => {
  if (!('showDirectoryPicker' in window)) { fsStatus('Прогресс: в браузере (localStorage). Выбор папки — в Chrome/Edge на компьютере.'); return; }
  try {
    const h2 = await idbGet('dir');
    if (!h2) { fsStatus('Прогресс: в браузере (localStorage) · можно выбрать папку'); return; }
    const perm = await h2.queryPermission({ mode: 'readwrite' });
    if (perm === 'granted') await enableFolder(h2);
    else fsStatus('Папка прогресса сохранена — нажмите «Папка для прогресса…», чтобы разрешить');
  } catch (e) {}
})();
