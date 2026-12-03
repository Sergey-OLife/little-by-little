# Данные и точное восстановление

## Эталон

Файлы `dist` достаточны для точного запуска. Верхний SHA256SUMS.txt проверяет именно переданный снимок. Медиа уже готовы. Модели, доступ в Telegram и исходники сайта SolloEnglish для запуска не нужны. Открытые материалы SolloEnglish указаны ссылками и временными отметками в docs/research.md. Пакет содержит собственные выводы и упражнения.

- `dist/data/wordbank.mjs` и `conversations.mjs` — словарь и формальные диалоги первого блока. `curriculum/frequency/` хранит фактический исходный TSV SUBTLEX-US, отобранные ранги, авторские переводы и редакторские тексты. При запуске исторических скриптов работайте с копией.
- `dist/data/expanded.mjs` — два следующих блока и их диалоги. Файлы `curriculum/expanded/{voa,spoken}.tsv` фиксируют порядок отбора. Файлы `lex-*.tsv` и `dialogues-*.txt` содержат авторский материал. Ссылки и метод выбора указаны в `voa-sources.txt`, `spoken-sources.txt` и `dist/data/VOA-and-frequency.txt`. У VOA 945 позиций из Word Book и 55 из архивных выпусков. Сырые материалы архивных сайтов считайте внешними источниками.
- `dist/data/{word-examples,card-details,reply-details}.mjs` — канонические IPA, употребление, порядок слов и привязки иллюстраций после редакторской сборки. В `curriculum/word-examples/` и `curriculum/expanded/` находятся исходные редакторские таблицы, IPA, разборы и манифесты. Текущие модули имеют приоритет над черновыми поставками.
- `dist/assets/animation/` — иллюстрации WebP по фиксированным ID. Одно изображение на пример каждого из 2 620 слов, 280 диалоговых реплик и 20 фраз. Точные пиксели восстанавливаются копированием поставляемых файлов.
- `reproducibility/inputs/` — первичные авторские JSON пилота и контрольных заданий. `dist/data/pilot-data.mjs` и `dist/data/pilot-checkpoints.mjs` — соответствующие модули с IPA. Файлы `pilot-*.tsv` фиксируют точный текст, голос и ID нового клипа.

## Перегенерация иллюстраций

В папке `illustrations/` три JSON-файла задают для словарных примеров место, ключевые предметы, действие, эмоцию и освещение. `scripts/voxel/manifest.mjs` выбирает постановку для диалогов по смыслу реплик и сохраняет её вместе с текстом в `illustrations/scenes.jsonl`. Уточнения отдельных композиций лежат в `illustrations/animation-scenes.json`. Из постановки `scripts/animation/` рендерит объём с мягким светом и моделями взрослых персонажей. В `illustrations/featured/` лежат исходные PNG отдельных сюжетов, созданных по фразам для выбранных карточек. `manifest.json` привязывает панели исходных листов к ID и хранит параметры кадрирования. Сборка использует готовые PNG и не требует генеративной модели.

Для перегенерации используйте Linux с EGL, Mesa и Python. Готовый сайт по-прежнему запускается на Windows из папки `dist`. Версия видеодрайвера может влиять на пиксели рендеринга.

```bash
python -m pip install Pillow==13.0.0 moderngl==5.12.0 numpy==2.3.5
node scripts/voxel/manifest.mjs
python -B scripts/animation/compile.py
npm run check
```

Если меняете отдельное предложение, проверьте параметры сцены и перегенерируйте нужное изображение через `--only w-3` с его ID. Для проверки постановки откройте итоговое изображение и сопоставьте его с фразой. Самое важное действие и предмет должны быть видны в масштабе карточки.

Для выпуска отдельных кинематографичных кадров используйте `node scripts/animation/cinematic-plan.mjs --all`. Список состоит из точных фраз с постановочными подсказками и пропускает готовые кадры. Для выбранного пакета можно передать список ID. Редакторские постановки лежат в `illustrations/cinematic/directions.json`.

Команда `node scripts/animation/cinematic-plan.mjs --sheets --limit 9` готовит следующее задание на лист из девяти кадров. С `--sheets` каждая строка содержит текст для генератора, число столбцов и строк, точный порядок карточек и ключ задания. Сохраните ключ и порядок вместе с полученным листом. Если в последнем ряду меньше трёх кадров, позиции `null` остаются пустыми и пропускаются при импорте.

