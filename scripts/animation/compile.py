"""Build the animated illustration set from the exact example and scene manifests."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from hashlib import blake2b
from hashlib import sha256
import json
import os
from pathlib import Path
from random import Random
import sys

from PIL import Image, ImageOps

from characters import person
from rendering import Canvas, HEIGHT, WIDTH

ROOT = Path(__file__).resolve().parents[2]
sys.path.append(str(ROOT / 'scripts' / 'voxel'))
from scenes import BIG, SMALL, stage

ILLUSTRATIONS = ROOT / 'reproducibility' / 'illustrations'
OUTPUT = ROOT / 'dist' / 'assets' / 'animation'


def render(job):
    record, output = job
    identity = record['id']
    seed = int.from_bytes(blake2b((identity + '\0' + record['text']).encode(), digest_size=8).digest(), 'big')
    rng = Random(seed)
    _, props, action, _, weather = record['scene']
    wide = bool(set(props) & BIG) or action in {'swim','run','drive','ride'}
    close = not wide and action in {'phone','listen','talk','give','hold','read','write'}
    compact = not wide and set(props).issubset(SMALL)
    canvas = Canvas(weather, rng, close=close, compact=compact, wide=wide)
    stage(canvas, record, rng, actor_draw=person)
    image = canvas.render(rng)
    target = output / (identity + '.webp')
    image.save(target, format='WEBP', quality=81, method=3)
    return target.stat().st_size


def render_featured(batches, only, output):
    for batch in batches:
        if only and not (set(batch['cards']) & only):
            continue
        with Image.open(ILLUSTRATIONS / 'featured' / batch['source']) as sheet:
            w, h = sheet.size
            for index, identity in enumerate(batch['cards']):
                if only and identity not in only:
                    continue
                row, column = divmod(index, 2)
                panel = sheet.crop((column*w//2+2, row*h//2+2, (column+1)*w//2-2, (row+1)*h//2-2))
                centre = tuple(batch.get('framing', {}).get(identity, [.5, .5]))
                image = ImageOps.fit(panel.convert('RGB'), (WIDTH,HEIGHT), Image.Resampling.LANCZOS, centering=centre)
                image.save(output / f'{identity}.webp', format='WEBP', quality=88, method=4)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    parser.add_argument('--only', nargs='+', metavar='ID')
    parser.add_argument('--jobs', type=int, default=3)
    args = parser.parse_args()
    os.environ.setdefault('LP_NUM_THREADS', '1')
    scenes = [json.loads(line) for line in (ILLUSTRATIONS / 'scenes.jsonl').read_text().splitlines()]
    overrides = json.loads((ILLUSTRATIONS / 'animation-scenes.json').read_text())
    featured = json.loads((ILLUSTRATIONS / 'featured' / 'manifest.json').read_text())
    reviews = ILLUSTRATIONS / 'cinematic' / 'reviewed.json'
    reviewed = json.loads(reviews.read_text()) if reviews.exists() else {}
    covered = {identity for batch in featured for identity in batch['cards']} | set(reviewed)
    existing_ids = {record['id'] for record in scenes}
    if not (covered | set(overrides)) <= existing_ids:
        raise SystemExit('An animation entry does not match a course example.')
    unknown = set(args.only or []) - existing_ids
    if unknown:
        raise SystemExit(f'Unknown card IDs: {sorted(unknown)}')
    for record in scenes:
        if record['id'] in overrides:
            record['scene'] = overrides[record['id']]
    scenes = [record for record in scenes if record['id'] not in covered and (not args.only or record['id'] in args.only)]
    args.output.mkdir(parents=True, exist_ok=True)
    for identity, card in reviewed.items():
        if args.only and identity not in args.only:
            continue
        source = OUTPUT / (identity + '.webp')
        data = source.read_bytes()
        if sha256(data).hexdigest() != card['sha256']:
            raise SystemExit(f'Approved image hash mismatch: {identity}')
        if source.resolve() != (args.output / source.name).resolve():
            (args.output / source.name).write_bytes(data)
    jobs = [(scene,args.output) for scene in scenes]
    if args.jobs == 1:
        sizes = list(map(render, jobs))
    else:
        with ProcessPoolExecutor(max_workers=args.jobs) as pool:
            sizes = list(pool.map(render,jobs,chunksize=8))
    render_featured(featured, set(args.only or []), args.output)
    print(f'Rendered {len(sizes)} animated illustrations ({sum(sizes)/1048576:.1f} MiB).')


if __name__ == '__main__':
    main()
