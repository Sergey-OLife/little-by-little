import { foundationSlice } from './data/foundation-spoken-1k.mjs';
import { foundationDialogues } from './data/foundation-dialogues.mjs';
import { reviewChoices, Rating, intervalText } from './schedule.mjs';

const KEY = 'little-by-little:foundation:v1';
let saved = { mode: 'remember', idx: 0, answers: {}, dopen: null, cards: {} };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (!saved.cards) saved.cards = {};

const $ = s => document.querySelector(s);
let revealed = false;
let lastInterval = null;

function persist() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} }
const fmtMs = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function audioButton(ref, label) {
  return `<button type="button" class="audio" data-audio="${ref}" aria-label="${label}">🔊</button>`;
}

function dialogueList() {
  const card = $('#card');
  $('#progress').textContent = `Диалогов: ${foundationDialogues.length} · ${foundationDialogues.reduce((s, d) => s + d.cues.length, 0)} реплик`;
  card.innerHTML = `<h2>Развитие слуха</h2><p class="muted">Слушайте диалог и следите за текстом. Нажмите на реплику — плеер перейдёт к ней.</p>` +
    foundationDialogues.map(d => `<button type="button" class="dlg-item tab" data-dlg="${d.n}" style="display:block;width:100%;text-align:left;margin-bottom:6px">${d.n}. ${d.title} <span class="muted">· ${d.cues.length} реплик · ${fmtMs(d.durationMs)}</span></button>`).join('');
  card.querySelectorAll('button[data-dlg]').forEach(b => b.onclick = () => { saved.dopen = +b.dataset.dlg; render(); });
}

function dialogueView() {
  const d = foundationDialogues.find(x => x.n === saved.dopen);
  if (!d) { saved.dopen = null; return dialogueList(); }
  const card = $('#card');
  $('#progress').textContent = `Диалог ${d.n} из ${foundationDialogues.length} · ${d.cues.length} реплик`;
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

function render() {
  const card = $('#card');
  document.querySelectorAll('.tab[data-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === saved.mode)));
  if (saved.mode === 'listen') {
    if (saved.dopen) dialogueView(); else dialogueList();
    return;
  }
  const item = foundationSlice[saved.idx];
  $('#progress').textContent = `Слово ${Math.min(saved.idx + 1, foundationSlice.length)} из ${foundationSlice.length} · оценено: ${Object.keys(saved.answers).length}`;
  if (!item) {
    card.innerHTML = `<h2>Срез пройден</h2><p class="muted">Оценено ${Object.keys(saved.answers).length} из ${foundationSlice.length}. Начните заново, чтобы повторить.</p><div class="actions"><button type="button" class="btn primary" id="restart">Начать заново</button></div>`;
    return;
  }
  const isRemember = saved.mode === 'remember';
  const prompt = isRemember ? item.word : item.translation;
  const hintHtml = revealed ? `<div class="hint">${item.hint || ''}</div>` : '';
  const answer = revealed ? `
    <div class="answer">
      ${item.image ? `<img class="illus" src="${item.image}" alt="">` : ''}
      ${isRemember
        ? `<div class="prompt">${item.translation}${audioButton(item.audioWord, 'Слово')}</div>`
        : `<div class="prompt">${item.word} <span class="ipa">${item.ipa || ''}</span>${audioButton(item.audioWord, 'Слово')}</div>`}
      ${isRemember ? '' : `<div class="hint">${item.translation} ${item.hint || ''}</div>`}
      <p class="example">${item.example}${audioButton(item.audioExample, 'Пример')}</p>
      <p class="exru">${item.exampleRu}</p>
      ${item.explanation ? `<p class="explain"><strong>Пояснение.</strong> ${item.explanation}</p>` : ''}
      ${item.ipaExample ? `<div class="ipa">${item.ipaExample}</div>` : ''}
      <div class="actions">
        <button type="button" class="btn secondary" id="again">Не помню</button>
        <button type="button" class="btn primary" id="known">Помню</button>
      </div>
    </div>` : `
    <div class="actions">
      <button type="button" class="btn primary" id="show">Показать ответ</button>
    </div>`;

  card.innerHTML = `
    ${lastInterval ? `<p class="ivl"><strong>${lastInterval.word}</strong> — «${lastInterval.label}»: следующее повторение ${lastInterval.text}.</p>` : ''}
    <div class="prompt">${prompt}</div>
    ${isRemember ? `<div class="ipa">${item.ipa || ''}${audioButton(item.audioWord, 'Слово')}</div>` : ''}
    ${!isRemember ? `<div class="hint">${item.hint || ''}</div>` : ''}
    ${hintHtml}
    ${answer}`;

  lastInterval = null;
  card.querySelectorAll('button[data-audio]').forEach(b => b.addEventListener('click', () => {
    const a = new Audio(b.dataset.audio); a.play().catch(() => {});
  }));
  const show = $('#show');
  if (show) show.onclick = () => { revealed = true; render(); };
  const grade = (value) => {
    saved.answers[item.id] = value;
    const now = new Date();
    const rating = value === 'known' ? Rating.Good : Rating.Again;
    const next = reviewChoices(saved.cards[item.id], now)[rating].card;
    saved.cards[item.id] = next;
    lastInterval = { word: item.word, label: value === 'known' ? 'Помню' : 'Не помню', text: intervalText(now, next.due) };
    saved.idx += 1;
    revealed = false;
    persist(); render();
  };
  const again = $('#again'); if (again) again.onclick = () => grade('again');
  const known = $('#known'); if (known) known.onclick = () => grade('known');
  const restart = $('#restart'); if (restart) restart.onclick = () => { saved.idx = 0; saved.answers = {}; saved.cards = {}; lastInterval = null; revealed = false; persist(); render(); };
}

document.querySelectorAll('.tab[data-mode]').forEach(b => b.addEventListener('click', () => {
  saved.mode = b.dataset.mode; revealed = false; saved.dopen = null; persist(); render();
}));
render();
