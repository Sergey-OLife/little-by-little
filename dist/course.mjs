import { wordbank } from './data/wordbank.mjs';
import { conversations } from './data/conversations.mjs';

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

export const words = wordbank.map(([word, gloss], index) => ({
  rank: index + 1, en: displayWord(word), ru: gloss, meanings: gloss.split('; '),
}));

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
