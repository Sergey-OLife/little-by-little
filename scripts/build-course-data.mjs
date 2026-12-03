import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { words as classicWords } from '../dist/course.mjs';
import { betaWords } from '../dist/data/beta-words.mjs';
import { readNewIllustrations } from './animation/new-illustrations.mjs';

const total = 6200;
const dist = new URL('../dist/', import.meta.url);
const lexicon = new URL('../reproducibility/lexicon/', import.meta.url);
const normal = word => word.replaceAll('’', "'").toLowerCase();
const byClassicRank = new Map(classicWords.map(word => [word.rank, word]));
const retainedStatuses = new Set(['kept', 'moved', 'reserved']);
const scenes = new Map(readFileSync(new URL('../reproducibility/illustrations/scenes.jsonl', import.meta.url), 'utf8')
  .trimEnd().split(/\r?\n/u).map(line => {
    const { id, text } = JSON.parse(line);
    return [id, text];
  }));
const cards = new Map();
const newIllustrations = new Map();
for (const sheet of readNewIllustrations()) {
  for (const card of sheet.cards.filter(Boolean)) {
    assert(!newIllustrations.has(card.rank), 'Duplicate illustration rank: ' + card.rank);
    newIllustrations.set(card.rank, card);
  }
}
const missing = [];

function readTsv(name, columns) {
  const [header, ...rows] = readFileSync(new URL(name, lexicon), 'utf8').trimEnd().split(/\r?\n/u);
  assert.equal(header, columns.join('\t'), name);
  return rows.map(line => {
    const fields = line.split('\t');
    assert.equal(fields.length, columns.length, name + ': ' + line);
    return fields;
  });
}

function media(path) {
  return existsSync(new URL(path, dist)) ? path : '';
}

function addCard(rank, data) {
  assert(Number.isInteger(rank) && rank >= 1 && rank <= total && !cards.has(rank), 'Invalid or duplicate rank: ' + rank);
  cards.set(rank, { id: `course-${rank}`, rank, ...data });
}

const mappingColumns = ['old_id', 'old_word', 'new_rank', 'new_id', 'status'];
for (const [oldId, spelling, newRank, , status] of readTsv('mapping.tsv', mappingColumns)) {
  const reading = /(?:^|-)read-(\d+)$/u.exec(oldId);
  if (!reading || !retainedStatuses.has(status)) continue;
  const oldRank = Number(reading[1]);
  const word = byClassicRank.get(oldRank);
  assert.equal(word?.en, spelling, 'Wrong classic word for ' + oldId);
  const scene = `w-${oldRank}`;
  const image = scenes.get(scene) === word.example.sentence ? media(`assets/animation/${scene}.webp`) : '';
  const audioWord = media(`assets/audio-gb/word/${oldRank}.mp3`);
  const audioExample = media(`assets/audio-gb/example/${oldRank}.mp3`);
  const absent = [!image && 'иллюстрация', !audioWord && 'слово', !audioExample && 'пример'].filter(Boolean);
  if (absent.length) missing.push({ word: spelling, image, audioWord, audioExample, absent });
  addCard(Number(newRank), {
    word: spelling, ipa: `[${word.details[0]}]`, source: 'classic',
    translation: word.ru, definition: word.example.usageRu,
    example: word.example.sentence, exampleRu: word.example.translation, analysis: word.example.usageRu,
    image, audioWord, audioExample, origin: 'classic',
  });
}
const retained = cards.size;
assert.equal(retained, 2379, 'Unexpected number of retained classic forms');

const frequencyRanks = new Map();
for (const name of ['candidates.tsv', 'candidates-extension.tsv']) {
  for (const [rank, word] of readTsv(name, ['rank', 'word', 'count', 'source'])) {
    const form = normal(word);
    assert(!frequencyRanks.has(form), 'Duplicate frequency form: ' + word);
    frequencyRanks.set(form, Number(rank));
  }
}
assert.equal(betaWords.length, 3841);
const newCards = betaWords.map((card, index) => {
  assert.equal(card.id, `beta-${index + 1}`);
  const frequencyRank = frequencyRanks.get(normal(card.word));
  assert(Number.isInteger(frequencyRank) && frequencyRank > 0, 'Unknown frequency rank: ' + card.word);
  return { ...card, betaRank: index + 1, frequencyRank };
}).sort((a, b) => a.frequencyRank - b.frequencyRank);

