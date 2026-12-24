# Приёмка качества текста · «Фундамент · Spoken 1k»

Дата: 20.12.2026. Основание: `docs/foundation-spoken-1k-plan.md`, §6 «Качество текста».

## Автосверка (967 карточек)

- Слов в списке: 967; дублей слов нет.
- Пустых полей нет: `translation`, `hint`, `example`, `exampleRu`, `explanation`, `audioWord`, `audioExample`, `image`.
- `ipa`: 74 пустых — известный долг (74 новых слова Sollo, которых нет в курсе).
- Символы IPA — из допустимого набора (ɑ ɒ ɔ ə ɜ ɪ ʊ ʌ æ ɛ ɡ ŋ ʃ ʒ θ ð ˈ ˌ ː …).
- «Пример содержит слово»: у 84 карточек употреблена словоформа (years, coming, gave, became…) — это не ошибка; выборка подтвердила естественность.
- Три пары слов имеют один и тот же пример Sollo: 52 need / 108 help, 275 leave / 444 minute, 558 card / 943 can. Для пары публикуется одна иллюстрация (алиасы 108→052, 444→275, 943→558): 967 слов → 964 уникальных примера.

## Ручная выборка 50 случайных карточек

- Метод: случайный набор 50 рангов из 967 (`Math.random`), пять независимых проверяющих по 10 карточек.
- Критерии: перевод слова, перевод примера, пояснение (противоречия, сломанные скобки), естественность примера и наличие в нём слова/словоформы, IPA, OCR-мусор.
- Ранги выборки: 6, 8, 32, 37, 65, 69, 84, 92, 95, 98, 116, 175, 200, 201, 207, 272, 275, 294, 333, 352, 367, 370, 374, 400, 423, 456, 464, 476, 531, 533, 546, 568, 598, 602, 642, 664, 696, 729, 758, 763, 773, 799, 816, 820, 848, 851, 853, 895, 933, 938.

**Итог: 49 ОК, 1 ДЕФЕКТ (порог «ошибок ≤1»).**

Дефект исправлен: foundation-400 `continue` — правило «После continue сразу называют дело» противоречило собственному примеру «She continued to read her book». Новый текст: «После continue ставят дело (continue the work) или действие: continue to read, continue reading.»

## Открытые пункты приёмки (до 15.01.2027)

1. 74 слова без IPA.
2. ~~FSRS-интервал~~ — сделано 20.12.2026: `foundation.mjs` использует `reviewChoices` из `schedule.mjs` (FSRS 6, retention 0.9, max 3650); после оценки показывает «следующее повторение через …», состояние — `saved.cards` (localStorage `little-by-little:foundation:v1`).
3. Отдельного `check:ui`-сценария для среза в `scripts/` нет.
4. Волна 5 — пилот 4 недели, замер на учениках.

## Полное расписание FSRS (20.12.2026)

- oundation.mjs: очередь по due из FSRS + новые карточки до 12 в день (saved.days[дата][mode]), как dailyLimit курса.
- Две колоды со своим состоянием: saved.cards.remember и saved.cards.active (раньше был один общий).
- После оценки — 
eviewChoices → новый due; «Не помню» → due через 1 мин.
- Пустая очередь: «На сегодня всё» + когда следующее повторение.
- Миграция старого плоского saved.cards → 
emember.
## Звук: перерезка из мастер-записей (20.12.2026)

Жалоба: how — обрезано начало слова и конец примера. Причина: 9.12 звук резали с паддингом меньше нужного (cut-audio до правки). Замер по 967: хвост >15% пика у 319 слов и 368 примеров, атака с пика у 230 слов и 143 примеров.

Перерезано из мастеров m1v по меткам audio-log (последний run): silencedetect −40 дБ / 0.08 с, слово — от speaker до wave, пример — следующий кластер после wave (склейка пауз <0.5 с), паддинг 0.5 с. 941 карточек — из m1v; 26 (m1-fin/m1-fix) — из их собственных логов; 5 поправлены вручную (3 — фильтр паразитных интервалов <0.15 с; many и with — альтернативные записи m1-fin, т.к. в m1v мастер обрывался на конце файла).

