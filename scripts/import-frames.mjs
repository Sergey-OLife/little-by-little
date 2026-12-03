import { copyFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const [source] = process.argv.slice(2);
if (!source || !existsSync(source)) {
  console.error('Usage: node scripts/import-frames.mjs <папка с n-*.webp>');
  process.exit(1);
}

const art = 'dist/assets/animation';
const limit = 82 * 1024;

function webpSize(bytes) {
  const format = bytes.toString('ascii', 12, 16);
  if (format === 'VP8 ') return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
  if (format === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (format === 'VP8X') return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  return [0, 0];
}

const files = readdirSync(source).filter(name => /^n-\d+\.webp$/u.test(name)).sort();
const rejected = [];
const accepted = [];
for (const name of files) {
  const path = join(source, name);
  const bytes = readFileSync(path);
  const rank = Number(name.slice(2, -5));
  const [width, height] = webpSize(bytes);
  const problems = [];
  if (!(rank >= 1 && rank <= 6200)) problems.push('ранг вне курса');
  if (bytes.length > limit) problems.push('вес ' + Math.round(bytes.length / 1024) + ' КБ');
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') problems.push('не WebP');
  if (width !== 608 || height !== 384) problems.push('размер ' + width + '×' + height);
  if (problems.length) { rejected.push({ name, problems }); continue; }
  copyFileSync(path, join(art, name));
  accepted.push({ name, size: statSync(path).size });
}

execFileSync('node', ['scripts/build-course-data.mjs'], { stdio: 'inherit' });

console.log('принято: ' + accepted.length);
console.log('отклонено: ' + rejected.length);
for (const item of rejected) console.log('  ' + item.name + ': ' + item.problems.join(', '));
const total = readdirSync(art).filter(name => /^n-\d+\.webp$/u.test(name)).length;
console.log('кадров нового курса в сборке: ' + total);
