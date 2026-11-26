"""Launch the shared snapshot verifier with Node.js."""
from pathlib import Path
import shutil
import subprocess
import sys

node = shutil.which('node')
if node is None:
    print('Node.js was not found.', file=sys.stderr)
    raise SystemExit(2)

script = Path(__file__).resolve().with_name('snapshot.mjs')
raise SystemExit(subprocess.call([node, str(script), 'verify']))
