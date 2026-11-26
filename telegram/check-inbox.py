from contextlib import closing
from pathlib import Path
import json
import tempfile
from inbox import export, next_update, open_inbox, process, set_offset

class TestBot:
    sent = []
    downloaded = []

    def call(self, method, **params):
        self.sent.append((method, params))

    def download(self, id, path):
        self.downloaded.append(id)
        path.write_bytes(b'sample')
        return path

with tempfile.TemporaryDirectory() as scratch, closing(open_inbox(Path(scratch))) as db:
    root = Path(scratch)
    bot = TestBot()
    message = {'chat': {'type': 'private', 'id': 17}, 'from': {'id': 17}}
    note = {'update_id': 200, 'message': {**message, 'caption': 'Проверить паузу перед показом текста',
            'photo': [{'file_id': 'small'}, {'file_id': 'large'}]}}
    process(db, bot, root, 999, note)
    assert not bot.sent and not bot.downloaded
    process(db, bot, root, 17, {'update_id': 199, 'message': {**message, 'chat': {'type': 'group', 'id': 17}, 'text': 'no'}})
    assert not bot.sent
    process(db, bot, root, 17, note)
    process(db, bot, root, 17, note)
    assert bot.downloaded == ['large']
    assert len(bot.sent) == 1
    process(db, bot, root, 17, {'update_id': 201, 'message': {**message, 'text': 'Сначала проверить смысл реплики.'}})
    set_offset(db, 201)
    assert next_update(db) == 202
    output = root / 'sample.json'
    export(db, [200, 201], output)
    records = json.loads(output.read_text(encoding='utf-8'))['records']
    assert len(records) == 2 and records[0]['attachment'] == 'attachments/inbox.jpg'
    assert records[1]['attachment'] is None and records[1]['body'].startswith('Сначала')
    try:
        export(db, [200], output)
    except FileExistsError:
        pass
    else:
        raise AssertionError('Export overwrote an existing file')
assert not root.exists(), 'The temporary inbox directory was not removed'
print('Telegram inbox verified with simulated Bot API messages and an owner-only export.')
