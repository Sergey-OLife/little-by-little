"""Verify each file in the handoff checksum manifest."""
from hashlib import sha256
from pathlib import Path

root = Path(__file__).resolve().parents[1]
manifest = root / 'SHA256SUMS.txt'
if not manifest.is_file():
    raise SystemExit('SHA256SUMS.txt is part of the portable archive. Extract the complete archive.')
found = set()
for row in manifest.read_text(encoding='utf-8').splitlines():
    digest, name = row.split('  ', 1)
    path = (root / name).resolve()
    if not path.is_relative_to(root) or path in found:
        raise SystemExit(f'Invalid or duplicate manifest path: {name}')
    found.add(path)
    if not path.is_file() or sha256(path.read_bytes()).hexdigest() != digest:
        raise SystemExit(f'Missing or changed file: {name}')
print(f'Snapshot verified: {len(found)} files.')
