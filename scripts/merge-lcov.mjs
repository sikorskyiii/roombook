import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const sources = [
  { file: 'apps/api/coverage/unit/lcov.info', prefix: 'apps/api' },
  { file: 'apps/api/coverage/e2e/lcov.info', prefix: 'apps/api' },
  { file: 'apps/web/coverage/lcov.info', prefix: 'apps/web' },
];
const output = process.argv[2] ?? 'coverage/lcov.info';

const files = new Map();

function entry(sf) {
  if (!files.has(sf)) files.set(sf, { lines: new Map(), branches: new Map() });
  return files.get(sf);
}

for (const { file, prefix } of sources) {
  if (!existsSync(file)) {
    console.warn(`skip: ${file} not found`);
    continue;
  }
  let current;
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (line.startsWith('SF:')) {
      const sf = line.slice(3);
      const rel = path.isAbsolute(sf) ? path.relative(process.cwd(), sf) : path.join(prefix, sf);
      current = entry(rel.split(path.sep).join('/'));
    } else if (line.startsWith('DA:') && current) {
      const [ln, hits] = line.slice(3).split(',');
      current.lines.set(Number(ln), (current.lines.get(Number(ln)) ?? 0) + Number(hits));
    } else if (line.startsWith('BRDA:') && current) {
      const [ln, block, branch, taken] = line.slice(5).split(',');
      const key = `${ln},${block},${branch}`;
      const hits = taken === '-' ? 0 : Number(taken);
      current.branches.set(key, (current.branches.get(key) ?? 0) + hits);
    } else if (line === 'end_of_record') {
      current = undefined;
    }
  }
}

let lf = 0;
let lh = 0;
let brf = 0;
let brh = 0;
const out = [];
for (const [sf, { lines, branches }] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
  out.push('TN:', `SF:${sf}`);
  const sortedLines = [...lines].sort(([a], [b]) => a - b);
  for (const [ln, hits] of sortedLines) out.push(`DA:${ln},${hits}`);
  const covered = sortedLines.filter(([, h]) => h > 0).length;
  out.push(`LF:${sortedLines.length}`, `LH:${covered}`);
  for (const [key, hits] of branches) out.push(`BRDA:${key},${hits}`);
  const takenBranches = [...branches.values()].filter((h) => h > 0).length;
  out.push(`BRF:${branches.size}`, `BRH:${takenBranches}`, 'end_of_record');
  lf += sortedLines.length;
  lh += covered;
  brf += branches.size;
  brh += takenBranches;
}

mkdirSync(path.dirname(output), { recursive: true });
writeFileSync(output, out.join('\n') + '\n');

const pct = (a, b) => (b === 0 ? 100 : Math.round((a / b) * 10000) / 100);
console.log(
  JSON.stringify({ files: files.size, lines: pct(lh, lf), branches: pct(brh, brf) }, null, 2),
);