После: хвост >15% — 0/0, атака с пика — 0/0. Битые WAV — в F:\AWLAI\harvest\audio-broken-20261220. mp3 перегенерированы (1934).

## Устройства и синхронизация

Прогресс Фундамента хранится только в localStorage браузера (`little-by-little:foundation:v1`) — сервера и синхронизации нет. Два устройства (или два профиля браузера) имеют независимый прогресс; задумано владельцем 20.12.2026: занятие владельца — на его устройстве, прогресс супруги — на её.

### Папка прогресса (20.12.2026)

Кнопка «Папка для прогресса…» на странице: File System Access API (Chrome/Edge на компьютере) → системный диалог выбора/создания папки → файл little-by-little-progress.json. Handle папки хранится в IndexedDB; после перезагрузки браузер может попросить подтвердить доступ. localStorage остаётся запасным (полный прогресс 967 карточек ≈ 237 КБ при лимите ~5 МБ). Для раздельного прогресса — разные папки (и не в облачной синхронизируемой папке).

## FSRS и три касания (20.12.2026)

- Движок: srs({request_retention:0.9, maximum_interval:3650, enable_short_term:true, learning_steps:['1m','10m'], relearning_steps:['10m'], enable_fuzz:false}) из schedule.mjs.
- Ошибка первой вёрстки: new → Good → 10 мин → Good → 2 дня (vanilla FSRS). Правило Фундамента/ Sollo «Интервал — N / 3» (три касания в сессии) не было перенесено.
- Замер Sollo 9–10.12 (solloenglish-capture-log.md): медианы 1-го возврата 74 / 118 с, 2-го 463 / 534 с, 3-го 1112 / 1191 с ≈ 1 → 8 → 19 мин; после 3-го — «Помню (отложить до завтра)» → следующие сутки.
- Реализовано в oundation.mjs: «Запомнил» → due +1 мин (	ouch=1); «Помню» на повторе → +8 мин (touch=2) → +19 мин (touch=3) → +24 ч (touch снят, scheduled_days=1). Таймер пробуждения перерисовывает очередь, когда due наступил. «Знаю» → сразу +24 ч.
## Пояснение и Использование — формат B (22.12.2026)

- Источник: оригинал Sollo 04_word (пояснение) и 05_book (использование), OCR F:\AWLAI\harvest\delta\sollo11-extra-ocr.csv. Вычитка 8 субагентами в формат B (согласован владельцем: B + B).
- explanation: строка «word — значение» → 2–4 примера «• EN — RU» → английское определение из 04_word → необязательная «Конструкция: …».
- usage (новое поле): формула/главное сочетание → 1–3 пункта «• сочетание — перевод: пояснение» → «Ловушка: …» (если есть в 05_book).
- 967 explanation (все переписаны), usage у 961; пусто у 6 слов, где в оригинале нет 05_book: development, major, music, cause, program, classroom. У 10 слов нет 04_word — explanation собран из прежней адаптации.
- Валидация: 967 уникальных id, 0 пропусков, 0 OCR-мусора, explanation 86–404 знака (ср. 267), usage ср. 349.
- Рендер: ichLines — «•» → карточка EN/RU, «Ловушка:» → выделенная строка, «Конструкция:» → строка правила; спойлер «Использование» рядом с «Пояснение».

## Американская IPA (22.12.2026)

Слово и пример — американский вариант. ipa: CMU (канонический вариант), 612/967 изменены относительно британской. ipaExample — пословная IPA, показывается под примером (.ex-ipa). Сверка: Datamuse 967/967 (848 точно, 101 — только цифры ударности, 18 — допустимые варианты), Wiktionary (water GA). Подробно: docs/foundation-spoken-1k-ipa.md.

## Счётчик повторений и обратный отсчёт (22.12.2026)

top: «к повторению X из Y» — X = карточки с due до конца сегодняшнего дня (remainingIds), Y = |repsToday ∪ remainingIds|, где repsToday — уникальные id, оценённые сегодня как повтор (saved.days[date].reps). #countdown: «· следующее через мм:сс» (или ч:мм:сс) — тик раз в секунду до ближайшего будущего due; обновляется при каждом render, чистится при уходе с экрана.

