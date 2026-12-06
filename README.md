# Курс английского «Little by Little»

Самостоятельный курс английского A0–B2 для русскоязычных взрослых с британской озвучкой и интервальным повторением.

## Быстрый старт

**Windows (PowerShell)**

```powershell
git clone https://github.com/Sergey-OLife/little-by-little.git
cd little-by-little
py -3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

**Linux**

```bash
git clone https://github.com/Sergey-OLife/little-by-little.git
cd little-by-little
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Откройте [пилотный урок](http://127.0.0.1:8000/#pilot). Для запуска курса достаточно готовых файлов в `dist/`. Клонирование требует доступа к приватному репозиторию. Из распакованного архива выполните только последнюю команду в папке с этим файлом.

## Что внутри

| Путь | Содержимое |
| --- | --- |
| [dist/](dist/) | Готовый сайт, учебные данные, звуковые файлы и иллюстрации |
| [reproducibility/](reproducibility/) | Отбор слов, исходные сценарии, постановки и инструкции по восстановлению |
| [scripts/](scripts/) | Проверки курса и снимка, инструменты подготовки материалов |
| [telegram/](telegram/) | Бот для замечаний и импорт согласованных материалов, отдельные тесты |
| [docs/](docs/) и [AGENTS.md](AGENTS.md) | Исследования, разбор методологии и правила для участников и агентов |
| [docs/START-HERE.md](docs/START-HERE.md) | Точка входа для агента: что прочитать, с чего начать, правила |
| [docs/foundation-spec.md](docs/foundation-spec.md) | ТЗ для агента: этапы, карта файлов, проверки и критерии приёмки |
| [docs/foundation-sequence.md](docs/foundation-sequence.md) | Последовательность из четырнадцати шагов, пять волн, точки остановки |
| [docs/foundation-review.md](docs/foundation-review.md) | Разбор ТЗ коллегией критиков: дефекты, правки, вердикт |
| [docs/illustration-pipeline.md](docs/illustration-pipeline.md) | Конвейер кинематографичных кадров: порядок, ограничения, приёмка |
| [SHA256SUMS.txt](SHA256SUMS.txt) | Контрольные суммы файлов снимка |

## Проверки

Установите инструменты проверки командой `npm ci` в корне проекта. Затем `npm run verify` проверяет курс, сценарии интерфейса и целостность файлов одной командой.

| Команда | Ожидаемый вывод | Код |
| --- | --- | --- |
| `npm run verify` | Завершается строкой `Snapshot verified: 20671 files.` | 0 |
| `npm run check` | `Verified 2620 unique words, 280 worked reply cards, IPA and notes, 140 dialogues, 560 exact-whitelist lines, all 5,800 audio clips, and year-long scheduling.`<br>`Verified six pilot scenarios, 12 dialogs, 20 phrase cards, 18 grammar tasks, 12 held-out checks and 110 MP3 files.`<br>`Verified 2920 distinct WebP illustrations linked to exact example text, 25 settings, 93 focal objects and 26 actions.` | 0 |
| `npm run check:ui` | `Pilot journey, three listening passes, order task, independent FSRS, timed checks, resume and v2 data verified.` | 0 |
| `npm run check:snapshot` | `Snapshot verified: 20671 files.` | 0 |
| Windows: `py -3 scripts/verify-snapshot.py`<br>Linux: `python3 scripts/verify-snapshot.py` | `Snapshot verified: 20671 files.` | 0 |
| Windows: `py -3 -B telegram/check-inbox.py`<br>Linux: `python3 -B telegram/check-inbox.py` | `Telegram inbox verified with simulated Bot API messages and an owner-only export.` | 0 |
| Windows: `py -3 -B telegram/check-import.py`<br>Linux: `python3 -B telegram/check-import.py` | `Licensed feed fixture verified, including duplicate detection and source-field minimization.` | 0 |

Проверка снимка работает и после распаковки, без Git. Она перечисляет отсутствующие, изменённые и лишние файлы и возвращает код 1 при расхождении. После намеренного изменения проекта обновите манифест командой `npm run snapshot` и проверьте снимок ещё раз.

Если клон сделан до появления `.gitattributes`, файлы остались с переводами строк Windows. Проверка назовёт их отдельной строкой. При чистом рабочем дереве выполните `git rm -r --cached . -q` и `git reset --hard`, затем повторите проверку.

## Как устроен курс

Главная страница открывает британский курс из 6 200 карточек в 13 пакетах: двенадцать по 500 слов и последний на 200. Классический курс содержит 2 620 слов в трёх блоках. В каждом блоке три этапа: знакомство со словами, понимание реплик на слух и перевод на английский. Повторения планируются по FSRS-6. В классическом курсе 140 диалогов, в британском — 20; в пилотной части — шесть ситуаций из повседневной жизни.

## Честные ограничения

- Результатов учащихся на 7-й и 28-й день пока нет.
- Кинематографичные кадры готовы для 188 из 2 920 примеров.
- Автоматической оценки произношения пока нет.
- Прогресс хранится в браузере, в привязке к адресу сайта.

## Требования

Для проверки проекта требуется Node.js 20 или новее. Для локального сервера и вспомогательных программ нужен Python 3.11 или новее. Для курса нужен браузер с поддержкой модулей ECMAScript.

## Источники и лицензии

Код распространяется по [лицензии MIT](LICENSE). Права на [авторские материалы курса](LICENSE-CONTENT.md) сохранены. Сведения о [сторонних компонентах](THIRD-PARTY.md) и [источниках исследования](docs/research.md) собраны отдельно.
