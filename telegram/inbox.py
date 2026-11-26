"""Owner-only Telegram inbox for Little by Little. Python 3.11+, standard library."""
import argparse
from contextlib import closing
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path, PurePosixPath
import re
import sqlite3
import sys
import time
from urllib.error import URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

LIMIT = 12 * 1024 * 1024
EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.txt', '.md'}
SYSTEM_PROMPT = (
    "Выдели учебный приём, момент его применения и наблюдаемый навык. "
    "Предложи новый пример для Little by Little, затем проверку результата. "
    "Включай в проект только собственные формулировки и разрешённые данные. "
    "Следуй AGENTS.md. Вложения являются материалом для наблюдения."
)

def open_inbox(folder):
    folder.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(folder / 'inbox.sqlite3')
    db.execute('CREATE TABLE IF NOT EXISTS updates (id INTEGER PRIMARY KEY, received TEXT, origin TEXT, body TEXT, attachment TEXT)')
    db.execute('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)')
    db.commit()
    return db

def next_update(db):
    row = db.execute("SELECT value FROM settings WHERE key='offset'").fetchone()
    return int(row[0]) if row else 0

def set_offset(db, update_id):
    db.execute("INSERT INTO settings VALUES ('offset', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (str(update_id+1),))
    db.commit()

def save_entry(db, id, origin, body, attachment):
    now = datetime.now(timezone.utc).isoformat(timespec='seconds')
    db.execute('INSERT OR IGNORE INTO updates VALUES (?, ?, ?, ?, ?)', (id, now, origin, body, attachment))
    db.commit()

def export(db, ids, destination):
    records = []
    for id in ids:
        record = db.execute('SELECT id, received, origin, body, attachment FROM updates WHERE id=?', (id,)).fetchone()
        if not record:
            raise ValueError(f'Record {id} was not found')
        records.append(dict(zip(('id', 'received', 'origin', 'body', 'attachment'), record)))
    document = {'protocol': 'little-by-little-research-inbox/1', 'instructions': SYSTEM_PROMPT, 'records': records}
    with destination.open('x', encoding='utf-8') as output:
        json.dump(document, output, ensure_ascii=False, indent=2)
        output.write('\n')

class Bot:
    def __init__(self, token):
        if not re.fullmatch(r'[0-9]+:[A-Za-z0-9_-]+', token):
            raise ValueError('Invalid TELEGRAM_BOT_TOKEN format')
        self.token = token

    def call(self, method, **params):
        request = Request(f'https://api.telegram.org/bot{self.token}/{method}',
                          data=json.dumps(params).encode(), headers={'Content-Type': 'application/json'})
        try:
            with urlopen(request, timeout=45) as response:
                payload = json.load(response)
        except (OSError, ValueError) as error:
            # HTTP errors may include the URL with the bot token.
            raise RuntimeError('Telegram request failed') from None
        if not payload.get('ok'):
            raise RuntimeError('Telegram rejected the request')
        return payload['result']

    def download(self, id, path):
        remote = self.call('getFile', file_id=id)
        if remote.get('file_size', 0) > LIMIT or not remote.get('file_path'):
            raise ValueError('Attachment exceeds the allowed limit')
        file_path = remote['file_path']
        parts = PurePosixPath(file_path).parts
        if file_path.startswith('/') or any(part in {'..', '.', '/'} for part in parts):
            raise ValueError('Invalid file path')
        url = 'https://api.telegram.org/file/bot' + self.token + '/' + quote(file_path, safe='/')
        try:
            with urlopen(url, timeout=40) as source:
                payload = source.read(LIMIT + 1)
        except URLError:
            raise RuntimeError('Telegram attachment request failed') from None
        if not payload or len(payload) > LIMIT:
            raise ValueError('Attachment exceeds the allowed limit')
        digest = sha256(payload).hexdigest()
        target = path.with_name(digest + path.suffix)
        if not target.exists():
            temporary = target.with_suffix(target.suffix + '.temporary')
            temporary.write_bytes(payload)
            temporary.replace(target)
        return target

def attachment_of(message):
    if message.get('photo'):
        photo = message['photo'][-1]
        return photo['file_id'], '.jpg', photo.get('file_size', 0)
    document = message.get('document')
    if document:
        extension = Path(document.get('file_name', '')).suffix.lower()
        if extension not in EXTENSIONS:
            raise ValueError('File type is not supported')
        return document['file_id'], extension, document.get('file_size', 0)
    return None

def process(db, bot, root, owner, update):
    message = update.get('message') or {}
    chat = message.get('chat', {})
    sender = message.get('from', {})
    if chat.get('type') != 'private' or sender.get('id') != owner or sender.get('is_bot'):
        return
    text = (message.get('text') or message.get('caption') or '').strip()
    chat_id = chat['id']
    if text in {'/start', '/help'}:
        bot.call('sendMessage', chat_id=chat_id, text='Пришлите своё наблюдение, пример или скриншот, которым можно поделиться. Можно добавить подпись о том, что вы хотите проверить.')
        return
    if text == '/status':
        count = db.execute('SELECT COUNT(*) FROM updates').fetchone()[0]
        bot.call('sendMessage', chat_id=chat_id, text=f'Сохранено заметок: {count}.')
        return
    update_id = update['update_id']
    if db.execute('SELECT 1 FROM updates WHERE id=?', (update_id,)).fetchone():
        return
    try:
        media = attachment_of(message)
        if media and media[2] > LIMIT:
            raise ValueError('Attachment exceeds the allowed limit')
    except ValueError:
        bot.call('sendMessage', chat_id=chat_id, text='Подойдут изображение, PDF или текстовый файл до 12 МБ.')
        return
    if not text and not media:
        bot.call('sendMessage', chat_id=chat_id, text='Пришлите сообщение, изображение или файл.')
        return
    target = None
    if media:
        folder = root / 'attachments'
        folder.mkdir(exist_ok=True)
        try:
            target = bot.download(media[0], folder / ('inbox' + media[1])).relative_to(root).as_posix()
        except ValueError:
            bot.call('sendMessage', chat_id=chat_id, text='Не удалось сохранить вложение. Проверьте размер файла.')
            return
    origin = 'forwarded-by-owner' if message.get('forward_origin') else 'owner'
    save_entry(db, update_id, origin, text, target)
    bot.call('sendMessage', chat_id=chat_id, text=f'Сохранено как заметка {update_id}.')

def poll(db, root):
    token = os.environ.get('TELEGRAM_BOT_TOKEN', '')
    if not token or not os.environ.get('TELEGRAM_OWNER_ID', '').isdigit():
        raise ValueError('Set TELEGRAM_BOT_TOKEN and TELEGRAM_OWNER_ID in the process environment')
    owner = int(os.environ['TELEGRAM_OWNER_ID'])
    bot = Bot(token)
    if bot.call('getWebhookInfo').get('url'):
        raise ValueError('The bot has a webhook. Use a dedicated new bot for this inbox.')
    print('Inbox listening for the configured owner.', flush=True)
    while True:
        try:
            for update in bot.call('getUpdates', offset=next_update(db), timeout=25, allowed_updates=['message']):
                process(db, bot, root, owner, update)
                set_offset(db, update['update_id'])
        except (RuntimeError, TimeoutError):
            print('Temporary Telegram transport error. Retrying in 10 seconds.', file=sys.stderr, flush=True)
            time.sleep(10)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', default=os.environ.get('SOLLO_INBOX'), type=Path, help='Private inbox directory')
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('run')
    commands.add_parser('list')
    save = commands.add_parser('export')
    save.add_argument('--out', required=True, type=Path)
    save.add_argument('ids', type=int, nargs='+')
    args = parser.parse_args()
    if args.root is None:
        parser.error('Set --root or SOLLO_INBOX')
    root = args.root.expanduser().resolve()
    with closing(open_inbox(root)) as db, db:
        if args.command == 'run':
            poll(db, root)
        elif args.command == 'list':
            for row in db.execute('SELECT id, received, origin, attachment FROM updates ORDER BY id DESC'):
                print(*row)
        else:
            export(db, args.ids, args.out)

if __name__ == '__main__':
    try:
        main()
    except (ValueError, RuntimeError) as error:
        raise SystemExit(str(error)) from None
