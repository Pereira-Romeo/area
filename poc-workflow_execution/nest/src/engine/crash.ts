// FAST_RECOVERY=1 ts-node src/engine/crash.ts <bullmq|pg-boss>: kill -9 a worker mid-run, start another, check recovery.
import { createRunner, submit } from './runners.js';
import { spawnWorker } from './spawn.js';
import { PgStore } from './store.js';
import fixtures from '../../../shared/fixtures.json' with { type: 'json' };

const FOUR = (fixtures as any[]).find((f) => f.name.startsWith('4 reactions')).wf;
const name = process.argv[2];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const store = new PgStore(); await store.init(); await store.reset();
  const runner = createRunner(name); await runner.reset();
  const env = { LATENCY_MS: '800', FAST_RECOVERY: '1' };
  const w1 = await spawnWorker(name, 5, env);
  const runId = await submit(store, runner, 'wf', FOUR, 'crash-evt', { file_id: 'f', name: 'a' });
  await sleep(1400);                                   // step 1 done (0.8 s), step 2 in flight
  const before = (await store.pool.query('select count(*) from step_runs')).rows[0].count;
  w1.kill('SIGKILL'); const tKill = Date.now();
  console.log(`[${name}] worker killed -9 with ${before} step(s) saved`);
  const w2 = await spawnWorker(name, 5, env);
  while ((await store.status(runId)) !== 'succeeded') { if (Date.now() - tKill > 60_000) throw new Error('not recovered'); await sleep(200); }
  const eff = (await store.pool.query('select key, calls from effects order by key')).rows;
  console.log(`[${name}] run succeeded ${((Date.now() - tKill) / 1000).toFixed(1)} s after the kill`);
  console.log(`[${name}] effects: ${eff.length} sent, calls per step: ${eff.map((e) => e.calls).join(',')}`);
  w2.kill('SIGTERM'); await runner.stop(); await store.close(); process.exit(0);
})();
