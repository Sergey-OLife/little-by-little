import { wordbank } from './data/wordbank.mjs';
import { conversations } from './data/conversations.mjs';
import { wordExamples } from './data/word-examples.mjs';
import { cardDetails } from './data/card-details.mjs';
import { replyDetails } from './data/reply-details.mjs';

import { voaVocabulary, spokenVocabulary, voaDialogues, spokenDialogues } from './data/expanded.mjs';

const definitions = [
  { id: 'base', title: 'Частотная основа', description: 'Частые слова и формы из американских субтитров.', color: 'lime',
    icon: 'stacked_cards', size: 1000, vocabulary: wordbank, conversations },
  { id: 'voa', title: 'VOA Special English', description: 'Лексика из словаря и выпусков VOA для изучающих английский.', color: 'lilac',
    icon: 'auto_stories', size: 1000, vocabulary: voaVocabulary, conversations: voaDialogues },
  { id: 'spoken', title: 'Разговорный запас', description: 'Следующие частые слова и формы из разговорного английского.', color: 'peach',
    icon: 'translate', size: 620, vocabulary: spokenVocabulary, conversations: spokenDialogues },
];

const phases = [
  { id: 'read', title: 'Запомнить', description: 'По английскому слову вспомните его значение.', unit: 'слов', icon: 'stacked_cards', color: 'lime' },
  { id: 'dialogues', title: 'Развиваем слух', description: 'Слушайте короткие диалоги и проверяйте, что поняли ответ собеседника.', unit: 'диалогов', icon: 'volume_up', color: 'lilac' },
  { id: 'write', title: 'Перевод в актив', description: 'По русской подсказке восстановите английское слово.', unit: 'слов', icon: 'edit', color: 'peach' },
];

export const blocks = definitions.map((block, index) => {
  const stages = phases.map((phase, step) => ({
    ...phase,
    id: block.id === 'base' ? phase.id : block.id + '-' + phase.id,
    kind: phase.id, blockId: block.id, number: step + 1, position: index * phases.length + step,
    size: phase.id === 'dialogues' ? block.conversations.length : block.size,
  }));
  return { ...block, stages, number: index + 1, words: [], dialogues: [] };
});
export const blockById = new Map(blocks.map(block => [block.id, block]));
export const stages = blocks.flatMap(block => block.stages);
export const stageById = new Map(stages.map(stage => [stage.id, stage]));

function displayWord(word) {
  if (word === 'tv') return 'TV';
  if (['i', 'english', 'american', 'french'].includes(word)) return word[0].toUpperCase() + word.slice(1);
  return word;
}

const specificMeanings = new Map(Object.entries({
  the: 'перед тем, о чём уже знают или о чём только что говорили',
  a: 'ставят перед словом об одном предмете, если в начале слышится согласный звук (как в book)',
  an: 'ставят перед словом об одном предмете, если в начале слышится гласный звук (как в apple)',
  to: 'к, в, до; ставят перед словом о действии',
  of: 'из; помогает сказать, кому что-то принадлежит',
  that: 'тот; что (связывает две мысли)',
  not: 'не',
  well: 'хорошо; ну',
  much: 'много (того, что обычно не считают по одному)',
  many: 'много (того, что можно посчитать по одному)',
  their: 'их (принадлежит им)',
  ones: 'те; эти (о нескольких вещах, которые уже назвали)',
  shall: 'предлагают что-то сделать; буду (звучит официально)',
}));

let wordRank = 0;
let dialogueNumber = 0;
let previousDialogueTokens = new Set();
const wordRanks = new Map();
const tokens = text => text.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g) || [];
export const cardsByStage = {};

for (const block of blocks) {
  const [read, listen, write] = block.stages;
  block.words = block.vocabulary.map(([word, gloss, context], index) => {
    const ru = specificMeanings.get(word) ?? gloss
      .replace(/прошедшая форма (\w+)/g, 'от $1, о прошлом')
      .replace(/причастие от (\w+)/g, 'от $1')
      .replace(/форма (\w+) с -ing/g, 'от $1 с -ing')
      .replace(/форма (\w+) для he, she, it/g, 'от $1, когда речь о нём, о ней или о предмете')
      .replace(/форма (\w+) для you, we, they/g, 'от $1, когда речь о вас, о нас или о них')
      .replace(/множественное число (\w+)/g, 'несколько, от $1')
      .replace(/ \((модальный глагол|наречие|междометие|множественное число)\)/g, '');
    const rank = ++wordRank;
    wordRanks.set(word, rank);
    const level = block.id !== 'base' ? 'A2' : rank <= 300 ? 'A0' : rank <= 650 ? 'A1' : 'A2';
    return { rank, blockRank: index + 1, level, en: displayWord(word), ru,
      meanings: [...new Set([...ru.split('; '), ...gloss.split('; ')])],
      example: context ?? wordExamples[index], details: cardDetails[rank - 1] };
  });

  block.dialogues = block.conversations.map(([title, topic, turns]) => ({
    id: String(++dialogueNumber), title, topic, blockId: block.id, stageId: listen.id,
    turns: turns.map(([en, ru, keyword]) => ({
      en, ru, keyword,
      repeated: [...new Set(tokens(en).filter(word => previousDialogueTokens.has(word)).map(word => wordRanks.get(word)))],
    })),
  }));
  previousDialogueTokens = new Set(block.dialogues.flatMap(dialogue => dialogue.turns.flatMap(turn => tokens(turn.en))));
  block.topics = [...new Set(block.dialogues.map(dialogue => dialogue.topic))];
  cardsByStage[read.id] = block.words.map(word => ({
    id: read.id + '-' + word.rank, stage: read.id, word, prompt: word.en, lang: 'ru',
    answers: word.meanings.flatMap(meaning =>
      meaning.replace(/\s*\([^)]*\)/g, '').split(', ').filter(Boolean).concat(meaning)),
  }));
  cardsByStage[listen.id] = block.dialogues.flatMap(dialogue => [1, 3].map(turn => ({
    id: 'dialogue-' + dialogue.id + '-' + turn, stage: listen.id, dialogue, turn,
    details: replyDetails[Number(dialogue.id) - 1][(turn - 1) / 2],
    prompt: 'Что ответил собеседник?', lang: 'ru', answers: [dialogue.turns[turn].ru],
  })));
  cardsByStage[write.id] = block.words.map(word => ({
    id: write.id + '-' + word.rank, stage: write.id, word, prompt: word.ru, lang: 'en', answers: [word.en],
  }));
}

export const words = blocks.flatMap(block => block.words);
export const dialogues = blocks.flatMap(block => block.dialogues);
export const dialogueById = new Map(dialogues.map(dialogue => [dialogue.id, dialogue]));
export const allCards = stages.flatMap(stage => cardsByStage[stage.id]);
export const cardById = new Map(allCards.map(card => [card.id, card]));
export function dialogueCardIds(id) { return ['dialogue-' + id + '-1', 'dialogue-' + id + '-3']; }