## Дневная граница (22.12.2026)

После интервалов ≥1 суток due = 00:00 локального дня (дата now+interval), как due date в Anki — карточка доступна с любого утра нужного дня. Минутные шаги 1/8/19/10 мин не трогаются. reviewChoices считает elapsed_days по локальным календарным дням (ts-fsrs — по UTC), поэтому 00:05 — уже +1 день. Проверка: выпуск 22.12 22:46 → due 23.12 00:00; review 23.12 00:05 → elapsed_days=1, S 7.33, 7 дн; 22.12 23:59 → elapsed_days=0. Кнопка «досрочно» (87%) не внедрялась.

## Пояснение: новая разметка и вписывание в экран (23.12.2026)

- explanationHtml: определение абзацем с жирным словом, примеры — flex-wrap список «фраза — перевод», английский пересказ мелким серым (.e-en), «Конструкция» — блок u-con.
- #card.wordcard (только слова, не диалоги/статистика): display:flex column; max-height calc(100dvh − 129px); при высоте ≤900px .wrap padding 12px и max-height calc(100dvh − 65px). Сжимается только .illus (flex:0 1 auto; min-height:0; object-fit:cover), остальные дети flex:0 0 auto.
- Если после раскрытия панели иллюстрация стала ниже 40px — класс .img-sliver (display:none).
- Проверено (локальный сервер, Chrome): 771×705, 1280×720, 390×844, 900×1000 — scrollHeight == innerHeight при collapsed и при открытой любой из панелей (ex/us/tr).

## Перевод примера под IPA (23.12.2026)

Панель tr (перевод примера) перенесена сразу после exblock (под строку ipaExample), до ряда кнопок spoiler-row. Панели ex/us остаются под рядом кнопок. Логика аккордеона прежняя (по data-sp). Проверено: порядок prompt → exblock → panel:tr → spoiler-row → panel:ex → panel:us → actions; 771×705 scrollHeight 705 при открытом tr и ex.

## Все панели над кнопками (23.12.2026)

Все три панели (tr, ex, us) выводятся сразу после exblock (под ipaExample), до spoiler-row. Порядок: prompt → exblock → panel:tr → panel:ex → panel:us → spoiler-row → actions. Аккордеон по-прежнему открывает только одну. 771×705 scrollHeight=705 при любой открытой панели.

## Прогресс внизу; баннер о прошлом слове убран (23.12.2026)

- Удалён <p class="ivl">…</p> (off — «Запомнил»: следующее повторение…) из рендера карточки — после оценки прошлое слово больше не показывается.
- #today-progress и #countdown перенесены из .study-top в .study-bottom под #card; назад — только стрелка.
- Вписывание: #study-view:has(.wordcard):not([hidden]) — flex-колонка с max-height calc(100dvh − 88px) (база) / calc(100dvh − 25px) при max-height:900px; #card.wordcard flex:1 1 auto; сжимается только .illus.
- Проверено: 771×705, 1280×720, 900×1000 — scrollHeight=innerHeight; 390×844 с длинным countdown (перенос в 2 строки, bottom 44) и открытым Пояснением — 844=844 после .study-top margin-bottom 8px на ≤520px.

## Бейдж вида карточки (23.12.2026)

#study-kind в study-top (центр строки). Логика: !store[id] → «Новое слово»; touch 1..3 → «Повтор · N из 3»; state===3 → «Повтор после «Не помню»»; иначе «Повтор · daysWord(scheduled_days||1)» (1 день, 2 дня, 5 дней, 7 дней, 11 дней, 21 день, 32 дня). На home/stats/method бейдж очищается. Проверено jsdom + Chrome; высота 771×705 осталась 705.

## study-kind по центру (23.12.2026)

.study-top переведён на grid: grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); стрелка justify-self:start, бейдж justify-self:center. Замер центров: diff 0.0 px на 734, 771, 390 для «Новое слово», «Повтор · 1 из 3», «Повтор · 7 дней», «Повтор после «Не помню»»; пересечения со стрелкой нет; 705/705 и 844/844.