function addNew(rank, { word, ipa, source, translation, definition, example, exampleRu, analysis, betaRank }) {
  const audioWord = media(`assets/audio-beta/word/${betaRank}.mp3`);
  const audioExample = media(`assets/audio-beta/example/${betaRank}.mp3`);
  const illustration = newIllustrations.get(rank);
  if (illustration) {
    assert.equal(illustration.word, word, 'Illustration word mismatch: ' + rank);
    assert.equal(illustration.text, example, 'Illustration example mismatch: ' + rank);
    newIllustrations.delete(rank);
  }
  addCard(rank, {
    word, ipa, source, translation, definition, example, exampleRu, analysis,
    image: illustration ? `assets/animation/n-${rank}.webp` : '', audioWord, audioExample, origin: 'new',
  });
}

const selected = newCards.slice(0, total - retained);
const deferred = [];
for (const card of selected) {
  if (card.frequencyRank > total || cards.has(card.frequencyRank)) deferred.push(card);
  else addNew(card.frequencyRank, card);
}
const ranks = Array.from({ length: total }, (_, index) => index + 1);
const gaps = ranks.filter(rank => !cards.has(rank));
assert.equal(gaps.length, deferred.length);
gaps.forEach((rank, index) => addNew(rank, deferred[index]));

assert.equal(newIllustrations.size, 0, 'Illustration without a new course card');
const words = ranks.map(rank => cards.get(rank));
assert.equal(cards.size, total);
assert.equal(new Set(words.map(card => normal(card.word))).size, total, 'A spelling occurs more than once');
const omitted = newCards.slice(total - retained);
const missingImages = missing.filter(card => !card.image).length;
const missingAudio = missing.filter(card => !card.audioWord || !card.audioExample).length;
const moduleText = '// Generated by scripts/build-course-data.mjs.\nexport const courseWords = [\n' +
  words.map(card => '  ' + JSON.stringify(card)).join(',\n') +
  '\n];\n\n// The word at index n was stored as beta-(n + 1).\nexport const previousBetaWords = ' +
  JSON.stringify(betaWords.map(card => card.word), null, 2) + ';\n';

const report = `# Сборка курса на 6 200 слов

Карточек из классического курса — ${retained}. Для них взяты ранги из mapping.tsv со статусами kept, moved и reserved. Карточек из беты — ${selected.length}. Отбор шёл по частоте из основного списка и продолжения SUBTLEX-UK.

Сборка сохранила исходный ранг SUBTLEX-UK у ${selected.length - deferred.length} карточек беты. Оставшиеся ${deferred.length} карточек заняли свободные ранги в порядке частоты, поскольку их исходный ранг уже занят или выходит за пределы 6 200.

## Медиа классических карточек

- Без иллюстрации — ${missingImages}.
- Без одного или обоих файлов озвучки — ${missingAudio}.
${missing.length ? '\n' + missing.map(card => `- ${card.word} — ${card.absent.join(', ')}\n`).join('') : ''}
## Формы беты за пределами курса

Эти ${omitted.length} форм замыкают частотный список беты. Экспорт прогресса сохраняет их оценки в архиве.

| Прежний ID | Слово | Ранг SUBTLEX-UK |
| --- | --- | ---: |
${omitted.map(({ id, word, frequencyRank }) => `| ${id} | ${word} | ${frequencyRank} |`).join('\n')}
`;

for (const [output, text] of [
  [new URL('data/course-words.mjs', dist), moduleText],
  [new URL('course-6200-report.md', lexicon), report],
]) {
  if (process.argv.includes('--check')) {
    assert.equal(readFileSync(output, 'utf8').replaceAll('\r\n', '\n'), text,
      'Run node scripts/build-course-data.mjs to update ' + output.pathname);
  } else {
    writeFileSync(output, text);
  }
}
console.log(`Built ${total} course cards (${retained} classic, ${selected.length} new); ${omitted.length} omitted, ${missingImages} missing images, ${missingAudio} missing audio pairs.`);
