import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { words as classicWords } from '../dist/course.mjs';
import { betaWords } from '../dist/data/beta-words.mjs';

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
const missing = [];

function readTsv(name, columns) {
  const [header, ...rows] = readFileSync(new URL(name, lexicon), 'utf8')
    .replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/u);
  assert.equal(header, columns.join('\t'), name);
  return rows.map(line => {
    const fields = line.split('\t');
    assert.equal(fields.length, columns.length, name + ': ' + line);
    return fields;
  });
}

function readGa() {
  const rows = readFileSync(new URL('ga-ipa.tsv', lexicon), 'utf8')
    .replace(/^\uFEFF/, '').split(/\r?\n/u).filter(line => line && !line.startsWith('#'));
  assert.equal(rows.shift(), 'word\tarpabet', 'ga-ipa.tsv');
  return new Map(rows.map(line => {
    const fields = line.split('\t');
    assert.equal(fields.length, 2, 'ga-ipa.tsv: ' + line);
    return [normal(fields[0]), fields[1]];
  }));
}

const gaPronunciations = readGa();
assert.equal(gaPronunciations.size, total, 'The GA table must list all course words');

// CMU Pronouncing Dictionary ARPAbet to General American IPA.
const vowelIpa = new Map([
  ['AA', 'ɑ'], ['AE', 'æ'], ['AH', 'ʌ'], ['AO', 'ɔ'], ['AW', 'aʊ'], ['AY', 'aɪ'],
  ['EH', 'e'], ['ER', 'ɜr'], ['EY', 'eɪ'], ['IH', 'ɪ'], ['IY', 'i'], ['OW', 'oʊ'],
  ['OY', 'ɔɪ'], ['UH', 'ʊ'], ['UW', 'u'],
]);
const consonantIpa = {
  B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', F: 'f', G: 'ɡ', HH: 'h', JH: 'dʒ', K: 'k',
  L: 'l', M: 'm', N: 'n', NG: 'ŋ', P: 'p', R: 'r', S: 's', SH: 'ʃ', T: 't',
  TH: 'θ', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ',
};
const onsets = new Set([
  ...Object.keys(consonantIpa).filter(phone => phone !== 'NG'),
  'PR', 'PL', 'BR', 'BL', 'TR', 'DR', 'KR', 'KL', 'GR', 'GL', 'FR', 'FL', 'THR', 'SHR',
  'SP', 'ST', 'SK', 'SM', 'SN', 'SL', 'SW', 'TW', 'KW', 'DW', 'GW', 'HHW',
  'PY', 'BY', 'KY', 'MY', 'FY', 'VY', 'HHY', 'TY', 'DY', 'NY', 'LY', 'RY', 'ZY',
  'SPR', 'SPL', 'STR', 'SKR', 'SKW', 'SKL', 'SKY',
]);

function onsetStart(tokens, vowelIndex, previousVowel) {
  const cluster = tokens.slice(previousVowel + 1, vowelIndex);
  for (let length = cluster.length; length > 0; length -= 1) {
    const candidate = cluster.slice(cluster.length - length).map(token => token.phone).join('');
    if (onsets.has(candidate)) return previousVowel + 1 + cluster.length - length;
  }
  return previousVowel + 1 + cluster.length;
}

function arpabetToIpa(text) {
  const tokens = text.split(' ').map(token => {
    const match = /^([A-Z]+)([0-2])?$/u.exec(token);
    assert(match, 'Invalid ARPAbet token: ' + token);
    return { phone: match[1], stress: match[2] === undefined ? undefined : Number(match[2]) };
  });
  const vowels = tokens.flatMap((token, index) => vowelIpa.has(token.phone) ? [index] : []);
  if (!vowels.length) return null;
  const marks = new Map();
  let stressed = 0;
  // A one-syllable word carries no stress mark, as in dictionary transcriptions.
  if (vowels.length > 1) {
    vowels.forEach((index, order) => {
      const { stress } = tokens[index];
      if (stress !== 1 && stress !== 2) return;
      stressed += 1;
      const start = onsetStart(tokens, index, order ? vowels[order - 1] : -1);
      marks.set(start, (marks.get(start) ?? '') + (stress === 1 ? 'ˈ' : 'ˌ'));
    });
  }
  let ipa = '';
  tokens.forEach((token, index) => {
    ipa += marks.get(index) ?? '';
    if (vowelIpa.has(token.phone)) {
      ipa += token.phone === 'AH' ? (token.stress === 0 ? 'ə' : 'ʌ') : vowelIpa.get(token.phone);
    } else ipa += consonantIpa[token.phone];
  });
  assert.equal([...ipa].filter(letter => letter === 'ˈ' || letter === 'ˌ').length, stressed,
    'Stress mark count for ' + text);
  return ipa;
}

