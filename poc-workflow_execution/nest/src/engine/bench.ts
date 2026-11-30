// ts-node src/engine/bench.ts <in-process|bullmq|pg-boss> <runs> <worker processes> <concurrency per worker>
import { execSync } from 'child_process';
import { FakeServices } from './effects.js';
import { createRunner, makeHandler, submit } from './runners.js';
import { spawnWorker } from './spawn.js';
import { PgStore } from './store.js';
import fixtures from '../../../shared/fixtures.json' with { type: 'json' };

const FOUR = (fixtures as any[]).find((f) => f.name.startsWith('4 reactions')).wf;
const [name, N, W, C] = [process.argv[2], +process.argv[3], +process.argv[4], +process.argv[5]];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const store = new PgStore(); await store.init(); await store.reset();
  const runner = createRunner(name); await runner.reset();
  const workers: any[] = [];
  let peak = 0;
  if (name === 'in-process') await runner.startWorker(makeHandler({ store, effects: new FakeServices(store, 200) }), C);
  else for (let i = 0; i < W; i++) workers.push(await spawnWorker(name, C, { LATENCY_MS: '200' }));
  const t0 = Date.now();
  const sampler = setInterval(() => { peak = Math.max(peak, process.memoryUsage().rss); }, 200);
  for (let i = 0; i < N; i += 50) await Promise.all(Array.from({ length: Math.min(50, N - i) }, (_, k) => submit(store, runner, 'wf', FOUR, `e${i + k}`, { file_id: 'f', name: 'a' })));
  while ((await store.finished()) < N) await sleep(100);
  const secs = (Date.now() - t0) / 1000;
  clearInterval(sampler);
  const q = (await store.pool.query(`select count(*) filter (where status='succeeded') ok,
     percentile_cont(0.5) within group (order by extract(epoch from finished_at - created_at)) p50,
     percentile_cont(0.95) within group (order by extract(epoch from finished_at - created_at)) p95 from runs`)).rows[0];
  const mb = (kb: number) => Math.round(kb / 1024);
  const wr = workers.map((w) => mb(+execSync(`ps -o rss= -p ${w.pid}`).toString().trim()));
  console.log(JSON.stringify({ runner: name, runs: N, workers: name === 'in-process' ? 0 : W, concurrencyPerWorker: C,
    seconds: +secs.toFixed(1), runsPerSec: +(N / secs).toFixed(1), p50: +(+q.p50).toFixed(2), p95: +(+q.p95).toFixed(2), ok: +q.ok,
    rssMB: name === 'in-process' ? { process: mb(peak / 1024) } : { workers: wr } }));
  workers.forEach((w) => w.kill('SIGTERM'));
  await runner.stop(); await store.close(); process.exit(0);
})();
