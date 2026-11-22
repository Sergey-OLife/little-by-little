"""Render the authored card image collection as WebP, with stable variants."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from hashlib import blake2b
import json
from pathlib import Path
from random import Random
import re

from rendering import Canvas
from scenes import stage

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_INPUT = ROOT / 'reproducibility' / 'illustrations' / 'scenes.jsonl'
DEFAULT_OUTPUT = ROOT / 'dist' / 'assets' / 'voxel'

def render(job):
    record, output = job
    identity = record['id']
    seed = int.from_bytes(blake2b((identity + '\0' + record['text']).encode(), digest_size=8).digest(), 'big')
    rng = Random(seed)
    weather = record['scene'][4]
    zoom = rng.choice([.925,.965,1.0,1.03,1.055])
    if identity == 'w-3':
        zoom = 1.03
    canvas = Canvas(weather, zoom=zoom, shift=rng.choice([-.024,-.014,0,.014,.024]))
    try:
        stage(canvas, record, rng)
    except ValueError as error:
        raise ValueError(f'{identity}: {error}') from error
    finished = canvas.render(rng)
    output = output / (identity + '.webp')
    finished.save(output, format='WEBP', quality=76, method=3)
    return output.stat().st_size

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=DEFAULT_INPUT)
    parser.add_argument('--output', type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument('--only', nargs='+', metavar='ID')
    parser.add_argument('--jobs', type=int, default=6)
    args = parser.parse_args()
    scenes = [json.loads(line) for line in args.input.read_text(encoding='utf-8').splitlines() if line]
    if args.only:
        scenes = [scene for scene in scenes if scene['id'] in args.only]
    ids = [scene['id'] for scene in scenes]
    if (not ids or set(ids) != set(args.only or ids) or len(ids) != len(set(ids)) or
        any(not re.fullmatch(r'[a-z0-9][a-z0-9-]{2,100}', identity) for identity in ids)):
        raise SystemExit('Invalid or duplicate card illustration IDs')
    args.output.mkdir(parents=True, exist_ok=True)
    jobs = [(record, args.output) for record in scenes]
    if args.jobs == 1:
        sizes = list(map(render,jobs))
    else:
        with ProcessPoolExecutor(max_workers=args.jobs) as pool:
            sizes = list(pool.map(render,jobs,chunksize=8))
    print(f'Rendered {len(sizes)} unique card illustrations ({sum(sizes)/1048576:.1f} MiB).')

if __name__ == '__main__':
    main()
