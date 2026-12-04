import { dialogues } from './data/dialogues.mjs';

export const dialoguesById = new Map(dialogues.map(dialogue => [dialogue.id, dialogue]));

const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' });
const plural = new Intl.PluralRules('ru');
const turnCount = count => count + ' ' + (
  { one: 'реплика', few: 'реплики', many: 'реплик' }[plural.select(count)] ?? 'реплики'
);

function element(tag, { text, className } = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function createDialogueScreen({ getProgress, soundEnabled, complete }) {
  const el = id => document.getElementById(id);
  const screen = el('dialogue-screen');
  const list = el('dialogue-list');
  const reader = el('dialogue-reader');
  const title = el('dialogue-title');
  const turns = el('dialogue-turns');
  const next = el('dialogue-next');
  const finish = el('dialogue-finish');
  const completion = el('dialogue-completion');
  const playAll = el('dialogue-play-all');
  const status = el('dialogue-audio-status');
  const completionLabels = new Map();
  let active;
  let clip;
  let playingAll = false;

  for (const { id, title, turns } of dialogues) {
    const link = element('a', { className: 'dialogue-link' });
    link.href = '#dialogues/' + id;
    const label = element('span', { text: turnCount(turns.length), className: 'dialogue-meta' });
    link.append(element('strong', { text: title }), label);
    completionLabels.set(id, label);
    const item = element('li');
    item.append(link);
    el('dialogue-links').append(item);
  }

  function stop() {
    const previous = clip;
    clip = undefined;
    previous?.pause();
    playingAll = false;
    playAll.textContent = 'Слушать весь диалог';
    status.textContent = '';
  }

  function update() {
    const progress = getProgress();
    for (const { id, turns } of dialogues) {
      completionLabels.get(id).textContent =
        turnCount(turns.length) + (progress[id] ? ' · Пройдено' : '');
    }
    const completedAt = progress[active?.id]?.completedAt;
    completion.hidden = !completedAt;
    completion.textContent = completedAt ? 'Пройдено · ' + date.format(new Date(completedAt)) : '';
    finish.hidden = !active || turns.children.length < active.turns.length || Boolean(completedAt);
    next.hidden = !active || turns.children.length >= active.turns.length;
    playAll.hidden = !soundEnabled();
    for (const button of turns.querySelectorAll('.audio-button')) button.hidden = !soundEnabled();
    if (!soundEnabled()) stop();
  }

  function revealThrough(index) {
    while (turns.children.length <= index) {
      const currentIndex = turns.children.length;
      const { en, ru, analysis } = active.turns[currentIndex];
      const item = element('li');
      const line = element('p', { text: en, className: 'dialogue-en' });
      line.lang = 'en-GB';
      line.tabIndex = -1;
      const controls = element('div', { className: 'dialogue-controls' });
      const listen = element('button', { text: 'Слушать', className: 'audio-button' });
      listen.type = 'button';
      listen.addEventListener('click', () => play(currentIndex, false));
      const toggle = element('button', { text: 'Показать перевод', className: 'text-button' });
      toggle.type = 'button';
      const details = element('div', { className: 'dialogue-details' });
      details.id = 'dialogue-translation-' + (currentIndex + 1);
      details.hidden = true;
      details.append(
        element('p', { text: ru }),
        element('h3', { text: 'Разбор' }),
        element('p', { text: analysis }),
      );
      toggle.setAttribute('aria-controls', details.id);
      toggle.setAttribute('aria-expanded', 'false');
      toggle.addEventListener('click', () => {
        details.hidden = !details.hidden;
        toggle.setAttribute('aria-expanded', String(!details.hidden));
        toggle.textContent = details.hidden ? 'Показать перевод' : 'Скрыть перевод';
      });
      controls.append(listen, toggle);
      item.append(line, controls, details);
      turns.append(item);
    }
    update();
  }

  function play(start, all) {
    stop();
    if (!soundEnabled()) return;
    playingAll = all;
    if (all) playAll.textContent = 'Остановить';
    let index = start;
    const player = new window.Audio(active.turns[index].audio);
    clip = player;
    const failed = () => {
      if (clip !== player) return;
      stop();
      status.textContent = 'Не удалось воспроизвести запись. Попробуйте ещё раз.';
    };
    player.addEventListener('error', failed);
    player.addEventListener('ended', () => {
      if (clip !== player) return;
      index += 1;
      if (!playingAll || index >= active.turns.length) {
        stop();
        return;
      }
      revealThrough(index);
      player.src = active.turns[index].audio;
      player.play().catch(failed);
    });
    player.play().catch(failed);
  }

  next.addEventListener('click', () => {
    revealThrough(turns.children.length);
    turns.lastElementChild.firstElementChild.focus();
  });
  finish.addEventListener('click', () => {
    if (finish.hidden) return;
    complete(active.id);
    update();
    completion.focus();
  });
  playAll.addEventListener('click', () => {
    if (playingAll) stop();
    else play(0, true);
  });

  return {
    show(id) {
      stop();
      active = dialoguesById.get(id);
      screen.hidden = false;
      list.hidden = Boolean(active);
      reader.hidden = !active;
      turns.replaceChildren();
      if (active) {
        title.textContent = active.title;
        revealThrough(0);
        title.focus();
      } else {
        update();
        el('dialogues-title').focus();
      }
    },
    hide() {
      stop();
      screen.hidden = true;
    },
    update,
  };
}
