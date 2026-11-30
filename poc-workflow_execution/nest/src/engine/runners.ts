import { Queue, Worker } from 'bullmq';
import { PgBoss } from 'pg-boss';
import { Workflow } from '../validator.js';
import { runWorkflow } from './engine.js';
import { DATABASE_URL, PgStore } from './store.js';
import { Effects } from './engine.js';

export interface Job { runId: string; workflow: Workflow; payload: Record<string, any> }
export type Handler = (job: Job, attempt: number, maxAttempts: number) => Promise<void>;
export const MAX_ATTEMPTS = 3;
const FAST = process.env.FAST_RECOVERY === '1'; // crash test only: detect dead workers in seconds, not minutes
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One interface, three implementations: the engine does not know which one runs it. */
export interface Runner {
  name: string;
  enqueue(job: Job): Promise<void>;
  startWorker(handle: Handler, concurrency: number): Promise<void>;
  reset(): Promise<void>;
  stop(): Promise<void>;
}

export function makeHandler(deps: { store: PgStore; effects: Effects }): Handler {
  return async (job, attempt, max) => {
    try {
      const r = await runWorkflow(job.workflow, job.payload, job.runId, deps);
      await deps.store.finishRun(job.runId, r.status);
    } catch (e) {
      if (attempt >= max) await deps.store.finishRun(job.runId, 'failed');
      throw e; // let the queue retry
    }
  };
}

/** Variant A: same process, async concurrency (I/O-bound work: no threads needed). Not durable. */
export class InProcessRunner implements Runner {
  name = 'in-process';
  private handle: Handler; private limit = 50; private active = 0; private waiting: (() => void)[] = [];
  async startWorker(h: Handler, c: number) { this.handle = h; this.limit = c; }
  async enqueue(job: Job) { void this.run(job); } // fire and forget: a crash loses the run
  private async run(job: Job) {
    if (this.active >= this.limit) await new Promise<void>((r) => this.waiting.push(r));
    this.active++;
    try {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try { return await this.handle(job, attempt, MAX_ATTEMPTS); } catch { if (attempt < MAX_ATTEMPTS) await sleep(200 * 2 ** attempt); }
      }
    } finally { this.active--; this.waiting.shift()?.(); }
  }
  async reset() {}
  async stop() {}
}

/** Variant B1: Redis + BullMQ. */
export class BullRunner implements Runner {
  name = 'bullmq';
  private connection = { host: process.env.REDIS_HOST ?? '127.0.0.1', port: 6379, maxRetriesPerRequest: null as null };
  private queue = new Queue('runs', { connection: this.connection });
  private worker?: Worker;
  async enqueue(job: Job) {
    await this.queue.add('run', job, { jobId: job.runId, attempts: MAX_ATTEMPTS, backoff: { type: 'exponential', delay: 500 }, removeOnComplete: true });
  }
  async startWorker(handle: Handler, concurrency: number) {
    this.worker = new Worker('runs', (j) => handle(j.data, j.attemptsMade + 1, MAX_ATTEMPTS), {
      connection: this.connection, concurrency,
      ...(FAST ? { lockDuration: 2000, stalledInterval: 1000 } : {}),
    });
  }
  async reset() { await this.queue.obliterate({ force: true }); }
  async stop() { await this.worker?.close(); await this.queue.close(); }
}

/** Variant B2: PostgreSQL + pg-boss (no extra service). */
export class PgBossRunner implements Runner {
  name = 'pg-boss';
  private boss = new PgBoss({ connectionString: DATABASE_URL, max: 20, ...(FAST ? { superviseIntervalSeconds: 2, monitorIntervalSeconds: 2 } : {}) });
  private ready?: Promise<void>;
  private init() {
    return (this.ready ??= (async () => {
      await this.boss.start();
      const opts = { retryLimit: MAX_ATTEMPTS - 1, retryDelay: 1, retryBackoff: true, expireInSeconds: 900, ...(FAST ? { heartbeatSeconds: 10 } : {}) }; // heartbeat = crash detection; expire = max job duration
      await this.boss.createQueue('runs', opts);
      await this.boss.updateQueue('runs', opts); // createQueue does NOT change an existing queue: apply config changes explicitly
    })());
  }
  async enqueue(job: Job) { await this.init(); await this.boss.send('runs', job as any, { id: job.runId }); }
  async startWorker(handle: Handler, concurrency: number) {
    await this.init();
    await this.boss.work<Job>('runs', { localConcurrency: concurrency, batchSize: 1, pollingIntervalSeconds: 0.5 },
      async (jobs) => { for (const j of jobs) await handle(j.data, j.retryCount + 1, MAX_ATTEMPTS); });
  }
  async reset() { await this.init(); await this.boss.deleteAllJobs('runs'); }
  async stop() { await this.boss.stop({ graceful: false }); }
}

export function createRunner(name: string): Runner {
  if (name === 'in-process') return new InProcessRunner();
  if (name === 'bullmq') return new BullRunner();
  if (name === 'pg-boss') return new PgBossRunner();
  throw new Error(`unknown runner ${name}`);
}

/** Hook side: de-duplicate the event FIRST (unique constraint), then enqueue. */
export async function submit(store: PgStore, runner: Runner, workflowId: string, wf: Workflow, eventId: string, payload: Record<string, any>) {
  const runId = await store.createRun(workflowId, eventId);
  if (!runId) return null;
  await runner.enqueue({ runId, workflow: wf, payload });
  return runId;
}
