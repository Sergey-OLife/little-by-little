import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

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

const args = process.argv.slice(2);
if (args.length) {
  const directions = {};
  const ids = new Set();
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '--directions') Object.assign(directions, JSON.parse(readFileSync(args[++index], 'utf8')));
    else if (args[index] !== '--all') ids.add(args[index]);
  }
  const records = plan({ ids: ids.size ? ids : undefined, directions });
  for (const record of records) console.log(JSON.stringify(record));
}
