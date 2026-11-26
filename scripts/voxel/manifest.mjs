import { readFileSync, writeFileSync } from 'node:fs';
import { allCards, words } from '../../dist/course.mjs';
import { phrases, sceneById } from '../../dist/pilot.mjs';

const directory = new URL('../../reproducibility/illustrations/', import.meta.url);
const banks = ['base', 'voa', 'spoken'].map(name => JSON.parse(readFileSync(new URL(name + '.json', directory), 'utf8')));
const choices = Object.assign({}, ...banks);
const topicLocations = {
  'Знакомство': 'community', 'Дом и близкие': 'home', 'Еда': 'cafe',
  'В городе и в дороге': 'street', 'Покупки и услуги': 'shop', 'Планы и события': 'meeting',
  'Самочувствие и помощь': 'hospital', 'Здоровье': 'hospital', 'Новости': 'office',
  'Учёба и работа': 'school', 'Город и службы': 'city', 'Природа и наука': 'park',
  'Поездки': 'station', 'Сообщество': 'community', 'Дома': 'home', 'В городе': 'street',
  'В дороге': 'station', 'На работе': 'office', 'Еда и покупки': 'shop', 'Люди и планы': 'meeting',
};
const familiarSettings = [
  ['station', /\b(?:trains?|railway|stations?|platform|timetable)\b/],
  ['airport', /\b(?:airport|flights?|airplane|plane)\b/],
  ['bedroom', /\b(?:beds?|bedroom|asleep|homework before bed)\b/],
  ['kitchen', /\b(?:fridge|kitchen|making breakfast|cook dinner)\b/],
  ['hospital', /\b(?:hospitals?|nurse|doctor|clinic|fever|patient)\b/],
  ['school', /\b(?:school|college|classroom|students?|homework|teacher)\b/],
  ['river', /\b(?:river|stream|swim|swimming)\b/],
  ['coast', /\b(?:beach|harbour|ocean|shore|sea)\b/],
  ['court', /\b(?:judge|court|trial|lawyer)\b/],
  ['hotel', /\b(?:hotels?|reception)\b/],
  ['farm', /\b(?:cows?|fields?|farm|crops?|horse)\b/],
  ['workshop', /\b(?:repair|factory|tools|machine|equipment)\b/],
  ['sports', /\b(?:football|race|tournament|match|players?)\b/],
  ['library', /\b(?:library|shelf|shelves|borrow\s+a\s+book)\b/],
  ['cafe', /\b(?:coffee|menu|restaurant|tables? for two|waiter|order lunch)\b/],
  ['shop', /\b(?:shop|store|fitting|shopping|customer)\b/],
  ['office', /\b(?:work|meeting|office|colleague|manager|report)\b/],
  ['park', /\b(?:park|trees|garden)\b/],
  ['street', /\b(?:bus|street|corner|traffic|road|directions|turn left|turn right)\b/],
];
const objects = {
  train: /\b(?:trains?|railway|stations?|platform)\b/, bus: /\b(?:buses?|bus stop)\b/,
  car: /\b(?:cars?|drive|traffic|parking)\b/, bicycle: /\b(?:bikes?|bicycle|cycling)\b/,
  truck: /\b(?:lorry|trucks?)\b/, plane: /\b(?:airport|flights?|plane)\b/, boat: /\b(?:ferry|boats?)\b/,
  sign: /\b(?:signs?|directions|corners?)\b/, map: /\b(?:maps?|turn (?:left|right)|how far)\b/,
  tickets: /\b(?:tickets?|fare)\b/, suitcase: /\b(?:luggage|suitcase|journey)\b/,
  shop: /\b(?:shops?|stores?)\b/, hospital: /\b(?:hospitals?|clinics?)\b/, school: /\b(?:school|college)\b/,
  house: /\b(?:houses?|small town|live down)\b/, table: /\b(?:tables?|set the table)\b/,
  cup: /\b(?:cups?|tea|coffee|hot drinks?)\b/, glass: /\b(?:glasses?|water|wine|soda|juice)\b/,
  bread: /\b(?:bread|toast|sandwich)\b/, milk: /\bmilk\b/, cake: /\b(?:cake|dessert|party)\b/,
  food: /\b(?:chicken|fish|breakfast|rice|food|lunch|dinner|meal|menu|cheese)\b/,
  phone: /\b(?:phones?|call |text(?: me)?|ring |messages?)\b/, keys: /\bkeys?\b/, bag: /\b(?:bags?|backpack)\b/,
  gift: /\b(?:birthday|gift|present)\b/, coat: /\b(?:coats?|jacket|clothes|clothing|try it on)\b/,
  shoes: /\b(?:shoes?|boots|socks)\b/, umbrella: /\b(?:umbrella|rain|raining)\b/,
  chair: /\b(?:chair|chairs?|seats?|sit down)\b/, sofa: /\b(?:sofa|couch)\b/, bed: /\b(?:bed|beds|sleep|asleep)\b/,
  door: /\b(?:doors?|come in|knock)\b/, window: /\bwindows?\b/, lamp: /\b(?:lamps?|turn off the light)\b/,
  book: /\b(?:books?|read|word|library)\b/, picture: /\b(?:pictures?|photo|photos|painting)\b/,
  paper: /\b(?:papers?|page|write|print|newspaper)\b/, notebook: /\b(?:homework|note|notes|notebook)\b/,
  board: /\b(?:boards?|classes?|lesson)\b/, camera: /\b(?:camera|picture|photos?|photograph)\b/,
  clock: /\b(?:clocks?|midnight|noon|time|after five|at seven|at nine)\b/,
  calendar: /\b(?:tomorrow|schedule|next week|appointment|on friday)\b/,
  dog: /\b(?:dog|dogs|puppy)\b/, cat: /\b(?:cats?|kitten)\b/, bird: /\b(?:birds?|singing outside)\b/,
  river: /\b(?:rivers?|shore|lake|stream)\b/, tree: /\b(?:trees?|park|wood|forest)\b/,
  flower: /\b(?:flower|flowers|garden)\b/, ball: /\b(?:balls?|tennis|volleyball|football)\b/,
  bridge: /\b(?:bridges?|cross the river)\b/, tools: /\b(?:repair|fix |tools)\b/,
  box: /\b(?:boxes|box|packages?|delivery)\b/, first_aid: /\b(?:doctor|nurse|patient|injury|health|clinic)\b/,
  medicine: /\b(?:medicine|drug|pill|fever|pain)\b/, clipboard: /\b(?:hospital|meeting|report|booked|appointment)\b/,
  laptop: /\b(?:office|works?|information|computer|online)\b/, money: /\b(?:money|pay |card|price|cost|sale|coins|cash|bill)\b/,
  ballot: /\b(?:vote|voted|election)\b/, camera2: /\b(?:reporter|film|movie|interview|news)\b/,
  arrows: /\b(?:directions|turn right|turn left|from here|short walk)\b/, fire: /\b(?:fires?|smoke)\b/,
};
const extraDefaults = {
  station: ['train','clock'], street: ['sign','streetlight'], cafe: ['cup','table'], shop: ['bag','trolley'],
  home: ['chair','picture'], kitchen: ['food','table'], hospital: ['first_aid','clipboard'],
  sports: ['ball','trophy'], office: ['laptop','calendar'], community: ['bench','picture'],
  school: ['book','board'], meeting: ['calendar','clock'], city: ['sign','bridge'],
  park: ['tree','bench'], bedroom: ['bed','lamp'], river: ['river','boat'], coast: ['boat','map'],
  airport: ['plane','suitcase'], court: ['gavel','scales'], library: ['book','stack'], workshop: ['tools','toolbox'],
  hotel: ['door','suitcase'], farm: ['fence','tree'],
};
const alias = { tickets: 'ticket', gift: 'present', camera2: 'camera' };
const actions = [
  ['phone', /\b(?:call (?:you|me|her|him)|ring (?:me|you)|on the phone)\b/],
  ['cook', /\b(?:cook|making breakfast)\b/],
  ['close', /\b(?:closed|close)\b/], ['open', /\bopen\b/],
  ['write', /\b(?:write|wrote|fill in|sign this)\b/], ['read', /\b(?:read|page|book to)\b/],
  ['shop', /\b(?:pay|bought|buy|order|cost|how much|try it on)\b/],
  ['help', /\b(?:help|need a hand|need me)\b/], ['swim', /\b(?:swim|swimming|swam)\b/],
  ['wait', /\b(?:wait|not here yet|late)\b/], ['sit', /\b(?:sit |seat|sat)\b/],
  ['give', /\b(?:give|hand |bring )\b/], ['carry', /\b(?:carry|took the bag)\b/],
  ['walk', /\b(?:walk|on foot|come this way)\b/], ['point', /\b(?:look|where|turn |over there|under|next to|here it is)\b/],
  ['rest', /\b(?:rest|tired|sleep)\b/], ['listen', /\b(?:repeat|listen|hear)\b/],
];
const moodRules = [
  ['worried', /\b(?:hurt|pain|late|lost|wrong|sad|trouble|fever)\b/],
  ['tired', /\b(?:tired|long day|exhausted)\b/],
  ['upset', /\b(?:angry|upset|unfair)\b/], ['proud', /\b(?:award|won|passed|finished|proud)\b/],
  ['bright', /\b(?:thanks|thank you|fine|great|like|love|perfect|wonderful|hello|welcome)\b/],
];
const times = [
  ['night', /\b(?:midnight|night|dark)\b/], ['rain', /\b(?:rain|raining|storm)\b/],
  ['winter', /\b(?:snow|snowing|freezing|winter|cold and)\b/],
  ['evening', /\b(?:evening|sunset|after dinner)\b/], ['sunrise', /\b(?:early in the morning|sunrise)\b/],
];

