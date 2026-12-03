import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { courseWords } from '../../dist/data/course-words.mjs';

const root = new URL('../../reproducibility/illustrations/', import.meta.url);
const inherent = readFileSync(new URL('scenes.jsonl', root), 'utf8').trim().split('\n').map(JSON.parse);
const featured = JSON.parse(readFileSync(new URL('featured/manifest.json', root), 'utf8'));
const approvals = new URL('cinematic/reviewed.json', root);
const curated = JSON.parse(readFileSync(new URL('cinematic/directions.json', root), 'utf8'));
const complete = new Set([
  ...featured.flatMap(({ cards }) => cards),
  ...Object.keys(existsSync(approvals) ? JSON.parse(readFileSync(approvals, 'utf8')) : {}),
]);

const settings = {
  home: 'a lived-in flat', kitchen: 'a working kitchen', bedroom: 'a real bedroom',
  street: 'a neighbourhood street', station: 'a British railway or bus station as appropriate',
  shop: 'a local shop', cafe: 'a busy local cafe', school: 'a school or adult classroom',
  office: 'a working office', hospital: 'a medical setting', workshop: 'a hands-on workshop',
  community: 'a community meeting space', stage: 'a performance venue', library: 'a public library',
  meeting: 'a meeting space', court: 'a courtroom', hotel: 'a hotel', park: 'a public park',
  river: 'a riverside', sports: 'a local sports venue', farm: 'a farm', city: 'a city neighbourhood',
  coast: 'a seaside neighbourhood', mountain: 'the foothills', airport: 'an airport',
};
const lenses = [
  'an intimate eye-level medium two-shot', 'a layered over-the-shoulder view',
  'a three-quarter composition with the key object in the foreground',
  'a wide establishing shot with a readable foreground gesture',
  'a table-height shot that makes the objects and hands prominent',
  'a selective close-up with foreground detail and a reaction in the background',
];
const moods = {
  calm:'quiet attention', bright:'recognisable delight', proud:'well-earned pride',
  curious:'open curiosity', worried:'visible concern', surprised:'unmistakable surprise',
  upset:'clearly visible frustration or sadness', tired:'believable fatigue',
};

export function plan({ ids, directions = {} } = {}) {
  const pending = inherent.filter(({id}) => !complete.has(id) && (!ids || ids.has(id)));
  return pending.map(({ id, text, context, scene: [place, , action, mood, light] }) => {
    const hash = createHash('sha256').update(id).update('\0').update(text).digest();
    const authored = directions[id] || curated[id];
    const notes = [
      `The exact teaching line is ${JSON.stringify(text)}.`,
      authored || `Show the sentence's actual subject, action and relationship with ${lenses[hash[0] % lenses.length]}.`,
    ];
    if (context) notes.push(`Use this exchange only to identify the exact line's speaker, referent and action: ${context}`);
    if (!authored) {
      notes.push(`If consistent with the line and exchange, use ${settings[place] || 'an everyday setting'}, ${light} lighting and ${moods[mood] || 'a natural reaction'}; the visual beat is ${action}.`);
    }
    notes.push('If the line mentions a number, time, direction, possession or location, make that detail unmistakable using the scene itself.');
    return { id, text, direction: notes.join(' ') };
  });
}

function newCoursePlan({ ids, directions }) {
  return courseWords.filter(card => card.origin === 'new' && !card.image)
    .map(card => ({ id: `n-${card.rank}`, text: card.example }))
    .filter(card => !ids || ids.has(card.id))
    .map(({ id, text }, index) => {
      const shot = directions[id] ?? `Use ${lenses[index % lenses.length]}. Show the actual people, action and specific objects from this exact line.`;
      return { id, text, direction: `The teaching line is ${JSON.stringify(text)}. ${shot}` };
    });
}

function contactSheets(records, grid) {
  const columns = grid ?? 3;
  const maximumRows = grid ?? 3;
  const capacity = columns * maximumRows;
  return Array.from({ length: Math.ceil(records.length / capacity) }, (_, index) => {
    const group = records.slice(index * capacity, (index + 1) * capacity);
    const rows = grid ?? Math.ceil(group.length / columns);
    const cards = Array.from({ length: rows * columns }, (_, panel) => group[panel] ?? null);
    const shotNotes = cards.map((card, index) => `${index + 1}. ${card ? card.direction : 'Leave this entire cell blank.'}`);
    const prompt = [
      `Make a production sheet of ${columns} equal columns by ${rows} equal rows. Each cell is an independent landscape 3:2 film frame. Divide at exact equal fractions on both axes with straight seams and no gutters.`,
      'Use original, refined family-feature 3D animation with cinematic light, tangible materials, strong expressions, and varied cast, framing and everyday settings. Keep people, gestures and meaning-bearing objects within the centre of each frame.',
      'Anatomy must be exact: one head, two arms and two legs per person, five fingers per hand. Every limb connects to the body without breaks. Never draw extra hands, floating arms, merged fingers or a third arm behind the body.',
      'Each arm leaves its own shoulder on the same side of the chest, never the opposite shoulder, and never crosses behind the neck or through the torso. A hand never appears without a continuous arm.',
      'Keep both shoulders inside the frame or clearly hidden by the body. No logos, badges, emblems, lettering or patterns on clothing, props or walls.',
      'Use the example line as direction. Never print it, add a speech balloon or use a logo. A number on a clock, sign or other prop is fine when essential to the story.',
      'Place panels in reading order from left to right, then top to bottom. Do not combine or reorder scenes.',
      ...shotNotes,
    ].join('\n');
    const key = createHash('sha256').update(JSON.stringify({ cards, prompt })).digest('hex').slice(0, 16);
    return { key, columns, rows, cards, prompt };
  });
}

const args = process.argv.slice(2);
if (args.length) {
  const directions = {};
  const ids = new Set();
  let sheets = false;
  let newCourse = false;
  let grid;
  let limit;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--directions') Object.assign(directions, JSON.parse(readFileSync(args[++index], 'utf8')));
    else if (arg === '--sheets') sheets = true;
    else if (arg === '--course-new') newCourse = true;
    else if (arg === '--grid') {
      const option = args[++index];
      if (!['1x1', '2x2'].includes(option)) throw new Error('Use grid 1x1 or 2x2.');
      grid = Number(option[0]);
    }
    else if (arg === '--limit') {
      limit = Number(args[++index]);
      if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error('Use a positive integer with --limit.');
    } else if (arg !== '--all') ids.add(arg);
  }
  const select = newCourse ? newCoursePlan : plan;
  const records = select({ ids: ids.size ? ids : undefined, directions }).slice(0, limit);
  for (const record of sheets ? contactSheets(records, newCourse ? grid ?? 2 : undefined) : records) console.log(JSON.stringify(record));
}
