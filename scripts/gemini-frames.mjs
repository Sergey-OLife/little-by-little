import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) args.set(process.argv[index], process.argv[index + 1]);
const count = Number(args.get('--count') ?? 9);
const grid = args.get('--grid') ?? '3x3';
const size = args.get('--size') ?? '4K';
const model = args.get('--model') ?? 'gemini-3-pro-image';
const outDir = args.get('--out') ?? 'F:\\little-by-little-import\\api-sheets';
const queuePath = 'reproducibility/illustrations/new/queue-01.txt';
const framesDir = 'dist/assets/animation';

const [columns, rows] = grid.split('x').map(Number);
const keys = readFileSync('F:\\little-by-little-tools\\gemini.keys', 'utf8')
  .split('\n').map(line => line.trim()).filter(Boolean);

const queue = readFileSync(queuePath, 'utf8').trim().split('\n').slice(1)
  .map(line => line.split('\t'))
  .filter(fields => fields.length >= 3);
const queueWords = new Map(queue.map(fields => [fields[0], fields[1]]));

const existing = new Set(readdirSync(framesDir)
  .filter(name => /^n-\d+\.webp$/u.test(name))
  .map(name => name.slice(2, -5)));

const pending = queue.filter(fields => !existing.has(fields[0])).slice(0, count);
if (!pending.length) {
  console.log('Все карточки очереди уже с кадрами');
  process.exit(0);
}
console.log('к генерации: ' + pending.length + ' карточек, сетка ' + grid + ', ' + size);

const referenceNames = ['w-3.webp', 'w-27.webp', 'd-1-1.webp'].filter(name => existsSync(join(framesDir, name)));
const references = referenceNames.map(name => ({
  inlineData: { mimeType: 'image/webp', data: readFileSync(join(framesDir, name)).toString('base64') },
}));

const style = [
  'Style: match the attached reference frames exactly.',
  'Three-dimensional family-feature animation, not flat vector art, not clipart, not comic.',
  'Volume, soft rounded forms, real materials: wool, cotton, wood, metal, glass, ceramic.',
  'Light with a visible source: window, lamp, street. Soft shadows. Depth of field with a blurred background.',
  'Adult characters only, no children. Simple believable faces, varied ages and clothing.',
  'Anatomy must be exact: one head, two arms and two legs per person, five fingers per hand.',
  'Each arm leaves its own shoulder on the same side of the chest. No extra hands, no floating limbs, no merged fingers.',
  'Keep both shoulders inside the frame or clearly hidden by the body.',
].join(' ');

const rules = [
  'No readable text anywhere: no signs, labels, letters, logos, badges, watermarks, posters, book titles, screen text.',
  'Numbers on clocks, banknotes, rulers and dials are allowed.',
  'Each cell shows one clear everyday action that matches its line literally.',
  'Prefer a concrete object or action over a posed portrait. One to three people per cell.',
  'Even grid, equal cells, straight seams, no gutters, no borders, no captions.',
].join(' ');

function promptFor(cards) {
  const cells = cards.map((fields, index) => {
    const [rank, word, example] = fields;
    return `${index + 1}. word "${word}", line "${example}"`;
  }).join('\n');
  return [
    `Make one production sheet: ${columns} equal columns by ${rows} equal rows, ${columns * rows} independent landscape frames.`,
    style,
    rules,
    'Reading order: left to right, then top to bottom. Do not combine cells, do not add numbers or captions.',
    'Cells, in order:',
    cells,
    `Output one image with ${columns * rows} clean panels.`,
  ].join('\n');
}

const body = {
  contents: [{ role: 'user', parts: [{ text: promptFor(pending) }, ...references] }],
  generationConfig: {
    responseModalities: ['IMAGE'],
    imageConfig: { aspectRatio: '16:9', imageSize: size },
  },
};

let data = null;
let usedKey = 0;
for (const [index, key] of keys.entries()) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
  });
  if (response.status === 429 || response.status === 403) {
    console.log('ключ ' + (index + 1) + ' исчерпан, пробую следующий');
    continue;
  }
  if (!response.ok) {
    console.log('ключ ' + (index + 1) + ': HTTP ' + response.status + ' ' + (await response.text()).slice(0, 200));
    continue;
  }
  data = await response.json();
  usedKey = index + 1;
  break;
}
if (!data) {
  console.log('Все ключи исчерпаны. Лимит обновится после полуночи по времени Pacific.');
  process.exit(1);
}
console.log('ключ номер ' + usedKey + ' ответил');
const image = (data.candidates?.[0]?.content?.parts ?? []).find(part => part.inlineData)?.inlineData;
if (!image) {
  console.log('Модель не вернула изображение');
  console.log(JSON.stringify(data).slice(0, 400));
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const sheetPath = join(outDir, `sheet-api-${stamp}.png`);
writeFileSync(sheetPath, Buffer.from(image.data, 'base64'));
writeFileSync(join(outDir, `sheet-api-${stamp}.ranks.tsv`),
  ['sheet\tcell\trank', ...pending.map((fields, index) => [`sheet-api-${stamp}.png`, String(index + 1), fields[0]].join('\t'))].join('\n') + '\n', 'utf8');
console.log('лист сохранён: ' + sheetPath);
console.log('ранги: ' + pending.map(fields => fields[0]).join(', '));