После просмотра кадров в масштабе карточки передайте лист и JSON-массив в `python -B scripts/animation/import-cinematic.py sheet.png review.json`. По умолчанию лист содержит два столбца и три строки. Для другого формата передайте `--columns` и `--rows`. В массиве идут `null` для отклонённого кадра или объект с `id`, точным `text` и `direction` для принятого. Если ключевой предмет у края, укажите `center` из двух чисел от 0 до 1 или `preserveComposition: true` для полного широкого кадра. Проверяйте число предметов, время, направление и роль участников по тексту.

Готовый кадр хранится в `dist/assets/animation` вместе с контрольной суммой, постановкой и параметрами кадрирования из `illustrations/cinematic/reviewed.json`. `compile.py` сохраняет эти готовые кадры. Их точное воспроизведение использует поставляемые WebP. `node scripts/check-illustrations.mjs --require-cinematic` проверяет, что весь набор покрыт отдельными кадрами.

## Перегенерация добавленных голосов

Python 3.11+ и необходимые пакеты:

```text
piper-tts==1.8.0
onnxruntime==1.32.0
lameenc==1.8.2
numpy==2.5.5
```

Скачайте ONNX и соседний JSON из зафиксированных директорий. Скопируйте их локально под исходными именами.

| Модель | Версия архива | SHA-256 ONNX |
| --- | --- | --- |
| Cori medium | [Piper v1.0.0](https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/en/en_GB/cori/medium) | `2e0a55e140de672aa19b182602b407607bd2e6c35fc6020c0b1516053c02e995` |
| Alan medium | [Piper v1.0.0](https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/en/en_GB/alan/medium) | `0a309668932205e762801f1efc2736cd4b0120329622adf62be09e56339d3330` |
| Cori high, часть формального курса | [Piper v1.0.0](https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/en/en_GB/cori/high) | `470b4dd634c98f8a4850d7626ffc3dfc90774628eeef6605a6dd8f88f30a5903` |

Из корня проекта:

```powershell
py -3 scripts/build-pilot.py --cori-config models/en_GB-cori-medium.onnx.json --alan-config models/en_GB-alan-medium.onnx.json --manifests reproducibility
py -3 scripts/render-gb-audio.py reproducibility/pilot-cori.tsv rendered --model models/en_GB-cori-medium.onnx
py -3 scripts/render-gb-audio.py reproducibility/pilot-alan.tsv rendered --model models/en_GB-alan-medium.onnx
```

При изменении реплики послушайте новый клип и проверьте IPA. Затем замените соответствующий файл в `dist/assets/audio-gb/pilot`. Скрипт пропускает существующие клипы в выходной папке, поэтому используйте свежую директорию для повторной озвучки. Генератор может варьировать синтез при одинаковом тексте. Точность снимка сохраняется готовыми MP3.

## Озвучка британского курса

Манифест `lexicon/audio-manifest.tsv` берёт слово и пример из каждой карточки в `dist/data/beta-words.mjs` по глобальному рангу. Cori medium читает тексты на британском английском. Рендер использует громкость 0,82 и сохраняет моно MP3, 22 050 Гц, 32 кбит/с.

```bash
node scripts/build-audio-manifest.mjs
python scripts/render-gb-audio.py reproducibility/lexicon/audio-manifest.tsv rendered-course --model models/en_GB-cori-medium.onnx
```

Используйте пустую папку `rendered-course`, поскольку рендер пропускает готовые файлы. Подпапки `word/` и `example/` из неё входят в `dist/assets/audio-beta/`. После переноса запустите `npm run check`, `npm run snapshot` и `npm run verify`. Точные байты поставляемой озвучки сверяются по `SHA256SUMS.txt`.

## Права и источники

Частотные данные SUBTLEX-US включены на условиях CC BY-SA 4.0 с указанием источника в `dist/data/SUBTLEX-US.txt`. Лицензии Onest, шрифтового набора значков и FSRS поставляются в `dist/assets`. Piper Cori использует записи LibriVox из общественного достояния. Модель Alan дообучена на голосе Alan Pope из Mimic 3, атрибуция в `dist/assets/audio-gb/VOICE-SOURCES.txt`. [Cori](https://huggingface.co/rhasspy/piper-voices/blob/v1.0.0/en/en_GB/cori/medium/MODEL_CARD) · [Alan](https://huggingface.co/rhasspy/piper-voices/blob/v1.0.0/en/en_GB/alan/medium/MODEL_CARD) · [Лицензия датасета Mimic 3](https://github.com/MycroftAI/mimic3-voices/blob/master/LICENSE)
