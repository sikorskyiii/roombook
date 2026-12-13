#!/usr/bin/env node
// Збирає shift-right метрики з GitHub Actions і оновлює розділ у docs/metrics.md:
//   доступність і час відгуку проду (Uptime monitor), розгортання і відкати (Deploy).
// Запуск: node scripts/metrics-report.mjs [--since 2026-12-13]   (потрібен автентифікований gh)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const START = '<!-- shift-right:start -->';
const END = '<!-- shift-right:end -->';
const DOC = new URL('../docs/metrics.md', import.meta.url);

const args = process.argv.slice(2);
const sinceArg = args[args.indexOf('--since') + 1];
const since = args.includes('--since') && sinceArg ? new Date(sinceArg) : new Date(0);

const repo = execFileSync('gh', ['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner'])
  .toString()
  .trim();
const gh = (path) =>
  JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', path]).toString());

function runsOf(workflow) {
  let pages;
  try {
    pages = gh(`repos/${repo}/actions/workflows/${workflow}/runs?status=completed&per_page=100`);
  } catch {
    // Workflow ще не потрапив у main (GitHub повертає 404) — прогонів немає
    return [];
  }
  return pages.flatMap((page) => page.workflow_runs).filter((r) => new Date(r.created_at) >= since);
}

const pct = (a, b) => (b ? ((100 * a) / b).toFixed(2) : '—');
function quantile(values, q) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
}
const fmt = (v) => (v == null ? '—' : String(v));
const day = (iso) => iso.slice(0, 10);

// ---------- Uptime monitor ----------
const monitorRuns = runsOf('monitor.yml').filter((r) =>
  ['success', 'failure'].includes(r.conclusion),
);
const artifacts = gh(`repos/${repo}/actions/artifacts?per_page=100`)
  .flatMap((page) => page.artifacts)
  .filter((a) => a.name.startsWith('uptime-') && !a.expired);
const tmp = mkdtempSync(join(tmpdir(), 'uptime-'));
const probes = [];
for (const run of monitorRuns) {
  const art = artifacts.find((a) => a.name === `uptime-${run.id}`);
  if (!art) continue;
  const zip = join(tmp, `${run.id}.zip`);
  writeFileSync(zip, execFileSync('gh', ['api', `repos/${repo}/actions/artifacts/${art.id}/zip`]));
  probes.push(JSON.parse(execFileSync('unzip', ['-p', zip, 'uptime.json']).toString()));
}
const checks = probes.flatMap((p) => p.checks.map((c) => ({ ...c, timestamp: p.timestamp })));
const endpoints = [...new Set(checks.map((c) => c.url))];
const okRuns = monitorRuns.filter((r) => r.conclusion === 'success').length;

// ---------- Deploy ----------
const deployRuns = runsOf('deploy.yml').filter((r) => r.conclusion !== 'skipped');
const deploys = deployRuns.map((run) => {
  const [job] = gh(`repos/${repo}/actions/runs/${run.id}/jobs`)[0].jobs;
  const stepOf = (name) => job?.steps.find((s) => s.name.startsWith(name));
  const step = (name) => stepOf(name)?.conclusion ?? 'skipped';
  const minutes = (a, b) => (a && b ? (new Date(b) - new Date(a)) / 60000 : null);
  return {
    event: run.event === 'workflow_dispatch' ? 'вручну' : 'після CI',
    // від коміту, що потрапив у main (коміт злиття), до кінця успішного розгортання
    leadMin: minutes(run.head_commit?.timestamp, run.updated_at),
    // скільки нова версія працювала в проді до завершення відкату
    badMin: minutes(stepOf('Deploy api and web')?.completed_at, stepOf('Roll back')?.completed_at),
    id: run.id,
    url: run.html_url,
    sha: run.head_sha.slice(0, 7),
    date: run.created_at,
    attempt: run.run_attempt,
    conclusion: run.conclusion,
    deploy: step('Deploy api and web'),
    smoke: step('Post-deploy smoke'),
    rollback: step('Roll back'),
  };
});
const reachedRender = deploys.filter((d) => d.deploy === 'success');
const rollbacks = deploys.filter((d) => d.rollback !== 'skipped' && d.deploy === 'success');

