"""Cut approved 3 × 3 sheets into course frames and record their sources."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / 'reproducibility' / 'illustrations' / 'new'
OUTPUT = ROOT / 'dist' / 'assets' / 'animation'
FRAME = (608, 384)


def digest(data):
    return sha256(data).hexdigest()


def write_once(path, data):
    if path.exists():
        if path.read_bytes() != data:
            raise ValueError(f'Cannot replace existing artwork: {path}')
        return
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_bytes(data)
    temporary.replace(path)


def prepare_sheet(review):
    source = Path(review['source']).read_bytes()
    with Image.open(BytesIO(source)) as sheet:
        width, height = sheet.size
        if sheet.format != 'PNG' or abs(width * 2 - height * 3) > 3:
            raise ValueError('Expected a 3:2 PNG contact sheet')
        columns, rows = review['columns'], review['rows']
        cards = review['cards']
        if columns not in (1, 2, 3) or columns != rows or len(cards) != columns * rows or not review['prompt'].strip():
            raise ValueError('Expected a 1×1, 2×2 or original 3×3 sheet and the generation prompt')

        frames = []
        cells = []
        for index, card in enumerate(cards):
            if card is None:
                cells.append(None)
                continue
            rank = card['rank']
            row, column = divmod(index, columns)
            bounds = (
                width * column // columns + 2, height * row // rows + 2,
                width * (column + 1) // columns - 2, height * (row + 1) // rows - 2,
            )
            panel = sheet.crop(bounds).convert('RGB')
            frame = ImageOps.fit(panel, FRAME, Image.Resampling.LANCZOS)
            encoded = BytesIO()
            for quality in range(72, 39, -4):
                encoded.seek(0)
                encoded.truncate()
                frame.save(encoded, format='WEBP', quality=quality, method=6)
                if encoded.tell() <= 60_000:
                    break
            else:
                raise ValueError(f'Frame {rank} still exceeds 60 kB')
            data = encoded.getvalue()
            cells.append({**card, 'bounds': list(bounds), 'sha256': digest(data)})
            frames.append((OUTPUT / f'n-{rank}.webp', data))

    entry = {
        'file': review['file'], 'columns': columns, 'rows': rows, 'width': width, 'height': height,
        'sha256': digest(source), 'prompt': review['prompt'], 'cards': cells,
        'rejections': review.get('rejections', []),
    }
    return entry, [(SOURCES / review['file'], source), *frames]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reviews', type=Path, help='JSON array of visually approved sheets')
    args = parser.parse_args()
    manifest = SOURCES / 'manifest.jsonl'
    previous = manifest.read_text(encoding='utf-8') if manifest.exists() else ''
    done = [json.loads(line) for line in previous.splitlines()]
    words = (ROOT / 'dist' / 'data' / 'course-words.mjs').read_text(encoding='utf-8')
    pending = []
    for line in words.splitlines():
        if line.startswith('  {"id":'):
            card = json.loads(line.removesuffix(','))
            if card['origin'] == 'new' and not card['image']:
                pending.append(card)
    by_rank = {card['rank']: card for card in pending}
    reviews = json.loads(args.reviews.read_text(encoding='utf-8'))
    artifacts = []
    entries = []
    for number, sheet in enumerate(reviews, len(done) + 1):
        if sheet['file'] != f'sheet-{number:03d}.png':
            raise ValueError(f'Unexpected sheet filename: {sheet["file"]}')
        last_rank = 0
        for card in sheet['cards']:
            if card is None:
                last_rank = float('inf')
                continue
            rank = card['rank']
            expected_card = by_rank.pop(rank, None)
            if rank <= last_rank or not expected_card:
                raise ValueError(f'Unexpected or unordered card rank: {rank}')
            last_rank = rank
            if (card['word'], card['text']) != (expected_card['word'], expected_card['example']):
                raise ValueError(f'Stale example for rank {rank}')
        new_entry, files = prepare_sheet(sheet)
        entries.append(new_entry)
        artifacts.extend(files)

    SOURCES.mkdir(parents=True, exist_ok=True)
    for path, data in artifacts:
        write_once(path, data)
    lines = ''.join(json.dumps(entry, ensure_ascii=False) + '\n' for entry in entries)
    temporary = manifest.with_suffix('.tmp')
    temporary.write_text(previous + lines, encoding='utf-8')
    temporary.replace(manifest)
    print(f'Imported {len(entries)} accepted sheets, {len(artifacts) - len(entries)} frames.')


if __name__ == '__main__':
    main()
