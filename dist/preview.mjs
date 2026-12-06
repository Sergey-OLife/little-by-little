import { previewCards } from './data/preview-cards.mjs';

const list = document.getElementById('list');
const summary = document.getElementById('summary');
const esc = value => String(value ?? '').replace(/[&<>"]/gu, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));

summary.textContent = `${previewCards.length} карточек: уровни A1–B2, разные части речи. Нажми на фразу, чтобы увидеть перевод и разбор.`;

function render(card) {
  const chunks = card.collocations.map(item => `
    <li class="chunk">
      <p class="chunk-line"><span class="chunk-en">${esc(item.chunk)}</span>
        <span class="chunk-arrow">→</span> «${esc(item.translation)}»: ${esc(item.rule)}</p>
      <p class="chunk-samples">${item.examples.map(esc).join(' · ')}</p>
    </li>`).join('');

  const level = card.level ?? 'A1';
  const extras = [
    card.register ? `<p class="extra">Регистр: ${esc(card.register)}</p>` : '',
    card.nearSynonyms?.length ? `<p class="extra">Близкие слова: ${card.nearSynonyms.map(esc).join('; ')}</p>` : '',
    card.commonMistake ? `<p class="extra">Частая ошибка: ${esc(card.commonMistake)}</p>` : '',
    card.collocationType ? `<p class="extra">Тип сочетания: ${esc(card.collocationType)}</p>` : '',
  ].join('');

  return `
  <article class="card">
    <img class="scene" src="${esc(card.image)}" alt="" loading="lazy">
    <div class="body">
      <div class="headword"><span class="word">${esc(card.word)}</span><span class="ipa">${esc(card.ipa)}</span></div>
      <p class="role">${esc(card.partOfSpeech)}</p>
      <p class="idea">[${esc(card.idea)}]</p>
      <div class="badges"><span class="badge level">${esc(level)}</span><span class="badge">пакет ${card.pack}</span></div>
      <div class="audio">
        <button type="button" data-src="${esc(card.audioWord)}" aria-label="Слово">🔊</button>
        <button type="button" data-src="${esc(card.audioExample)}" aria-label="Фраза">📖</button>
      </div>
      <ul class="chunks">${chunks}</ul>
      <details class="example">
        <summary>${esc(card.example)}</summary>
        <p class="ru">${esc(card.exampleRu)}</p>
        <p class="parse">Разбор: ${esc(card.exampleParse)}</p>
        <p class="note">${esc(card.exampleNote)}</p>
        ${extras}
      </details>
    </div>
  </article>`;
}

list.innerHTML = previewCards.map(render).join('');

let playing;
list.addEventListener('click', event => {
  const button = event.target.closest('button[data-src]');
  if (!button) return;
  playing?.pause();
  playing = new Audio(button.dataset.src);
  playing.play().catch(() => {});
});
