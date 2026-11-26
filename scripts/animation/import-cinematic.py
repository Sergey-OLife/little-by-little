"""Import reviewed frames from one contact sheet and bind them to exact lessons."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
ILLUSTRATIONS = ROOT / 'reproducibility' / 'illustrations'
OUTPUT = ROOT / 'dist' / 'assets' / 'animation'
REVIEWED = ILLUSTRATIONS / 'cinematic' / 'reviewed.json'
SIZE = (608, 384)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sheet', type=Path)
    parser.add_argument('review', type=Path, help='Ordered array with one approved entry or null per panel')
    parser.add_argument('--columns', type=int, default=2)
    parser.add_argument('--rows', type=int, default=3)
    args = parser.parse_args()
    scenes = {scene['id']: scene['text'] for line in (ILLUSTRATIONS / 'scenes.jsonl').read_text().splitlines()
              if (scene := json.loads(line))}
    featured = json.loads((ILLUSTRATIONS / 'featured' / 'manifest.json').read_text())
    protected_ids = {identity for sheet in featured for identity in sheet['cards']}
    current = json.loads(REVIEWED.read_text()) if REVIEWED.exists() else {}
    entries = json.loads(args.review.read_text())
    if args.columns < 1 or args.rows < 1 or len(entries) != args.columns * args.rows:
        raise SystemExit('One review entry per cell is required.')

    images = {}
    sheet_data = args.sheet.read_bytes()
    sheet_hash = sha256(sheet_data).hexdigest()
    with Image.open(BytesIO(sheet_data)) as sheet:
        width, height = sheet.size
        for index, entry in enumerate(entries):
            if entry is None:
                continue
            identity = entry['id']
            if identity not in scenes or identity in protected_ids or identity in current or scenes[identity] != entry['text']:
                raise SystemExit(f'Existing or stale illustration ID: {identity}')
            if not entry.get('direction', '').strip():
                raise SystemExit(f'Missing art direction: {identity}')
            row, column = divmod(index, args.columns)
            default = (column*width//args.columns+2,row*height//args.rows+2,
                       (column+1)*width//args.columns-2,(row+1)*height//args.rows-2)
            left, top, right, bottom = bounds = entry.get('bounds', default)
            if not (0 <= left < right <= width and 0 <= top < bottom <= height and
                    right-left >= 400 and bottom-top >= 260):
                raise SystemExit(f'Invalid or low-resolution crop for {identity}')
            center = tuple(entry.get('center', [.5, .5]))
            panel = sheet.crop(bounds).convert('RGB')
            preserve = entry.get('preserveComposition', False)
            if preserve:
                formatted = ImageOps.pad(panel, SIZE, Image.Resampling.LANCZOS, color=(32,28,31), centering=center)
            else:
                formatted = ImageOps.fit(panel, SIZE, Image.Resampling.LANCZOS, centering=center)
            data = BytesIO()
            formatted.save(data, format='WEBP', quality=88, method=4)
            images[identity] = cropped = data.getvalue()
            current[identity] = {
                'text': entry['text'], 'direction': entry['direction'], 'sheetSha256': sheet_hash,
                'sourceBounds': list(bounds), 'center': list(center), 'preserveComposition': preserve,
                'sha256': sha256(cropped).hexdigest(),
            }

    REVIEWED.parent.mkdir(parents=True, exist_ok=True)
    for identity, data in images.items():
        target = OUTPUT / (identity + '.webp')
        temporary = target.with_suffix('.webp.tmp')
        temporary.write_bytes(data)
        temporary.replace(target)
    temporary = REVIEWED.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(current, ensure_ascii=False, indent=2, sort_keys=True) + '\n')
    temporary.replace(REVIEWED)
    print(f'Imported {len(images)} reviewed cinematic illustrations.')


if __name__ == '__main__':
    main()