// ---------- Markdown ----------
const lines = [START, '', '## Shift-right: розгортання і моніторинг проду', ''];
lines.push(
  `Згенеровано \`scripts/metrics-report.mjs\` ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC` +
    (since.getTime() ? ` за період від ${day(since.toISOString())}` : '') +
    '. Прод: Render (Free) + Neon (Free).',
  '',
  '### Доступність (workflow «Uptime monitor», кожні 15 хв)',
  '',
);
if (!monitorRuns.length) {
  lines.push('Прогонів моніторингу ще немає.', '');
} else {
  const first = day(monitorRuns.at(-1).created_at);
  const last = day(monitorRuns[0].created_at);
  lines.push(
    `Перевірок: ${monitorRuns.length} (${first} – ${last}), успішних: ${okRuns}, доступність: **${pct(okRuns, monitorRuns.length)} %**. ` +
      'Холодний старт безкоштовного тарифу не вважається відмовою, якщо повторний «теплий» запит вклався в поріг 2000 мс.',
    '',
    '| Ендпоінт | Перевірок | Доступність, % | p50, мс | p95, мс | Холодних стартів | p95 першого запиту при холодному старті, мс |',
    '| -------- | --------- | -------------- | ------- | ------- | ---------------- | ------------------------------------------ |',
  );
  for (const url of endpoints) {
    const cs = checks.filter((c) => c.url === url);
    const warm = cs.filter((c) => c.status >= 200 && c.status < 400).map((c) => c.ms);
    const cold = cs.filter((c) => c.cold);
    lines.push(
      `| \`${new URL(url).pathname}\` (${new URL(url).host.split('.')[0]}) | ${cs.length} | ${pct(cs.filter((c) => c.ok).length, cs.length)} | ${fmt(quantile(warm, 0.5))} | ${fmt(quantile(warm, 0.95))} | ${cold.length} | ${fmt(quantile(cold.map((c) => c.first_ms).filter(Number.isFinite), 0.95))} |`,
    );
  }
  lines.push('');
  const failed = monitorRuns.filter((r) => r.conclusion === 'failure');
  if (failed.length) {
    lines.push('Невдалі перевірки:', '');
    for (const r of failed.slice(0, 20))
      lines.push(
        `- ${r.created_at.replace('T', ' ').slice(0, 16)} UTC — [run ${r.id}](${r.html_url})`,
      );
    lines.push('');
  }
}

lines.push(
  '### Розгортання і відкати (workflow «Deploy»)',
  '',
  `Прогонів Deploy: ${deploys.length}; дійшли до Render: ${reachedRender.length}; ` +
    `успішних (smoke пройшов): ${deploys.filter((d) => d.conclusion === 'success').length}; ` +
    `автоматичних відкатів: ${rollbacks.length}.`,
  '',
  '| Дата (UTC) | Запуск | Коміт | Спроба | Render | Smoke | Відкат | Результат |',
  '| ---------- | ------ | ----- | ------ | ------ | ----- | ------ | --------- |',
);
for (const d of deploys) {
  lines.push(
    `| ${d.date.replace('T', ' ').slice(0, 16)} | ${d.event} | \`${d.sha}\` | ${d.attempt} | ${d.deploy} | ${d.smoke} | ${d.rollback} | [${d.conclusion}](${d.url}) |`,
  );
}
// Орієнтовні DORA: лише автоматичні розгортання після CI (ручний запуск — демонстрація з навмисним дефектом)
const auto = deploys.filter((d) => d.event === 'після CI' && d.deploy === 'success');
const ok = auto.filter((d) => d.conclusion === 'success');
const failedAuto = auto.filter((d) => d.conclusion !== 'success');
const med = (xs) => quantile(xs.filter(Number.isFinite), 0.5);
const r1 = (v) => (v == null ? '—' : v.toFixed(1));
lines.push(
  '',
  'Спроба > 1 — перезапуск того самого прогону (GitHub показує лише останню спробу). ' +
    'Для ручного запуску (workflow_dispatch) у стовпчику «Коміт» стоїть коміт main, з якого запущено workflow; розгорнутий SHA задано вхідним параметром і видно в Job Summary прогону.',
  '',
  '#### Орієнтовні метрики DORA',
  '',
  'Пораховано лише за автоматичними розгортаннями після CI, що дійшли до Render; вибірка мала, тож значення орієнтовні.',
  '',
  `- Частота розгортань: ${ok.length} успішних` +
    (ok.length
      ? ` (${ok.at(-1).date.replace('T', ' ').slice(0, 16)} – ${ok[0].date.replace('T', ' ').slice(0, 16)} UTC)`
      : '') +
    '.',
  `- Час виконання змін (коміт злиття → кінець розгортання), медіана: ${r1(med(ok.map((d) => d.leadMin)))} хв.`,
  `- Частка невдалих змін: ${failedAuto.length} з ${auto.length} (${pct(failedAuto.length, auto.length)} %).`,
  `- Час роботи невдалої версії до завершення відкату, медіана: ${r1(med(rollbacks.map((d) => d.badMin)))} хв.`,
  END,
);

const doc = readFileSync(DOC, 'utf8');
const section = lines.join('\n');
const next = doc.includes(START)
  ? doc.replace(new RegExp(`${START}[\\s\\S]*?${END}`), section)
  : `${doc.trimEnd()}\n\n${section}\n`;
writeFileSync(DOC, next);
console.log(
  `docs/metrics.md updated: ${monitorRuns.length} monitor runs, ${deploys.length} deploy runs`,
);