function match(rule, text) {
  return rule.find(([, pattern]) => pattern.test(text))?.[0];
}

function describe(answer, previous, full, fallback, lockLocation = false) {
  const text = answer.toLowerCase(), prompt = previous.toLowerCase(), setting = full.toLowerCase();
  // A short answer can refer to an earlier turn; the answer gets highest weight.
  const scores = Object.entries(objects).map(([object, pattern]) => [
    alias[object] || object,
    (pattern.test(text) ? 11 : 0) + (pattern.test(prompt) ? 5 : 0) + (pattern.test(setting) ? 2 : 0),
  ]);
  const matched = [...new Set(scores.filter(([, weight])=>weight > 0)
    .sort((a,b)=>b[1]-a[1]).map(([object])=>object))].slice(0,3);
  const location = lockLocation ? fallback : match(familiarSettings,text) ||
    match(familiarSettings,prompt) || match(familiarSettings,setting) || fallback;
  const mood = match(moodRules,text) || (answer.endsWith('?') ? 'curious' : 'calm');
  const action = match(actions,text) || match(actions,prompt) || 'talk';
  return [location,matched.length ? matched : extraDefaults[location], action,mood,
    match(times,text) || match(times,prompt) || 'day'];
}

const records = words.map(w => ({ id: 'w-' + w.rank, text: w.example.sentence, scene: choices[w.rank] }));
for (const card of allCards.filter(item => item.dialogue)) {
  const turns=card.dialogue.turns;
  const text = turns[card.turn].en;
  const previous = turns[card.turn-1].en;
  const full = turns.map(turn => turn.en).join(' ');
  const place = topicLocations[card.dialogue.topic];
  records.push({id: 'd-' + card.dialogue.id + '-' + card.turn, text, context: previous + ' ' + full, scene: describe(text, previous, full, place)});
}
const pilotLocations = { cafe: 'cafe', transport: 'station', shop: 'shop', meeting: 'meeting', home: 'home', directions: 'street' };
for (const phrase of phrases) {
  const scene=sceneById.get(phrase.sceneId);
  const context=scene.practice.lines.map(([en])=>en).join(' ');
  records.push({id:'p-' + phrase.id,text:phrase.answer,context,scene:describe(phrase.answer, '', context,pilotLocations[scene.id],true)});
}

const missing = records.filter(record=>!record.scene || !record.scene[1].length);
if (missing.length) throw new Error('Missing illustration settings for ' + missing.map(x=>x.id).join(', '));
writeFileSync(new URL('scenes.jsonl', directory), records.map(record=>JSON.stringify(record)).join('\n')+'\n');
console.log('Prepared ' + records.length + ' scene records.');
