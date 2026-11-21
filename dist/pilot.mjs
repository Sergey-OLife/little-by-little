import { blocks } from './course.mjs';
import { pilotScenes } from './data/pilot-data.mjs';
import { checkpoints } from './data/pilot-checkpoints.mjs';
import { dayKey, normalize, shiftDay, timeOf } from './schedule.mjs';

export const budgets = [5, 10, 15];
export const windows = [7, 28];
export const pilotWords = new Map(blocks[0].words.map(word => [word.en.toLowerCase(), word]));
export const tokensOf = value => value.toLowerCase().match(/[a-z]+(?:['’][a-z]+)*/g) || [];
export const scenes = pilotScenes.map(scene => {
  const vocabulary = [scene.practice, scene.transfer].flatMap(dialogue => dialogue.lines.flatMap(([en]) => tokensOf(en)));
  const production = scene.phrases.flatMap(phrase => [phrase.answer, ...phrase.alternatives]).flatMap(tokensOf);
  const grammar = scene.grammar.flatMap(task => tokensOf(task.answer ?? task.parts.join(' ')));
  const words = [...new Set([...vocabulary, ...production, ...grammar])].map(token => pilotWords.get(token));
  return { ...scene, words, checks: checkpoints[scene.id], phrases: scene.phrases.map((phrase, index) => ({
    ...phrase, id: 'phrase-v1-' + scene.id + '-' + (index + 1), sceneId: scene.id, baseWord: pilotWords.get(phrase.word),
  })) };
});
export const sceneById = new Map(scenes.map(scene => [scene.id, scene]));
export const phrases = scenes.flatMap(scene => scene.phrases);
export const phraseById = new Map(phrases.map(phrase => [phrase.id, phrase]));
export const phrasesForWord = new Map();
for (const phrase of phrases) {
  const list = phrasesForWord.get(phrase.baseWord.rank) || [];
  list.push(phrase);
  phrasesForWord.set(phrase.baseWord.rank, list);
}

const variant = value => normalize(value).replace(/\s*[-–—]\s*/g, ' ');
export function matchesPhrase(value, task) {
  return Boolean(variant(value)) && [task.answer, ...(task.alternatives || [])].some(answer => variant(answer) === variant(value));
}

export function emptyPilot() {
  return { scenes: {}, days: {} };
}

export function sceneProgress(pilot, id) {
  return pilot?.scenes[id] || { tasks: {}, checks: {} };
}

export function setScene(pilot, id) {
  return pilot.scenes[id] ||= { tasks: {}, checks: {} };
}

export function logSeconds(pilot, now, elapsed) {
  const day = dayKey(now);
  pilot.days[day] = (pilot.days[day] || 0) + Math.max(0, Math.min(180, Math.round(elapsed)));
}

export function checkAvailable(progress, days, now = new Date()) {
  if (!progress.finished) return false;
  const [year, month, day] = progress.finished.split('-').map(Number);
  return dayKey(now) >= dayKey(shiftDay(new Date(year, month - 1, day), days));
}

export function firstChoice(choices, offset) {
  return choices.map((label, index) => ({ label, index })).sort((a, b) =>
    ((a.index + offset) % choices.length) - ((b.index + offset) % choices.length));
}

export function sceneDone(progress) {
  return ['practice', 'transfer', 'grammar-A0', 'grammar-A1', 'grammar-A2'].every(key => key in progress.tasks);
}

export function phraseAvailable(phrase, state) {
  return Boolean(state.passed['write-' + phrase.baseWord.rank] || state.cards[phrase.id] ||
    sceneProgress(state.pilot, phrase.sceneId).seen);
}

export function pilotDue(cards, now) {
  return phrases.filter(phrase => cards[phrase.id] && timeOf(cards[phrase.id].due) <= +now)
    .sort((a, b) => timeOf(cards[a.id].due) - timeOf(cards[b.id].due));
}

export function listenMap(mainDialogues) {
  const map = new Map();
  const add = (tokens, entry) => {
    for (const token of new Set(tokens)) {
      const uses = map.get(token) || [];
      uses.push(entry);
      map.set(token, uses);
    }
  };
  for (const dialogue of mainDialogues) {
    dialogue.turns.forEach(({ en }, turn) => add(tokensOf(en), {
      block: dialogue.blockId, title: dialogue.title, target: 'dialogue/' + dialogue.id, turn: turn + 1,
    }));
  }
  for (const scene of scenes) {
    for (const part of ['practice', 'transfer']) {
      scene[part].lines.forEach(([en], turn) => add(tokensOf(en), {
        block: 'base', title: scene.title, target: 'pilot/' + scene.id, turn: turn + 1, part,
      }));
    }
  }
  return map;
}
