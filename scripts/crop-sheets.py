"""Нарезать листы 2 × 2 в кадры курса.

Использование:
    py -3 scripts/crop-sheets.py <папка с листами> <файл очереди> <папка вывода>

Листы берутся в порядке имён, кадры — слева-направо, сверху-вниз.
Карточки берутся из очереди по порядку: первый лист — первые четыре карточки.
"""

import os
import sys

from PIL import Image

TARGET = (608, 384)
LIMIT = 61440
QUALITIES = [86, 82, 78, 74, 70, 66, 62, 58, 54, 50, 46, 42, 38]


def read_queue(path):
    with open(path, encoding='utf-8') as handle:
        header, *rows = handle.read().strip().split('\n')
    return [row.split('\t') for row in rows if row.strip()]


def encode(image, target_path):
    for quality in QUALITIES:
        image.save(target_path, 'WEBP', quality=quality, method=6)
        size = os.path.getsize(target_path)
        if size <= LIMIT:
            return size, quality
    return os.path.getsize(target_path), QUALITIES[-1]


def crop_panel(sheet, column, row, columns, rows):
    width, height = sheet.size
    left = round(width * column / columns)
    right = round(width * (column + 1) / columns)
    top = round(height * row / rows)
    bottom = round(height * (row + 1) / rows)
    panel = sheet.crop((left, top, right, bottom))
    ratio = TARGET[0] / TARGET[1]
    panel_width, panel_height = panel.size
    if panel_width / panel_height > ratio:
        new_width = round(panel_height * ratio)
        offset = (panel_width - new_width) // 2
        panel = panel.crop((offset, 0, offset + new_width, panel_height))
    else:
        new_height = round(panel_width / ratio)
        offset = (panel_height - new_height) // 2
        panel = panel.crop((0, offset, panel_width, offset + new_height))
    return panel.resize(TARGET, Image.Resampling.LANCZOS)


def main():
    if len(sys.argv) != 4:
        print(__doc__)
        return 1
    sheets_dir, queue_path, output_dir = sys.argv[1:]
    cards = read_queue(queue_path)
    os.makedirs(output_dir, exist_ok=True)
    names = sorted(name for name in os.listdir(sheets_dir) if name.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')))
    if not names:
        print('В папке нет листов: ' + sheets_dir)
        return 1
    manifest = []
    single = []
    sheets = []
    for name in names:
        if name.startswith('n-'):
            single.append(name)
        else:
            sheets.append(name)
    index = 0
    for name in single:
        rank = name[2:].split('.')[0]
        if not rank.isdigit():
            continue
        with Image.open(os.path.join(sheets_dir, name)) as image:
            image = image.convert('RGB')
            width, height = image.size
            ratio = TARGET[0] / TARGET[1]
            if width / height > ratio:
                new_width = round(height * ratio)
                offset = (width - new_width) // 2
                image = image.crop((offset, 0, offset + new_width, height))
            else:
                new_height = round(width / ratio)
                offset = (height - new_height) // 2
                image = image.crop((0, offset, width, offset + new_height))
            panel = image.resize(TARGET, Image.Resampling.LANCZOS)
            target = os.path.join(output_dir, 'n-' + rank + '.webp')
            size, quality = encode(panel, target)
            manifest.append((rank, '', 'n-' + rank + '.webp', size, quality, name, 1))
    for name in sheets:
        with Image.open(os.path.join(sheets_dir, name)) as sheet:
            sheet = sheet.convert('RGB')
            for row in range(2):
                for column in range(2):
                    if index >= len(cards):
                        break
                    rank, word = cards[index][0], cards[index][1]
                    panel = crop_panel(sheet, column, row, 2, 2)
                    target = os.path.join(output_dir, 'n-' + rank + '.webp')
                    size, quality = encode(panel, target)
                    manifest.append((rank, word, 'n-' + rank + '.webp', size, quality, name, row * 2 + column + 1))
                    index += 1
    with open(os.path.join(output_dir, 'manifest.tsv'), 'w', encoding='utf-8') as handle:
        handle.write('rank\tword\tfile\tbytes\tquality\tsheet\tcell\n')
        for row in manifest:
            handle.write('\t'.join(str(value) for value in row) + '\n')
    oversize = [row for row in manifest if row[3] > LIMIT]
    print('листов: ' + str(len(sheets)) + ' | одиночных: ' + str(len(single)) + ' | кадров: ' + str(len(manifest)))
    print('средний вес: ' + str(round(sum(row[3] for row in manifest) / max(len(manifest), 1) / 1024, 1)) + ' КБ')
    print('выше лимита: ' + str(len(oversize)))
    for row in oversize[:5]:
        print('  ' + row[2] + ': ' + str(round(row[3] / 1024, 1)) + ' КБ')
    return 0


if __name__ == '__main__':
    sys.exit(main())
