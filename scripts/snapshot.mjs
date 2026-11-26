import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = 'SHA256SUMS.txt';
const manifestPath = join(root, manifest);
const excluded = new Set(['.git', 'node_modules', 'private-inbox', '__pycache__']);
const privateFile = name => name === '.env' || name.startsWith('.env.') ||
  name.endsWith('.sqlite3') || name.endsWith('.onnx') || name.endsWith('.pyc');

function validPath(path) {
  return !/[\u0000-\u001f\u007f\\:]/u.test(path) &&
    path.split('/').every(part => part && part !== '.' && part !== '..');
}

function inventory(folder, prefix, files, problems) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (excluded.has(entry.name) || privateFile(entry.name) || path === manifest) continue;
    if (!validPath(path)) {
      problems.push(`Недопустимый путь: ${JSON.stringify(path)}`);
      continue;
    }
    const absolute = join(folder, entry.name);
    if (entry.isDirectory()) inventory(absolute, path + '/', files, problems);
    else if (entry.isFile()) files.set(path, absolute);
    else problems.push(`Неподдерживаемый тип файла: ${path}`);
  }
}

function digest(absolute) {
  return createHash('sha256').update(readFileSync(absolute)).digest('hex');
}

function windowsDigest(absolute) {
  return createHash('sha256')
    .update(readFileSync(absolute).toString('latin1').replaceAll('\r\n', '\n'), 'latin1')
    .digest('hex');
}

function writeSnapshot(files) {
  const rows = [...files.keys()].sort().map(path => `${digest(files.get(path))}  ${path}`);
  writeFileSync(manifestPath, rows.join('\n') + '\n', 'utf8');
  console.log(`Snapshot written: ${files.size} files.`);
}

function readManifest(problems) {
  const hashes = new Map();
  let source;
  try {
    source = readFileSync(manifestPath, 'utf8');
  } catch (error) {
    problems.push(`Не удалось открыть ${manifest}: ${error.code ?? error.message}`);
    return null;
  }
  const rows = source.split('\n');
  if (rows.at(-1) === '') rows.pop();
  for (const [index, row] of rows.entries()) {
    const match = /^([a-f0-9]{64})  (.+)$/u.exec(row);
    if (!match || !validPath(match[2])) {
      problems.push(`Неверная строка ${index + 1} в ${manifest}`);
      continue;
    }
    const [, hash, path] = match;
    if (hashes.has(path)) problems.push(`Повтор пути в манифесте: ${path}`);
    else hashes.set(path, hash);
  }
  return hashes;
}

function filesWord(count) {
  const two = count % 100;
  const last = count % 10;
  if (two >= 11 && two <= 14) return 'файлов';
  return last === 1 ? 'файл' : last >= 2 && last <= 4 ? 'файла' : 'файлов';
}

function verifySnapshot(files, problems) {
  const hashes = readManifest(problems);
  if (hashes === null) return;
  const stale = [];
  for (const [path, expected] of hashes) {
    const actual = files.get(path);
    if (!actual) {
      problems.push(`Отсутствует: ${path}`);
      continue;
    }
    try {
      if (digest(actual) === expected) continue;
      if (windowsDigest(actual) === expected) stale.push(path);
      else problems.push(`Хеш не совпадает: ${path}`);
    } catch (error) {
      problems.push(`Не удалось прочитать ${path}: ${error.code ?? error.message}`);
    }
  }
  if (stale.length) {
    problems.push(`Переводы строк не перечитаны: ${stale.length} ${filesWord(stale.length)} (${stale.slice(0, 3).join(', ')}${stale.length > 3 ? ', …' : ''}).`);
    problems.push('Выполните при чистом рабочем дереве: git rm -r --cached . -q и git reset --hard.');
  }
  for (const path of [...files.keys()].sort()) {
    if (!hashes.has(path)) problems.push(`Лишний файл: ${path}`);
  }
  if (problems.length === 0) console.log(`Snapshot verified: ${files.size} files.`);
}

const [command, ...extra] = process.argv.slice(2);
if (extra.length || !['write', 'verify'].includes(command)) {
  console.error('Использование: node scripts/snapshot.mjs write|verify');
  process.exitCode = 2;
} else {
  const files = new Map();
  const problems = [];
  try {
    inventory(root, '', files, problems);
    if (command === 'verify') verifySnapshot(files, problems);
    else if (problems.length === 0) writeSnapshot(files);
  } catch (error) {
    problems.push(error.message);
  }
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exitCode = 1;
}
