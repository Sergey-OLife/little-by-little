import { dialogueById, words } from './course.mjs';

const techniques = {
  first: { title: 'Первая фраза', description: 'Начните разговор за 30 секунд.' },
  mini: { title: 'Мини-диалог', description: 'Ответьте собеседнику. Если нужно, откройте шаблон.' },
  monologue: { title: 'Монолог', description: 'Говорите на одну тему от одной до трёх минут.' },
  aside: { title: 'Экран в сторону', description: 'Переведите предложение вслух и сверьтесь с образцом.' },
};

const prompts = {
  first: [
    'Вы впервые встретили нового коллегу. Поздоровайтесь и задайте ему простой вопрос.',
    'Вы в кафе и готовы заказать. Обратитесь к официанту и назовите заказ.',
    'Вы вышли из поезда. Спросите у прохожего, как дойти до центра.',
  ],
  mini: ['1', '26', '41'].map(id => dialogueById.get(id)),
  monologue: [
    'Расскажите о своём обычном утре. Что вы делаете сначала, а что потом?',
    'Опишите место, где вам нравится проводить выходные. Что там есть и чем вы там занимаетесь?',
    'Вспомните недавнюю поездку. Куда вы ездили, с кем и что запомнили?',
  ],
  aside: [5, 12, 3, 37, 48, 57].map(rank => words[rank - 1]),
};

