"""Import a licensed structured pedagogy feed into a local review directory."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
from urllib.parse import urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener

LIMIT = 512 * 1024
FIELDS = ('goal', 'learner_action', 'answer_reveal', 'feedback', 'repeat_rule')
SCHEMA = 'teaching-patterns/1'
ID = re.compile(r'[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}')

class DirectHTTPS(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def fetch(agreement):
    endpoint = agreement['endpoint']
    parsed = urlsplit(endpoint)
    if parsed.scheme != 'https' or parsed.hostname != agreement['host'] or parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ValueError('Use the exact approved HTTPS endpoint without credentials in the URL')
    headers = {'Accept': 'application/json'}
    token = os.environ.get('SOLLO_METHOD_FEED_TOKEN')
    if token:
        headers['Authorization'] = 'Bearer ' + token
    try:
        with build_opener(DirectHTTPS()).open(Request(endpoint, headers=headers), timeout=30) as response:
            return response.read(LIMIT + 1)
    except OSError:
        raise ValueError('Licensed feed request failed') from None

def proposals(raw, agreement):
    if len(raw) > LIMIT:
        raise ValueError('Feed exceeds the size limit')
    payload = json.loads(raw)
    if payload.get('schema') != SCHEMA or payload.get('provider') != agreement['provider']:
        raise ValueError('Feed schema or provider does not match the agreement')
    entries = payload.get('patterns', [])
    if not isinstance(entries, list) or len(entries) > 100:
        raise ValueError('Feed must contain at most 100 patterns')
    seen = set()
    for pattern in entries:
        key = pattern.get('id')
        if not isinstance(key, str) or not ID.fullmatch(key) or key in seen:
            raise ValueError('Missing or duplicate pattern id')
        seen.add(key)
        values = {}
        for field in FIELDS:
            value = pattern.get(field, '')
            if not isinstance(value, str) or not 1 <= len(value.strip()) <= 600:
                raise ValueError(f'Invalid pattern field {field}')
            values[field] = value.strip()
        yield {
            'status': 'needs-review',
            'source': {'provider': agreement['provider'], 'permission_ref': agreement['permission_ref'],
                       'pattern_id': key},
            'pattern': values,
        }

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--agreement', type=Path, required=True)
    parser.add_argument('--review-dir', type=Path, required=True)
    parser.add_argument('--file', type=Path, help='Read a licensed feed export instead of fetching its authorized endpoint')
    args = parser.parse_args()
    agreement = json.loads(args.agreement.read_text(encoding='utf-8'))
    if agreement.get('authorized_use') != 'method-analysis' or not agreement.get('permission_ref') or not agreement.get('provider'):
        raise ValueError('Record the provider permission reference for method analysis')
    if args.file:
        with args.file.open('rb') as exported:
            raw = exported.read(LIMIT + 1)
    else:
        raw = fetch(agreement)
    items = list(proposals(raw, agreement))
    args.review_dir.mkdir(parents=True, exist_ok=True)
    created = 0
    for item in items:
        data = (json.dumps(item, ensure_ascii=False, sort_keys=True, indent=2) + '\n').encode()
        file = args.review_dir / (sha256(data).hexdigest() + '.json')
        try:
            with file.open('xb') as output:
                output.write(data)
            created += 1
        except FileExistsError:
            continue
    print(f'Received {len(items)} method patterns. Added {created} new items for review.')

if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, KeyError, AttributeError, TypeError) as error:
        raise SystemExit(str(error)) from None
