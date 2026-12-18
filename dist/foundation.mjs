import { foundationSlice } from './data/foundation-spoken-1k.mjs';

const KEY = 'little-by-little:foundation:v1';
let saved = { mode: 'remember', idx: 0, answers: {} };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}

const $ = s => document.querySelector(s);
let revealed = false;

function persist() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} }

function audioButton(ref, label) {
  return `<button type="button" class="audio" data-audio="${ref}" aria-label="${label}">🔊</button>`;
}

function render() {
  const item = foundationSlice[saved.idx];
  const card = $('#card');
  document.querySelectorAll('.tab[data-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === saved.mode)));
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
    <div class="prompt">${prompt}</div>
    ${isRemember ? `<div class="ipa">${item.ipa || ''}${audioButton(item.audioWord, 'Слово')}</div>` : ''}
    ${!isRemember ? `<div class="hint">${item.hint || ''}</div>` : ''}
    ${hintHtml}
    ${answer}`;

  card.querySelectorAll('button[data-audio]').forEach(b => b.addEventListener('click', () => {
    const a = new Audio(b.dataset.audio); a.play().catch(() => {});
  }));
  const show = $('#show');
  if (show) show.onclick = () => { revealed = true; render(); };
  const grade = (value) => {
    saved.answers[item.id] = value;
    saved.idx += 1;
    revealed = false;
    persist(); render();
  };
  const again = $('#again'); if (again) again.onclick = () => grade('again');
  const known = $('#known'); if (known) known.onclick = () => grade('known');
  const restart = $('#restart'); if (restart) restart.onclick = () => { saved.idx = 0; saved.answers = {}; revealed = false; persist(); render(); };
}

document.querySelectorAll('.tab[data-mode]').forEach(b => b.addEventListener('click', () => {
  saved.mode = b.dataset.mode; revealed = false; persist(); render();
}));
render();