## Остаточные дубли и регистр (23.12.2026)

- Повторный проход: вводная строка usage сравнивалась с ЛЮБЫМ пунктом (раньше — только с первым). Удалено ещё 50 вводных (36 same-case, 14 разный регистр — в т.ч. «Right here» ↔ «right here» у here). Теперь дублей lead-vs-bullet = 0.
- Регистр: 68 оборотов-фрагментов приведены к строчной (Old boots → old boots, Through the window → through the window, Right here удалён); 16 вопросов/предложений со строчной подняты (are we there yet? → Are we there yet?). Настоящие предложения/реплики оставлены с заглавной (The hat suits her, An accident happened, Somebody left, Don't worry, Yeah, sure, Excuse me…); I/имена/дни/месяцы/языки не тронуты.
- Классификация: эвристика (subject/aux/verb) + ручной keepCap-список; 18 оставшихся кандидатов — намеренно.

## usage не повторяет слово с карточки (23.12.2026)

Удалены 25 вводных строк usage вида «must — «должен»» / «get — получать», где EN совпадает с item.word (нормализация без регистра), а RU — перевод карточки (в 10 случаях формулировка чуть иная). Вводные сравнивались с word; после чистки usage-nonempty 961, дублей-самоповторов 0. Определение explanation не тронуто. Версия 20261223e (и query data-импорта).

## Слово-кнопка и wordinfo (23.12.2026)

В режиме remember (revealed) wordline: <button class=wordbtn id=wordbtn aria-expanded=false aria-controls=wordinfo> вокруг prompt+ipa; отдельная кнопка 🔊 осталась. Под ним скрытый <div id=wordinfo hidden>: <p class=worddef><strong>Take</strong> — говорят, …</p> (первая строка explanation, до « — » bold) + <p class=wordhint> = item.hint. Клик тогглит hidden и aria-expanded (▾/▴). В «Пояснении» у remember definition-строка удалена (остаются примеры и английский summary); в active «Пояснение» полное (wordbtn нет). Standalone .hint в revealed remember больше нет — hint в wordinfo. Проверено: take → wordinfo «Take — говорят…» + «[берёт и уносит с собой]», ex начинается с take the suitcase, 710×875 scroll 875=875 при wordinfo и ex.

## wordinfo без повтора слова и hint (23.12.2026)

В wordinfo (remember) показываем только определение — часть explDef после « — », первая буква заглавная: «Говорят, когда человек берёт вещь, чтобы взять её с собой.». Повтор слова «Take —» и строка hint в квадратных скобках убраны из wordinfo. hint остаётся в данных и в active-режиме (там hint-строка с переводом). Причина: hint — краткий пересказ определения (сверено по 967: way, off, must, here…). Версия 20261223g.

## wordinfo = полное описание (23.12.2026)

В оригинале Sollo (04_word) по нажатию на слово открывается русское описание с примерами в скобках + English. Теперь wordinfo (remember) = определение без повтора слова + explanationHtml(explRest, true) → e-exs (примеры) + e-en (English) + u-con, если есть. Добавлен параметр explanationHtml(text, skipDef=false): skipDef=true, чтобы первая строка остатка не стала e-def, а английская была e-en. Для remember из spItems убрана кнопка/панель ex — её содержимое теперь в wordinfo; остались Перевод примера и Использование. Active без изменений: ex полный, wordbtn нет. Проверено: here wordinfo = «Здесь, в этом месте…» + right here/come here/stay here + Shows the place…; 820×897 scroll 897=897; take 710×875 scroll 875=875. Версия 20261223h.

## wordinfo в аккордеоне (23.12.2026)

Клик wordbtn при открытии закрывает все spoiler-panel (aria-expanded=false, hidden). Клик spoiler-btn закрывает wordinfo (hidden, aria-expanded=false на wordbtn). После обоих пересчёт img-sliver. Проверено Chrome: initial → word (wi true, pan []) → usage (wi false, pan [us]) → word again (wi true, pan []) → tr (wi false, pan [tr]) → tr closed → word open2 → closed; все scrollHeight 875=875. Версия 20261223i.

## Автовоспроизведение слова и примера (23.12.2026)

В new-limit-row настроек добавлен <label class=autoplay-toggle><input type=checkbox id=autoplay-toggle> Автовоспроизведение слова и примера</label> (скрыт вместе с new-limit-row в режиме listen). saved.settings.autoPlay: boolean, default true (если не boolean). В render apT.checked = autoPlay!==false. По show.onclick после revealed=true отдаём [audioWord,audioExample] последовательно (ended→next), при autoPlay===false — ничего. Change слушателя сохраняет в settings.autoPlay. Проверено jsdom (FakeAudio: 2 вызова, off → 0, персист) и Chrome (обычный: new word → ended → new example → ended; off → []). Версия 20261223j.

## Компактные отступы и озвучка на лице (23.12.2026)

@max-height:900px: halved vertical gaps (wrap 6, card 11/11, illus 4/6, answer 9/9, exblock 8, ex-ipa 2, spoiler-row 7, spoiler-panel 5, spoiler-body 5 top +8/8 padding, actions 8, study-top 5, study-bottom 3, wordinfo 4 top + 8/8 padding, hint 3, prompt 2/2; u-row 4, e-def 3, e-exs 2, e-en 4, u-trap/u-con 5). После: 1366×650 img 131 (было 0), 1366×768 249, 1280×600 81, 771×705 186, 715×834 315; scrollHeight==innerHeight everywhere. Front remember: <div class=wordline><span class=prompt>word</span> audioButton(audioWord)</div> — 🔊 до раскрытия; active front без звука. Версия 20261223k.

## Сброс лестницы на новый день (24.12.2026)

rollTouchForNewDay(now): для всех карточек обоих режимов, если c.touch и dayKey(new Date(c.last_review)) !== dayKey(now) → c.touch = 1 (persist). Вызывается в render перед buildSchedule и в grade после t=new Date(). Так незавершённая вчера лестница (1/2/3) сегодня начинается с 1 из 3; в тот же день touch сохраняется. Проверено jsdom: yesterday touch2 → label «Повтор · 1 из 3», после «Помню» touch2 due +8 мин, далее touch3 +19; same-day touch2 → «Повтор · 2 из 3». Версия 20261224a.

## Перенос незавершённых новых в счёт новых (24.12.2026)

Уточнение владельца: если новое слово не прошло 3 этапа вчера, сегодня оно не идёт в повторяемые, а заменяет одно из новых, запланированных на сегодня.

- rollTouchForNewDay(now): для карточки с touch и last_review не сегодня — touch=1 и c.carryDay = dayKey(now) (один раз в день).
- buildSchedule(mode, now): dueAll делится на carried (carryDay === today) и due (обычные повторы). introducedRaw = (saved.days[today][mode] || 0) + число карточек с carryDay===today. allowance = max(0, limit − introducedRaw); displayed introduced = min(limit, introducedRaw). queue = [...due, ...carried, ...fresh]. То есть перенесённое новое занимает слот нового: при лимите 20 и одном переносе свежих новых будет 19.
- rollTouchForNewDay вызывается в render до home-ветки (чтобы «Новых сегодня» и «К повторению» на главной уже учитывали перенос) и в grade.
- Счётчик «к повторению»: remainingIds исключает store[id].carryDay === today; repsToday фильтруется так же; grade для carriedToday не добавляет id в d.reps. 「Новых сегодня」 и строка прогресса включают перенесённое (оно «заменило новое»).
- Проверено jsdom: вчера touch2 → HOME «К повторению: 0 · Новых сегодня: 1/20», бейдж «Повтор · 1 из 3», прогресс «новых 1 из 20 · к повторению 0 из 0»; после «Помню» touch2, reps пуст; далее 19 свежих новых → «новых 20 из 20», «На сегодня всё». Обычный повтор state2 без touch: «К повторению: 1», «к повторению 1 из 1», reps содержит id. Свежий старт без состояния: «Новое слово» → «Запомнил» → «новых 1 из 20». Миграционный случай (days.remember=12 + перенос): показ 12/12, allowance 0.
- Версия 20261224b.