// Stateless worker process: `ts-node src/engine/worker.ts <runner> [concurrency]`. Run N copies to scale.
import { FakeServices } from './effects.js';
import { createRunner, makeHandler } from './runners.js';
import { PgStore } from './store.js';

(async () => {
  const [, , name, conc] = process.argv;
  const store = new PgStore();
  const effects = new FakeServices(store, Number(process.env.LATENCY_MS ?? 200));
  const runner = createRunner(name);
  await runner.startWorker(makeHandler({ store, effects }), Number(conc ?? 50));
  console.log(`worker ready ${name} pid=${process.pid}`);
  process.on('SIGTERM', async () => { await runner.stop(); await store.close(); process.exit(0); });
})();