const missingGa = [];
const vowelessGa = [];
function gaFor(spelling) {
  const arpabet = gaPronunciations.get(normal(spelling));
  assert.notEqual(arpabet, undefined, 'Missing GA row: ' + spelling);
  if (!arpabet) {
    missingGa.push(spelling);
    return '';
  }
  const ipa = arpabetToIpa(arpabet);
  if (ipa === null) {
    vowelessGa.push(spelling);
    return '';
  }
  return `[${ipa}]`;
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
  const cinematic = `c-${oldRank}`;
  const image = existsSync(new URL(`assets/animation/${cinematic}.webp`, dist))
    ? media(`assets/animation/${cinematic}.webp`)
    : scenes.get(scene) === word.example.sentence ? media(`assets/animation/${scene}.webp`) : '';
  const audioWord = media(`assets/audio-gb/word/${oldRank}.mp3`);
  const audioExample = media(`assets/audio-gb/example/${oldRank}.mp3`);
  const absent = [!image && 'иллюстрация', !audioWord && 'слово', !audioExample && 'пример'].filter(Boolean);
  if (absent.length) missing.push({ word: spelling, image, audioWord, audioExample, absent });
  addCard(Number(newRank), {
    word: spelling, ipa: `[${word.details[0]}]`, ipaExample: `[${word.details[1]}]`,
    ipaGa: gaFor(spelling), source: 'classic',
    oldRank: Number(oldRank),
    translation: word.ru, definition: word.example.usageRu,
    example: word.example.sentence, exampleRu: word.example.translation,
    analysis: word.details[2].map(([, ru]) => ru).join(' '),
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

const pinnedRanks = new Map();
if (existsSync(new URL('rank-slots.tsv', lexicon))) {
  for (const [rank, word] of readTsv('rank-slots.tsv', ['rank', 'word'])) {
    pinnedRanks.set(normal(word), Number(rank));
  }
}

const newCards = betaWords.map((card, index) => {
  assert.equal(card.id, `beta-${index + 1}`);
  const pinned = pinnedRanks.get(normal(card.word));
  const frequencyRank = pinned ?? frequencyRanks.get(normal(card.word));
  assert(Number.isInteger(frequencyRank) && frequencyRank > 0, 'Unknown frequency rank: ' + card.word);
  return { ...card, betaRank: index + 1, frequencyRank, pinned: Boolean(pinned) };
}).sort((a, b) => a.frequencyRank - b.frequencyRank);

function addNew(rank, { word, ipa, source, translation, definition, example, exampleRu, analysis, betaRank }) {
  const audioWord = media(`assets/audio-beta/word/${betaRank}.mp3`);
  const audioExample = media(`assets/audio-beta/example/${betaRank}.mp3`);
  const image = media(`assets/animation/n-${rank}.webp`);
  addCard(rank, {
    word, ipa, ipaExample: '', ipaGa: gaFor(word), source, translation, definition, example, exampleRu, analysis,
    image, audioWord, audioExample, origin: 'new',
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

const words = ranks.map(rank => cards.get(rank));
assert.equal(cards.size, total);
assert.equal(new Set(words.map(card => normal(card.word))).size, total, 'A spelling occurs more than once');
const omitted = newCards.slice(total - retained);
const missingImages = missing.filter(card => !card.image).length;
const missingAudio = missing.filter(card => !card.audioWord || !card.audioExample).length;
const sameDefinition = words.filter(card => card.definition === card.analysis).length;
assert.equal(sameDefinition, 0, 'definition must differ from analysis');
const withoutExampleIpa = words.filter(card => !card.ipaExample).length;
assert.equal(withoutExampleIpa, words.filter(card => card.origin === 'new').length,
  'Only new cards lack the example IPA');
const withGa = words.filter(card => card.ipaGa).length;
assert.equal(withGa + missingGa.length + vowelessGa.length, total, 'GA coverage mismatch');
const moduleText = '// Generated by scripts/build-course-data.mjs.\nexport const courseWords = [\n' +
  words.map(card => '  ' + JSON.stringify(card)).join(',\n') +
  '\n];\n\n// The word at index n was stored as beta-(n + 1).\nexport const previousBetaWords = ' +
  JSON.stringify(betaWords.map(card => card.word), null, 2) + ';\n';
// Compact word -> GA map for pages that must not import the whole course module.
const gaModule = '// Generated by scripts/build-course-data.mjs.\nexport const ipaGa = ' +
  JSON.stringify(Object.fromEntries(words.map(card => [card.word, card.ipaGa]))) + ';\n';
const gaBytes = Buffer.byteLength(gaModule);
// Compact classic card id -> word map for the transfer preview on the British page.
// Classic ids (read-/write-/dialogue-/phrase-) live in packs.mjs, not in the course module.
const { cardById } = await import(new URL('packs.mjs', dist).href);
const classicMap = Object.fromEntries([...cardById.values()]
  .filter(card => card?.id && card?.word?.en)
  .map(card => [card.id, card.word.en]));
const classicModule = '// Generated by scripts/build-course-data.mjs.\nexport const classicWords = ' +
  JSON.stringify(classicMap) + ';\n';
const classicBytes = Buffer.byteLength(classicModule);

const report = `# Сборка курса на 6 200 слов

Карточек из классического курса — ${retained}. Для них взяты ранги из mapping.tsv со статусами kept, moved и reserved. Карточек из беты — ${selected.length}. Отбор шёл по частоте из основного списка и продолжения SUBTLEX-UK.

Сборка сохранила исходный ранг SUBTLEX-UK у ${selected.length - deferred.length} карточек беты. Оставшиеся ${deferred.length} карточек заняли свободные ранги в порядке частоты, поскольку их исходный ранг уже занят или выходит за пределы 6 200.

## Медиа классических карточек

- Без иллюстрации — ${missingImages}.
- Без одного или обоих файлов озвучки — ${missingAudio}.
${missing.length ? '\n' + missing.map(card => `- ${card.word} — ${card.absent.join(', ')}\n`).join('') : ''}
## Определение, разбор и транскрипция

- Карточек, где definition совпадает с analysis, — ${sameDefinition}. Definition — смысловая справка, analysis — разбор порядка слов из cardDetails.
- Без МФА целого примера — ${withoutExampleIpa}. У классических карточек поле ipaExample берётся из cardDetails[1], у новых карточек МФА примера в источнике нет.
- GA-транскрипция из CMU Pronouncing Dictionary есть у ${withGa} из ${total}. Без словарной статьи — ${missingGa.length}, без гласного в словарной записи — ${vowelessGa.length}.
- Компактный модуль dist/data/ipa-ga.mjs — ${Math.round(gaBytes / 1024)} КБ (${gaBytes} байт).
- Слова без GA: ${[...missingGa, ...vowelessGa].join(', ')}.

## Формы беты за пределами курса

Эти ${omitted.length} форм замыкают частотный список беты. Экспорт прогресса сохраняет их оценки в архиве.

| Прежний ID | Слово | Ранг SUBTLEX-UK |
| --- | --- | ---: |
${omitted.map(({ id, word, frequencyRank }) => `| ${id} | ${word} | ${frequencyRank} |`).join('\n')}
`;

for (const [output, text] of [
  [new URL('data/course-words.mjs', dist), moduleText],
  [new URL('data/ipa-ga.mjs', dist), gaModule],
  [new URL('data/classic-words.mjs', dist), classicModule],
  [new URL('course-6200-report.md', lexicon), report],
]) {
  if (process.argv.includes('--check')) {
    assert.equal(readFileSync(output, 'utf8').replaceAll('\r\n', '\n'), text,
      'Run node scripts/build-course-data.mjs to update ' + output.pathname);
  } else {
    writeFileSync(output, text);
  }
}
console.log(`Built ${total} course cards (${retained} classic, ${selected.length} new); ${omitted.length} omitted, ${missingImages} missing images, ${missingAudio} missing audio pairs; ${gaBytes} bytes of GA.`);
