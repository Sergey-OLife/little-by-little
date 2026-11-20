import { wordbank } from './data/wordbank.mjs';
import { conversations } from './data/conversations.mjs';
import { wordExamples } from './data/word-examples.mjs';

export const stages = [
  {
    id: 'read', number: 1, title: 'Английский → русский', short: 'Узнать слово',
    description: 'Вспоминайте значение английского слова или формы.',
    total: '1 000 слов', unit: 'слов', icon: 'translate', color: 'lime',
  },
  {
    id: 'dialogues', number: 2, title: 'Диалоги', short: 'Ответить в диалоге',
    description: 'Вспоминайте реплики в бытовых ситуациях. Всё на уже знакомых словах.',
    total: '70 диалогов', unit: 'диалогов', icon: 'handshake', color: 'lilac',
  },
  {
    id: 'write', number: 3, title: 'Русский → английский', short: 'Назвать слово',
    description: 'Переводите те же 1 000 слов и форм на английский по памяти.',
    total: '1 000 слов', unit: 'слов', icon: 'edit', color: 'peach',
  },
];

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

export const words = wordbank.map(([word, gloss], index) => {
  const ru = specificMeanings.get(word) ?? gloss
    .replace(/прошедшая форма (\w+)/g, 'от $1, о прошлом')
    .replace(/причастие от (\w+)/g, 'от $1')
    .replace(/форма (\w+) с -ing/g, 'от $1 с -ing')
    .replace(/форма (\w+) для he, she, it/g, 'от $1, когда речь о нём, о ней или о предмете')
    .replace(/форма (\w+) для you, we, they/g, 'от $1, когда речь о вас, о нас или о них')
    .replace(/множественное число (\w+)/g, 'несколько, от $1')
    .replace(/ \((модальный глагол|наречие|междометие|множественное число)\)/g, '');
  const rank = index + 1;
  const level = rank <= 300 ? 'A0' : rank <= 650 ? 'A1' : 'A2';
  return { rank, level, en: displayWord(word), ru, meanings: [...new Set([...ru.split('; '), ...gloss.split('; ')])],
    example: wordExamples[index] };
});

export const dialogues = conversations.map(([title, topic, turns], index) => ({
  id: String(index + 1), title, topic,
  turns: turns.map(([en, ru]) => ({ en, ru })),
}));
export const topics = [...new Set(dialogues.map(dialogue => dialogue.topic))];
export const stageById = new Map(stages.map(stage => [stage.id, stage]));
export const dialogueById = new Map(dialogues.map(dialogue => [dialogue.id, dialogue]));

const recognition = words.map(word => ({
  id: 'read-' + word.rank, stage: 'read', word, prompt: word.en, lang: 'ru',
  answers: word.meanings.flatMap(meaning =>
    meaning.replace(/\s*\([^)]*\)/g, '').split(', ').filter(Boolean).concat(meaning)),
}));

const dialogueCards = dialogues.flatMap(dialogue => [1, 3].map(turn => ({
  id: 'dialogue-' + dialogue.id + '-' + turn, stage: 'dialogues', dialogue, turn,
  prompt: dialogue.turns[turn].ru, lang: 'en', answers: [dialogue.turns[turn].en],
})));

const production = words.map(word => ({
  id: 'write-' + word.rank, stage: 'write', word, prompt: word.ru, lang: 'en', answers: [word.en],
}));

export const cardsByStage = { read: recognition, dialogues: dialogueCards, write: production };
export const allCards = [...recognition, ...dialogueCards, ...production];
export const cardById = new Map(allCards.map(card => [card.id, card]));
export function dialogueCardIds(id) { return ['dialogue-' + id + '-1', 'dialogue-' + id + '-3']; }