export function createSpeechPractice({ main, render, back, heading, link, button, aud, ipa, esc }) {
  let view;
  let timer;
  const action = (label, name, kind = '') => button(label, 'speaking-' + name, '', kind);
  const task = () => prompts[view.mode][view.index];
  const current = run => {
    const [page, mode] = window.location.hash.split('/');
    return view === run && page === '#speaking' && mode === run.mode;
  };

  function reset() {
    window.clearTimeout(timer);
    const previous = view;
    view = null;
    if (!previous) return;
    stopRecording(previous);
    if (previous.audioUrl) window.URL.revokeObjectURL(previous.audioUrl);
  }

  function restart(index = 0, duration = 60) {
    const mode = view.mode;
    reset();
    view = { mode, index, duration, phase: 'ready', draft: '' };
    draw();
  }

  function draw(selector = '.speaking-panel h2') {
    render();
    (main.querySelector(selector) ?? main).focus({ preventScroll: true });
  }

  function draftInput(label) {
    return `<label class="speaking-input" for="speech-draft">${label}</label>
      <textarea id="speech-draft" class="speaking-input" rows="3" maxlength="400" data-speech-draft lang="en-GB" spellcheck="false">${esc(view.draft)}</textarea>`;
  }

  function timeLeft() {
    return Math.max(0, Math.ceil((view.deadline - Date.now()) / 1000));
  }

  function clockLabel(seconds) {
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function timedPage() {
    const first = view.mode === 'first';
    const topic = `<p class="speaking-cue">${task()}</p>`;
    if (view.phase === 'done') {
      return `<h2 tabindex="-1">${view.expired ? 'Время вышло' : 'Попытка завершена'}</h2>${topic}
        ${view.draft ? `<p lang="en-GB">${esc(view.draft)}</p>` : ''}
        ${view.audioUrl ? `<p id="speech-playback-label">Прослушайте свою запись</p>
          <audio id="speech-playback" controls aria-labelledby="speech-playback-label" src="${esc(view.audioUrl)}"></audio>` : ''}
        ${view.recordingPending ? '<p role="status">Готовим запись к прослушиванию.</p>' : ''}
        ${view.error ? `<p role="status">${view.error}</p>` : ''}
        <div class="lesson-actions">${action('Следующая тема', 'next')}${action('Повторить попытку', 'retry', 'light')}</div>`;
    }
    if (view.phase === 'running') {
      return `<h2 tabindex="-1">${first ? 'Начните разговор' : 'Говорите вслух'}</h2>${topic}
        <p>Осталось · <strong id="speech-clock">${clockLabel(timeLeft())}</strong></p>
        ${first ? draftInput('Ваша первая фраза') : view.recorder ? '<p class="muted">Идёт запись голоса.</p>' : ''}
        <div class="lesson-actions">${action('Завершить', 'finish', 'light')}</div>`;
    }
    if (view.phase === 'permission') {
      return `<h2 tabindex="-1">Доступ к микрофону</h2><p>Разрешите запись в окне браузера.</p>
        <div class="lesson-actions">${action('Отмена', 'retry', 'light')}</div>`;
    }
    return `<h2 tabindex="-1">Тема</h2>${topic}
      ${first ? '' : `<label for="speech-duration">Длительность</label>
        <select id="speech-duration">${[60, 120, 180].map((value, index) =>
          `<option value="${value}"${view.duration === value ? ' selected' : ''}>${['1 минута', '2 минуты', '3 минуты'][index]}</option>`).join('')}</select>
        <p class="muted">Запись доступна здесь для самопроверки до выхода из упражнения.</p>`}
      ${view.error ? `<p role="status">${view.error}</p>` : ''}
      <div class="lesson-actions">${action(first ? 'Начать · 30 секунд' : 'Начать без записи', 'start')}
        ${first ? '' : action('Начать с записью', 'record', 'light')}</div>`;
  }

  function miniPage() {
    const dialogue = task();
    const [opening, reply, followUp] = dialogue.turns;
    const clip = index => aud('dialogue:' + dialogue.id + ':' + index, 'Прослушать реплику');
    const done = view.phase === 'done';
    return `<h2 tabindex="-1">${esc(dialogue.title)}</h2>
      <ol class="speaking-turns">
        <li><span><strong>Собеседник</strong><span lang="en-GB">${esc(opening.en)}</span></span>${clip(0)}</li>
        <li><div><strong>Ваш ответ</strong>${done ?
          `${view.draft ? `<p lang="en-GB">${esc(view.draft)}</p>` : ''}
          <p>Вариант · <span lang="en-GB">${esc(reply.en)}</span> ${clip(1)}</p>` :
          `<p class="muted">${esc(reply.ru)}</p>${draftInput('Ответьте вслух или напишите ответ')}
          <div class="lesson-actions">${action('Следующая реплика', 'reveal')}${view.panic ? '' : action('Паника', 'panic', 'light')}</div>
          ${view.panic ? `<p id="panic-reply" tabindex="-1">Шаблон · <span lang="en-GB">${esc(reply.en)}</span> ${clip(1)}</p>` : ''}`}</div></li>
        ${done ? `<li tabindex="-1"><span><strong>Продолжение</strong><span lang="en-GB">${esc(followUp.en)}</span></span>${clip(2)}</li>` : ''}
      </ol>
      ${done ? `<div class="lesson-actions">${action('Следующая ситуация', 'next')}</div>` : ''}`;
  }

  function asidePage() {
    const word = task();
    const { translation, sentence } = word.example;
    const done = view.phase === 'done';
    return `<h2 tabindex="-1">${done ? 'Сверьтесь с образцом' : 'Переведите вслух'}</h2>
      <p class="speaking-cue">${esc(translation)}</p>
      ${done ? `<p lang="en-GB"><strong>${esc(sentence)}</strong> ${aud('example:' + word.rank, 'Прослушать предложение')}</p>
        ${ipa(word.details[1], 'Транскрипция предложения')}` : ''}
      <div class="lesson-actions">${done ? action('Следующее предложение', 'next') : action('Показать английский вариант', 'reveal')}</div>`;
  }

  function page(mode) {
    if (!Object.hasOwn(techniques, mode)) return back('К курсу', 'course') + heading('Речевые техники') +
      `<div class="lesson-grid">${Object.entries(techniques).map(([id, technique]) =>
        `<a class="lesson-tile" href="#speaking/${id}"><h2>${technique.title}</h2><p>${technique.description}</p></a>`).join('')}</div>`;
    view ??= { mode, index: 0, duration: 60, phase: 'ready', draft: '' };
    const technique = techniques[mode];
    return back('Речевые техники', 'speaking') + heading(technique.title, technique.description) +
      `<section class="panel speaking-panel">${mode === 'mini' ? miniPage() : mode === 'aside' ? asidePage() : timedPage()}</section>`;
  }

  function tick() {
    window.clearTimeout(timer);
    if (!view || view.phase !== 'running' || !current(view)) return;
    const seconds = timeLeft();
    if (seconds === 0) {
      finish(true);
      return;
    }
    const display = main.querySelector('#speech-clock');
    if (display) display.textContent = clockLabel(seconds);
    timer = window.setTimeout(tick, Math.min(1000, view.deadline - Date.now()));
  }

  function start() {
    view.phase = 'running';
    view.deadline = Date.now() + (view.mode === 'first' ? 30 : view.duration) * 1000;
    draw(view.mode === 'first' ? '#speech-draft' : undefined);
    tick();
  }

  function finish(expired) {
    window.clearTimeout(timer);
    view.phase = 'done';
    view.expired = expired;
    stopRecording(view);
    draw();
  }

  function stopRecording(run) {
    const recorder = run.recorder;
    run.recorder = null;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    run.stream?.getTracks().forEach(track => track.stop());
    run.stream = null;
  }

  async function record(run) {
    run.phase = 'permission';
    delete run.error;
    draw();
    try {
      if (!window.MediaRecorder || !window.navigator.mediaDevices?.getUserMedia) throw new Error('Recording unavailable');
      const stream = await window.navigator.mediaDevices.getUserMedia({ audio: true });
      if (!current(run)) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      run.stream = stream;
      const recorder = run.recorder = new window.MediaRecorder(stream);
      const chunks = [];
      recorder.addEventListener('dataavailable', event => {
        if (current(run) && event.data.size) chunks.push(event.data);
      });
      recorder.addEventListener('error', () => {
        run.error = 'Запись прервалась.';
        stopRecording(run);
      }, { once: true });
      recorder.addEventListener('stop', () => {
        stopRecording(run);
        if (!current(run)) return;
        if (chunks.length) run.audioUrl = window.URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
        else run.error = 'В записи нет звука. Можно повторить попытку.';
        run.recordingPending = false;
        if (run.phase === 'done') render();
      }, { once: true });
      recorder.start();
      run.recordingPending = true;
      start();
    } catch {
      stopRecording(run);
      if (!current(run)) return;
      run.phase = 'ready';
      run.error = 'Микрофон недоступен. Можно начать монолог без записи.';
      draw();
    }
  }

  function handle(name) {
    if (!view || !current(view)) return;
    const { mode, phase, index, duration } = view;
    if (name === 'next' && phase === 'done') restart((index + 1) % prompts[mode].length, duration);
    if (name === 'retry') restart(index, duration);
    if (name === 'start' && phase === 'ready') start();
    if (name === 'record' && mode === 'monologue' && phase === 'ready') void record(view);
    if (name === 'finish' && phase === 'running') finish(timeLeft() === 0);
    if (name === 'panic' && mode === 'mini' && phase === 'ready') {
      view.panic = true;
      draw('#panic-reply');
    }
    if (name === 'reveal' && phase === 'ready' && (mode === 'mini' || mode === 'aside')) {
      view.phase = 'done';
      draw(mode === 'mini' ? '.speaking-turns li:last-child' : undefined);
    }
  }

  function setDuration(value) {
    if (view?.mode === 'monologue' && view.phase === 'ready' && [60, 120, 180].includes(value)) view.duration = value;
  }

  function setDraft(value) {
    if (view) view.draft = value;
  }

  return { page, tick, handle, reset, setDraft, setDuration };
}
