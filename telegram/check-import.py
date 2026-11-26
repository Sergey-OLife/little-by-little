from pathlib import Path
import json
import subprocess
import sys
import tempfile

cli = Path(__file__).with_name('import-method.py')
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    agreement = root / 'agreement.json'
    feed = root / 'feed.json'
    result = root / 'review'
    agreement.write_text(json.dumps({'provider': 'test', 'permission_ref': 'test-fixture',
                                     'authorized_use': 'method-analysis'}))
    feed.write_text(json.dumps({'schema': 'teaching-patterns/1', 'provider': 'test', 'patterns': [
        {'id': 'listen', 'goal': 'Find the meaning', 'learner_action': 'Listen first', 'answer_reveal': 'After reply',
         'feedback': 'Show which turn helped', 'repeat_rule': 'Try a fresh turn', 'source_pages': ['discard from transfer']}
    ]}))
    cmd = [sys.executable, str(cli), '--agreement', str(agreement), '--file', str(feed), '--review-dir', str(result)]
    assert 'Added 1' in subprocess.run(cmd, check=True, capture_output=True, text=True).stdout
    assert 'Added 0' in subprocess.run(cmd, check=True, capture_output=True, text=True).stdout
    data = json.loads(next(result.glob('*.json')).read_text())
    assert data['status'] == 'needs-review'
    assert 'source_pages' not in data['pattern']
    agreement.write_text(json.dumps({'provider': 'test'}))
    assert subprocess.run(cmd, capture_output=True).returncode != 0
print('Licensed feed fixture verified, including duplicate detection and source-field minimization.')
