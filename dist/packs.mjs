import { blocks as sourceBlocks, cardsByStage as sourceCardsByStage } from './course.mjs';
import { State } from './assets/fsrs.mjs';

const targets = [1000, 2000, 2600, 3300, 4100, 4800, 5500, 6200];
const packForRank = rank => targets.findIndex(target => rank <= target) + 1;
// This milestone is a course decision.
export const REVIEW_MILESTONE = 200;
const reviewing = new Set([State.Learning, State.Review, State.Relearning]);

// Keep the source dictionaries intact. Ranks 2601–2620 seed the next pack.
export const blocks = sourceBlocks.map(block => {
  const pack_id = packForRank(block.words[0].rank);
  const wordCount = block.words.filter(word => packForRank(word.rank) === pack_id).length;
  const stages = block.stages.map(stage => ({
    ...stage, pack_id, size: stage.kind === 'dialogues' ? stage.size : wordCount,
  }));
  return { ...block, pack_id, stages };
});

export const blockById = new Map(blocks.map(block => [block.id, block]));
export const stages = blocks.flatMap(block => block.stages);
export const stageById = new Map(stages.map(stage => [stage.id, stage]));

export const cardsByStage = Object.fromEntries(stages.map(stage => [
  stage.id,
  sourceCardsByStage[stage.id].map(card => ({
    ...card, pack_id: card.word ? packForRank(card.word.rank) : stage.pack_id,
  })),
]));
export const allCards = Object.values(cardsByStage).flat();
export const cardById = new Map(allCards.map(card => [card.id, card]));
export const packCardsByStage = Object.fromEntries(stages.map(stage => [
  stage.id, cardsByStage[stage.id].filter(card => card.pack_id === stage.pack_id),
]));

export const packs = targets.map((target, index) => {
  const id = index + 1;
  const firstRank = (targets[index - 1] ?? 0) + 1;
  const size = target - firstRank + 1;
  const blocksInPack = blocks.filter(block => block.pack_id === id);
  const stagesInPack = blocksInPack.flatMap(block => block.stages);
  const wordCards = allCards.filter(card => card.pack_id === id && card.word);
  const readCards = wordCards.filter(card => stageById.get(card.stage).kind === 'read');
  return {
    id, target, size, readCards, writeCards: wordCards.filter(card => stageById.get(card.stage).kind === 'write'),
    blocks: blocksInPack, stages: stagesInPack,
    dialogues: blocksInPack.flatMap(block => block.dialogues),
    ready: readCards.length === size && blocksInPack.length > 0,
  };
});

export function packProgress(pack, progress, isExcluded) {
  const inReview = pack.readCards.filter(card => !isExcluded(card) && reviewing.has(progress.cards[card.id]?.state)).length;
  const handled = card => progress.passed[card.id] || isExcluded(card);
  const newLeft = pack.readCards.filter(card => !progress.cards[card.id] && !handled(card)).length;
  const dialoguesLeft = pack.dialogues.filter(dialogue => progress.dialogues[dialogue.id]?.full_algorithm_completed !== true).length;
  const activeLeft = pack.writeCards.filter(card => !handled(card)).length;
  return { inReview, newLeft, dialoguesLeft, activeLeft, complete: pack.ready && !newLeft && !dialoguesLeft && !activeLeft };
}
