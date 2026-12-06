"""Нарезать листы в кадры курса.

Использование:
    py -3 scripts/crop-sheets.py <папка с листами> <файл очереди> <папка вывода> [карта] [столбцы] [строки]

Карта — TSV со столбцами sheet, cell, rank. Если карты нет, карточки
берутся из очереди по порядку: первый лист — первые карточки.
Сетка по умолчанию 2 x 2. Номер ячейки идёт слева-направо, сверху вниз.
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


def read_map(path):
    mapping = {}
    with open(path, encoding='utf-8-sig') as handle:
        rows = [row.split('\t') for row in handle.read().strip().split('\n') if row.strip()]
    for row in rows:
        if len(row) < 3:
            continue
        sheet, cell, rank = row[0].strip().lstrip('\ufeff'), row[1].strip(), row[2].strip()
        if not cell.isdigit():
            continue
        mapping[(sheet, int(cell))] = rank
    return mapping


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
    args = sys.argv[1:]
    if len(args) < 3:
        print(__doc__)
        return 1
    sheets_dir, queue_path, output_dir = args[0], args[1], args[2]
    rest = args[3:]
    columns, rows_count = 2, 2
    prefix = 'n'
    map_path = ''
    index = 0
    while index < len(rest):
        item = rest[index]
        if item == '--cols':
            columns = int(rest[index + 1]); index += 2; continue
        if item == '--rows':
            rows_count = int(rest[index + 1]); index += 2; continue
        if item == '--prefix':
            prefix = rest[index + 1]; index += 2; continue
        map_path = item
        index += 1
    sheet_map = read_map(map_path) if map_path else {}
    cards = read_queue(queue_path)
    words = {row[0]: row[1] for row in cards}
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
            target = os.path.join(output_dir, prefix + '-' + rank + '.webp')
            size, quality = encode(panel, target)
            manifest.append((rank, '', prefix + '-' + rank + '.webp', size, quality, name, 1))
    for name in sheets:
        with Image.open(os.path.join(sheets_dir, name)) as sheet:
            sheet = sheet.convert('RGB')
            for row in range(rows_count):
                for column in range(columns):
                    cell = row * columns + column + 1
                    if sheet_map:
                        rank = sheet_map.get((name, cell))
                        if not rank:
                            continue
                        word = words.get(rank, '')
                    else:
                        if index >= len(cards):
                            break
                        rank, word = cards[index][0], cards[index][1]
                        index += 1
                    panel = crop_panel(sheet, column, row, columns, rows_count)
                    target = os.path.join(output_dir, prefix + '-' + rank + '.webp')
                    size, quality = encode(panel, target)
                    manifest.append((rank, word, prefix + '-' + rank + '.webp', size, quality, name, cell))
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
