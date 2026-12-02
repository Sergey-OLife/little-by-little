import { readFileSync, writeFileSync } from 'node:fs';

const batches = [];
for (const number of [1, 2, 3, 4, 5]) {
  const path = 'reproducibility/lexicon/batch-0' + number + '.tsv';
  const rows = readFileSync(path, 'utf8').trim().split('\n').slice(1)
    .map(line => line.split('\t'));
  for (const [rank, word, ipa, source, translation, definition, example, exampleRu, analysis] of rows) {
    batches.push({ batch: number, rank: Number(rank), word, ipa, source, translation, definition, example, exampleRu, analysis });
  }
}

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Предпросмотр британского словаря · ${batches.length} карточек</title>
<style>
  :root { --ink:#1d2433; --muted:#5b6478; --line:#e2e6ef; --bg:#f7f8fb; --accent:#2f6f4f; }
  * { box-sizing: border-box; }
  body { margin:0; padding:24px; font:16px/1.55 -apple-system, "Segoe UI", Roboto, sans-serif; color:var(--ink); background:var(--bg); }
  header { max-width:1100px; margin:0 auto 20px; }
  h1 { margin:0 0 6px; font-size:24px; }
  .lead { margin:0 0 16px; color:var(--muted); }
  .controls { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
  input, select { padding:9px 11px; font:inherit; border:1px solid var(--line); border-radius:8px; background:#fff; }
  input[type=search] { min-width:280px; }
  .count { color:var(--muted); font-size:14px; }
  main { max-width:1100px; margin:0 auto; display:grid; grid-template-columns:repeat(auto-fill, minmax(330px, 1fr)); gap:14px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:14px; padding:16px; }
  .top { display:flex; justify-content:space-between; align-items:baseline; gap:8px; }
  .word { font-size:21px; font-weight:700; }
  .ipa { color:#9b3b3b; font-size:15px; }
  .tag { color:var(--muted); font-size:12px; border:1px solid var(--line); border-radius:999px; padding:2px 8px; }
  .translation { color:var(--accent); font-weight:600; margin:6px 0 2px; }
  .definition { color:var(--muted); margin:0 0 10px; }
  .example { margin:0 0 4px; }
  .example small, blockquote small { color:var(--muted); }
  .analysis { margin:8px 0 0; padding-top:8px; border-top:1px dashed var(--line); color:var(--muted); font-size:14px; }
  .empty { grid-column:1/-1; color:var(--muted); }
</style>
</head>
<body>
<header>
  <h1>Британский словарь: ${batches.length} карточек</h1>
  <p class="lead">Партии 1–5. Данные не подключены к приложению: это предпросмотр контента до применения курса.</p>
  <div class="controls">
    <input type="search" id="search" placeholder="Слово, перевод или пример" autocomplete="off">
    <select id="batch"><option value="0">Все партии</option>${[1, 2, 3, 4, 5].map(n => `<option value="${n}">Партия ${n}</option>`).join('')}</select>
    <span class="count" id="count"></span>
  </div>
</header>
<main id="list"></main>
<script>
const cards = ${JSON.stringify(batches)};
const list = document.getElementById('list');
const search = document.getElementById('search');
const batch = document.getElementById('batch');
const count = document.getElementById('count');

function render() {
  const query = search.value.trim().toLowerCase();
  const chosen = Number(batch.value);
  const visible = cards.filter(card => (!chosen || card.batch === chosen) &&
    (!query || [card.word, card.translation, card.example, card.definition].join(' ').toLowerCase().includes(query)));
  count.textContent = 'Показано ' + visible.length + ' из ' + cards.length;
  list.innerHTML = visible.slice(0, 600).map(card => \`
    <article class="card">
      <div class="top"><span class="word">\${escapeHtml(card.word)}</span><span class="ipa">\${escapeHtml(card.ipa)}</span></div>
      <span class="tag">партия \${card.batch} · №\${card.rank} · \${escapeHtml(card.source)}</span>
      <p class="translation">\${escapeHtml(card.translation)}</p>
      <p class="definition">\${escapeHtml(card.definition)}</p>
      <p class="example">\${escapeHtml(card.example)}<br><small>\${escapeHtml(card.exampleRu)}</small></p>
      <p class="analysis">\${escapeHtml(card.analysis)}</p>
    </article>\`).join('') || '<p class="empty">Ничего не найдено.</p>';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
}

search.addEventListener('input', render);
batch.addEventListener('change', render);
render();
</script>
</body>
</html>`;

writeFileSync('reproducibility/lexicon/preview.html', html, 'utf8');
console.log('карточек:', batches.length, '| файл:', 'reproducibility/lexicon/preview.html', '|', html.length, 'байт');
