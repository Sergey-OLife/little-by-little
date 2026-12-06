import { budgets, windows, scenes, sceneById, phraseById, phrases, emptyPilot, sceneProgress, setScene,
  logSeconds, checkAvailable, firstChoice, sceneDone, phraseAvailable, pilotDue, matchesPhrase } from './pilot.mjs';
import { Rating, dayKey, intervalText, reviewChoices, timeOf } from './schedule.mjs';

export function createPilotUI(api) {
  const { esc, icon, ipa, aud, button, link, back, heading, examplePanel, analysisPanel, exampleCaption, sceneImage } = api;
  let view;

  const pilotState = () => api.state().pilot || emptyPilot();
  const getProgress = id => sceneProgress(pilotState(), id);
  const go = target => { location.hash = target; };
  const audio = (id, label) => aud('pilot:' + id, label);
  const levelCopy = { A0: 'Соберите фразу', A1: 'Замените часть фразы', A2: 'Ответьте в ситуации' };
  const action = (label, name, value = '', kind = '') =>
    button(label, 'pilot-' + name, value === '' ? '' : 'data-value="' + esc(value) + '"', kind);
  const choices = (list, offset) => '<div class="pilot-choices">' + firstChoice(list, offset).map(({ label, index }) =>
    action(esc(label), 'choose', String(index), 'light')).join('') + '</div>';
  const field = label => '<form id="pilot-answer" class="response-form"><label for="pilot-field">' + label +
    '</label><div><input id="pilot-field" name="answer" lang="en-GB" spellcheck="false" autocomplete="off" required>' +
    '<button class="btn" type="submit">Проверить</button></div></form>';
  const seconds = () => Math.max(0, (Date.now() - view.started) / 1000);

  function focusStep() {
    api.render();
    document.querySelector('#pilot-step')?.focus({ preventScroll: true });
  }

  function switchStep(step) {
    Object.assign(view, { step, heard: false, answer: undefined, placed: [], started: Date.now() });
    focusStep();
  }

  function save(work) {
    const current = view;
    const elapsed = seconds();
    api.mutate(state => {
      if (view !== current) return;
      const now = new Date();
      const pilot = state.pilot ||= emptyPilot();
      logSeconds(pilot, now, elapsed);
      work(state, pilot, now);
    });
    current.started = Date.now();
  }

  function markTask(task, result) {
    const id = view.scene.id;
    save((_state, pilot, now) => {
      const progress = setScene(pilot, id);
      progress.tasks[task] ??= result;
      if (sceneDone(progress)) progress.finished ??= dayKey(now);
    });
  }

  function markCheck(property, value) {
    const { scene, days } = view;
    save((_state, pilot, now) => {
      const progress = setScene(pilot, scene.id);
      if (!checkAvailable(progress, days, now)) return;
      const check = progress.checks[days] ||= {};
      check[property] ??= value;
      if (['word', 'heard', 'production'].every(key => key in check)) check.finished ??= dayKey(now);
    });
  }

  function plan(today) {
    const minutes = api.state().settings.pilotMinutes;
    const spent = pilotState().days[dayKey(today)] || 0;
    const time = spent < 60 ? (spent ? 'меньше минуты' : '0 мин') : Math.floor(spent / 60) + ' мин';
    return 'Сегодня · ' + time + ' из ' + minutes + ' мин. Можно остановиться после любого задания.';
  }

  function hub(now) {
    const state = api.state();
    const due = pilotDue(state.cards, now);
    const available = phrases.filter(phrase => phraseAvailable(phrase, state));
    return back('План на сегодня', 'today') + heading('Английский в ситуациях', 'Послушайте, разберите и скажите свою фразу.') +
      '<section class="panel pilot-panel"><p>' + plan(now) + '</p><div class="lesson-actions">' +
      link('Настроить время', 'settings', 'light') +
      (due.length ? link('Повторить фразы · ' + due.length, 'pilot/due') : '') + '</div></section>' +
      '<div class="lesson-grid pilot-situations">' + scenes.map((scene, index) => {
        const progress = getProgress(scene.id);
        const checks = windows.filter(days => checkAvailable(progress, days, now));
        return '<section class="panel pilot-tile"><h2>' + esc(scene.title) + '</h2><p>' + esc(scene.intro) + '</p>' +
          '<div class="lesson-actions">' + link(progress.finished ? 'Открыть ещё раз' : progress.seen ? 'Продолжить' : 'Начать', 'pilot/' + scene.id, index ? 'light' : '') +
          checks.map(days => link(progress.checks[days]?.finished ? 'Итог · день ' + days : 'Проверка · день ' + days,
            'pilot/' + scene.id + '/day' + days, 'light')).join('') + '</div></section>';
      }).join('') + '</div>' +
      (available.length ? '<section class="panel pilot-panel"><h2>Сказать фразу</h2><p>Фразы, которые уже доступны в тренировке.</p><div class="pilot-phrase-list">' +
        available.map(phrase => link(esc(phrase.cue), 'pilot/' + phrase.id, 'light')).join('') + '</div></section>' : '');
  }

  function header(title, body = '') {
    return '<h2 id="pilot-step" tabindex="-1">' + title + '</h2>' + (body ? '<p class="muted">' + body + '</p>' : '');
  }

  function phraseExample(task, audioId, translation = task.translation || task.cue.match(/«([^»]+)»/)?.[1] || task.cue) {
    const illustration = task.id ? sceneImage('p-' + task.id) : '';
    return '<section class="example"><p class="example-label">Пример</p>' + illustration + '<div class="answer-title"><strong lang="en-GB">' +
      esc(task.answer) + '</strong>' + audio(audioId, 'Прослушать английскую фразу') + '</div>' + exampleCaption(task.ipa, translation) +
      (task.alternatives?.length ? '<p class="example-label">Подходят и такие варианты</p><ul lang="en-GB">' +
        task.alternatives.map(value => '<li>' + esc(value) + '</li>').join('') + '</ul>' : '') + '</section>';
  }

  function response(task, message = '') {
    const matched = matchesPhrase(view.answer, task);
    return '<p role="status" class="feedback' + (matched ? ' correct' : '') + '">' +
      (message || (matched ? 'Совпало с одним из вариантов.' : 'Сверьте смысл и порядок слов. Подходящий вариант тоже можно засчитать.')) + '</p>' +
      '<p>Ваш ответ <strong lang="en-GB">' + esc(view.answer) + '</strong></p>';
  }

  function hintPanel(phrase, label) {
    if (view.hint) {
      return '<div class="word-details pilot-hint">' + (view.hintOpen ?
        '<p class="example-label">Подсказка</p>' + examplePanel(phrase.baseWord) +
        '<div class="lesson-actions">' + action('Скрыть подсказку', 'hint', '', 'light') + '</div>' :
        action(label, 'hint', '', 'light')) + '</div>';
    }
    if (view.hintAsked) {
      return '<div class="word-details pilot-hint"><p class="rating-label" id="pilot-hint-question">Вспомнили сами?</p>' +
        '<div class="lesson-actions">' + action('Да', 'hint', 'yes') + action('Нет', 'hint', 'no', 'light') + '</div></div>';
    }
    return '<div class="word-details pilot-hint">' + action(label, 'hint', '', 'light') + '</div>';
  }

  function phraseCard(phrase, inline) {
    const saved = api.state().cards[phrase.id];
    if (view.finished) return header('Ответ сохранён') + '<p>Следующее повторение ' + intervalText(new Date(), new Date(view.finished)) + '.</p>' +
      '<div class="lesson-actions">' + (inline ? action('Продолжить тренировку', 'dismiss') : view.fromDue ? link('Ещё фразы к повторению', 'pilot/due') :
        link('К ситуациям', 'pilot/' + phrase.sceneId + '/phrases', 'light')) + '</div>';
    const intro = header('Сказать фразу', esc(phrase.cue));
    if (view.answer === undefined) return intro + field('Скажите по-английски и запишите свой ответ') +
      hintPanel(phrase, 'Разобрать пример со знакомым словом') +
      (inline ? '<div class="lesson-actions">' + action('Дальше по словам', 'dismiss', '', 'light') + '</div>' : '');
    const canGrade = !saved || timeOf(saved.due) <= Date.now();
    const labels = [[Rating.Again, 'Не вспомнил'], [Rating.Hard, 'Трудно'], [Rating.Good, 'Вспомнил'], [Rating.Easy, 'Легко']];
    const allowed = view.hint === 'yes' ? [Rating.Again, Rating.Good] : view.hint === 'no' ? [Rating.Again] :
      labels.map(([rating]) => rating);
    const ratings = labels.filter(([rating]) => allowed.includes(rating));
    const now = new Date();
    const schedule = canGrade ? '<div class="ratings" role="group" aria-label="Как вспомнилась фраза">' + ratings.map(([rating, label]) =>
      action(label + '<small>' + intervalText(now, reviewChoices(saved, now)[rating].card.due) + '</small>', 'grade', String(rating), 'light')).join('') + '</div>' :
      '<p class="muted">Повторение по расписанию ' + intervalText(now, new Date(saved.due)) + '.</p>';
    return intro + response(phrase) + phraseExample(phrase, phrase.id) + analysisPanel([[phrase.answer, phrase.ru, phrase.en]]) +
      hintPanel(phrase, 'Ещё один пример со знакомым словом') + schedule +
      (inline ? '<div class="lesson-actions">' + action('Дальше по словам', 'dismiss', '', 'light') + '</div>' : '');
  }

  function inline(phrase) {
    if (view?.key !== 'inline-' + phrase.id) view = { key: 'inline-' + phrase.id, phrase, started: Date.now() };
    return '<section class="panel session-card pilot-panel">' + phraseCard(phrase, true) + '</section>';
  }

  function transcript(scene, part) {
    return '<ol class="pilot-transcript">' + scene[part].lines.map(([en, ru, phonetics], index) =>
      '<li><div><strong lang="en-GB">' + esc(en) + '</strong>' + audio(scene.id + '-' + part + '-' + index, 'Прослушать реплику ' + (index + 1)) +
      '</div>' + ipa(phonetics, 'Транскрипция реплики') + '<p>' + esc(ru) + '</p></li>').join('') + '</ol>';
  }

  function speedControl() {
    return '<label class="pilot-speed">Скорость <select id="pilot-rate"><option value="1">Обычная</option><option value="0.85"' +
      (view.speed === 0.85 ? ' selected' : '') + '>Медленнее</option></select></label>';
  }

  function listening(scene, part) {
    const task = scene[part];
    const target = scene.id + '-' + part;
    const sequence = aud('pilot-sequence:' + target + ':' + (task.lines.length - 1), 'Прослушать диалог');
    const title = part === 'practice' ? 'Первое прослушивание' : 'Новый короткий диалог';
    return header(title, esc(task.question)) + '<div class="pilot-audio"><span>Слушать диалог</span>' + sequence + speedControl() + '</div>' +
      (view.heard ? choices(task.choices, scenes.indexOf(scene) + (part === 'transfer' ? 1 : 0)) :
        '<p class="muted">Дослушайте до конца, чтобы ответить.</p>');
  }

  function listenFeedback(scene, part) {
    return header(part === 'practice' ? 'Послушайте с текстом' : 'Проверьте новый диалог',
      view.correct ? 'Смысл понят.' : 'Верный ответ — ' + esc(scene[part].choices[0]) + '.') +
      '<p>Найдите реплику, по которой понятен ответ, и повторите её вслух.</p><div class="pilot-audio"><span>Ответная реплика</span>' +
      audio(scene.id + '-' + part + '-' + scene[part].target, 'Прослушать ответную реплику') + speedControl() + '</div>' + transcript(scene, part) +
      analysisPanel([scene[part].analysis]) +
      '<div class="lesson-actions">' + action(part === 'practice' ? 'Дальше к новому диалогу' : 'Дальше к фразам', 'step',
        part === 'practice' ? 'transfer' : 'A0') + '</div>';
  }

  function grammar(scene, level) {
    const task = scene.grammar.find(item => item.level === level);
    const title = header(levelCopy[level], esc(task.cue));
    const answer = task.answer ?? task.parts.join(' ');
    if (view.answer === undefined) {
      if (level !== 'A0') return title + field('Ваш ответ по-английски');
      return title + '<p class="pilot-tray" aria-live="polite">' +
        (view.placed.map(i => esc(task.parts[i])).join(' ') || 'Упорядочьте части фразы.') +
        '</p><div class="pilot-choices">' + task.parts.map((_, i) => (i + 1) % task.parts.length).map(i =>
          view.placed.includes(i) ? '' : action(esc(task.parts[i]), 'place', String(i), 'light')).join('') + '</div>' +
        '<div class="lesson-actions">' + (view.placed.length ? action('Убрать последнюю часть', 'unplace', '', 'light') : '') +
        (view.placed.length === task.parts.length ? action('Проверить', 'check-order') : '') + '</div>';
    }
    const next = { A0: 'A1', A1: 'A2', A2: 'phrases' }[level];
    return title + response({ answer }) + phraseExample({ ...task, answer }, scene.id + '-' + level.toLowerCase()) +
      analysisPanel([[answer, task.ru, task.en]]) + '<div class="lesson-actions">' + action('Дальше', 'step', next) + '</div>';
  }

  function scenePage(scene) {
    if (view.step === 'phrases') return header('Фразы из этой ситуации', 'Каждую можно добавить в расписание после первого ответа.') +
      '<div class="pilot-phrase-list">' + scene.phrases.map(phrase => link(esc(phrase.cue), 'pilot/' + phrase.id, 'light')).join('') + '</div>' +
      '<div class="lesson-actions">' + link('К другим ситуациям', 'pilot') + '</div>';
    if (['A0', 'A1', 'A2'].includes(view.step)) return grammar(scene, view.step);
    if (view.step === 'practice' || view.step === 'transfer') return listening(scene, view.step);
    if (view.step === 'practice-text' || view.step === 'transfer-text') return listenFeedback(scene, view.step.replace('-text', ''));
    const unfamiliar = scene.words.filter(word => !api.state().passed['read-' + word.rank]);
    return header('Слова для этой ситуации', esc(scene.intro)) +
      (unfamiliar.length ? '<p>Быстро просмотрите слова, которые ещё не прошли в курсе. Прослушайте те, в которых сомневаетесь.</p><ul class="pilot-words">' +
        unfamiliar.map(word => '<li><strong lang="en-GB">' + esc(word.en) + '</strong> ' + ipa(word.details[0], 'Транскрипция слова') +
          aud('word:' + word.rank, 'Прослушать слово') + '<span>' + esc(word.ru.split(';')[0]) + '</span></li>').join('') + '</ul>' :
        '<p>Вы уже встречали нужные слова в курсе.</p>') +
      '<div class="lesson-actions">' + action('К диалогу', 'begin') + '</div>';
  }

  function checkWord(scene, days) {
    return scene.phrases[days === 7 ? 0 : scene.phrases.length - 1].baseWord;
  }

  function checkItem(scene, day, now) {
    const task = scene.checks['day' + day];
    const progress = getProgress(scene.id);
    if (!checkAvailable(progress, day, now)) return header('Проверка будет доступна на ' + day + '-й день после тренировки.');
    const result = progress.checks[day] || {};
    if (result.finished) return header('Итог проверки · день ' + day) + '<ul class="pilot-result">' +
      [['word', 'Слово'], ['heard', 'Смысл с первого прослушивания'], ['production', 'Своя фраза']].map(([key, label]) =>
        '<li>' + label + ' · <strong>' + (result[key] ? 'получилось' : 'нужна практика') + '</strong></li>').join('') + '</ul>' +
      '<section class="example"><p class="example-label">Реплика из проверки</p><div class="answer-title"><strong lang="en-GB">' +
      esc(task.audio) + '</strong>' + audio(scene.id + '-check-' + day, 'Прослушать реплику проверки') + '</div>' +
      ipa(task.ipa, 'Транскрипция реплики') + '<p>' + esc(task.choices[0]) + '</p></section>' +
      phraseExample(task.production, scene.id + '-check-response-' + day) + analysisPanel([[task.production.answer, task.production.ru, task.production.en]]);
    if (view.step === 'production-feedback') return header('Проверьте свою фразу') + response(task.production) +
      phraseExample(task.production, scene.id + '-check-response-' + day) + analysisPanel([[task.production.answer, task.production.ru, task.production.en]]) + '<div class="lesson-actions">' +
      action('Получилось', 'check-production', '1') + action('Нужна практика', 'check-production', '0', 'light') + '</div>';
    if ('heard' in result && 'word' in result) return header('Своя фраза', esc(task.production.cue)) + field('Ответ по-английски');
    if ('word' in result) return header('Понять с первого раза', esc(task.question)) +
      '<div class="pilot-audio"><span>Обычная скорость · одна попытка</span>' +
      (view.heard ? '' : audio(scene.id + '-check-' + day, 'Прослушать реплику один раз')) + '</div>' +
      (view.heard ? choices(task.choices, scenes.indexOf(scene) + day) : '');
    const word = checkWord(scene, day);
    const display = item => item.ru.split(';')[0];
    const distractors = scene.words.filter(x => x !== word && display(x) !== display(word) && x.en.length > 3)
      .map(display).filter((x, i, list) => list.indexOf(x) === i).slice(-2);
    return header('Вспомнить слово', 'Вспомните значение, затем выберите ответ.') +
      '<p class="example-phrase" lang="en-GB">' + esc(word.en) + '</p>' + choices([display(word), ...distractors], scenes.indexOf(scene) + day);
  }

  function page(id, section, now) {
    if (!id) return hub(now);
    if (id === 'due') {
      const due = pilotDue(api.state().cards, now);
      return back('Английский в ситуациях', 'pilot') + heading('Повторение фраз') + '<section class="panel pilot-panel">' +
        (due.length ? '<div class="pilot-phrase-list">' + due.map(phrase => link(esc(phrase.cue), 'pilot/' + phrase.id + '/due', 'light')).join('') +
          '</div>' : '<p>Сейчас нет фраз к повторению.</p>') + '</section>';
    }
    const scene = sceneById.get(id);
    const phrase = phraseById.get(id);
    if ((!scene && !phrase) || (phrase && !phraseAvailable(phrase, api.state()))) {
      return back('Английский в ситуациях', 'pilot') + heading('Откройте фразу через ситуацию');
    }
    const key = id + '/' + (section || '');
    if (view?.key !== key) {
      const days = section === 'day7' ? 7 : section === 'day28' ? 28 : 0;
      const progress = scene && getProgress(scene.id);
      const next = progress?.finished ? 'intro' : ['practice', 'transfer', 'grammar-A0', 'grammar-A1', 'grammar-A2']
        .find(task => !(task in (progress?.tasks || {})))?.replace('grammar-', '');
      const step = section === 'phrases' && progress?.seen ? 'phrases' : progress?.seen ? next : 'intro';
      view = { key, scene, phrase, days, step, fromDue: section === 'due', started: Date.now(), placed: [], speed: 1 };
    }
    return back(phrase ? view.fromDue ? 'Повторение фраз' : 'К фразам ситуации' : 'Английский в ситуациях',
      phrase ? view.fromDue ? 'pilot/due' : 'pilot/' + phrase.sceneId + '/phrases' : 'pilot') +
      (phrase ? '' : heading(esc(scene.title))) + '<section class="panel pilot-panel">' +
      (phrase ? phraseCard(phrase, false) : view.days ? checkItem(scene, view.days, now) : scenePage(scene)) + '</section>';
  }

  function reached(ref) {
    if (!view?.scene || view.heard) return;
    const { scene, step, days } = view;
    const sequence = 'pilot-sequence:' + scene.id + '-' + step + ':3';
    if (ref !== sequence && ref !== 'pilot:' + scene.id + '-check-' + days) return;
    view.heard = true;
    focusStep();
  }

  function handle(name, value) {
    if (!view) return;
    const { scene, phrase, step, days } = view;
    if (name === 'dismiss') return api.dismiss();
    if (name === 'hint') {
      if (value === 'yes' || value === 'no') {
        view.hint = value;
        view.hintOpen = true;
      } else if (view.hint) view.hintOpen = !view.hintOpen;
      else view.hintAsked = true;
      return focusStep();
    }
    if (name === 'step') return switchStep(value);
    if (name === 'begin') {
      save((_state, pilot) => { setScene(pilot, scene.id).seen = true; });
      return switchStep('practice');
    }
    if (name === 'place' || name === 'unplace') {
      if (name === 'place') view.placed.push(Number(value));
      else view.placed.pop();
      return focusStep();
    }
    if (name === 'check-order') return submit(view.placed.map(i => scene.grammar[0].parts[i]).join(' '));
    if (name === 'choose' && days) {
      const result = getProgress(scene.id).checks[days] || {};
      if (!('word' in result)) markCheck('word', value === '0');
      else if (!('heard' in result) && view.heard) markCheck('heard', value === '0');
      return switchStep('check');
    }
    if (name === 'choose' && view.heard && (step === 'practice' || step === 'transfer')) {
      view.correct = value === '0';
      markTask(step, { correct: view.correct, speed: view.speed });
      return switchStep(step + '-text');
    }
    if (name === 'check-production' && days && step === 'production-feedback') {
      markCheck('production', value === '1');
      return switchStep('check');
    }
    if (name === 'grade' && phrase && view.answer !== undefined && [1, 2, 3, 4].includes(Number(value))) {
      const expected = api.state().cards[phrase.id]?.reps || 0;
      save((state, _pilot, now) => {
        const saved = state.cards[phrase.id];
        if ((saved?.reps || 0) !== expected || (saved && timeOf(saved.due) > +now)) return;
        const next = reviewChoices(saved, now)[Number(value)].card;
        state.cards[phrase.id] = next;
        if (Number(value) !== Rating.Again) state.passed[phrase.id] = true;
        view.finished = next.due;
      });
    }
  }

  function submit(value) {
    const typed = value.trim();
    if (!typed) return;
    const { scene, days, phrase, step } = view;
    if (days) view.step = 'production-feedback';
    else if (!phrase) {
      const task = scene.grammar.find(item => item.level === step);
      if (!task) return;
      markTask('grammar-' + step, matchesPhrase(typed, { answer: task.answer ?? task.parts.join(' ') }));
    }
    view.answer = typed;
    focusStep();
  }

  function rate(ref) {
    return ref.startsWith('pilot') && !ref.includes('-check-') ? view?.speed || 1 : 1;
  }

  return { page, inline, handle, submit, reached, rate, speed: value => { if (view) view.speed = Number(value); },
    reset: () => { view = null; }, plan };
}
