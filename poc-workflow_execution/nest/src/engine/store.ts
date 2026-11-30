import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { StepStore } from './engine.js';

export const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://area:area@127.0.0.1:5432/area';
export interface EffectLog { recordEffect(key: string): Promise<number> }

export class MemoryStore implements StepStore, EffectLog {
  steps = new Map<string, Record<string, any>>();
  effects = new Map<string, number>();
  async getStep(r: string, n: string) { return this.steps.get(`${r}:${n}`); }
  async saveStep(r: string, n: string, o: Record<string, any>) { this.steps.set(`${r}:${n}`, o); }
  async recordEffect(key: string) { this.effects.set(key, (this.effects.get(key) ?? 0) + 1); return this.effects.get(key); }
}

/** PostgreSQL: run history (what the mobile app lists), step results and the effect log. */
export class PgStore implements StepStore, EffectLog {
  pool = new Pool({ connectionString: DATABASE_URL, max: 20 });
  async init() {
    await this.pool.query(`
      create table if not exists runs (
        run_id text primary key, workflow_id text not null, event_id text not null,
        status text not null default 'queued',
        created_at timestamptz not null default clock_timestamp(), finished_at timestamptz,
        unique (workflow_id, event_id));          -- hook de-duplication: same occurrence = same run
      create table if not exists step_runs (run_id text, node_id text, output jsonb not null, primary key (run_id, node_id));
      create table if not exists effects (key text primary key, calls int not null default 1)`);
  }
  async reset() { await this.pool.query('truncate runs, step_runs, effects'); }
  async close() { await this.pool.end(); }

  /** null = this event was already seen (duplicate). */
  async createRun(workflowId: string, eventId: string): Promise<string | null> {
    const id = randomUUID();
    const r = await this.pool.query('insert into runs (run_id, workflow_id, event_id) values ($1,$2,$3) on conflict (workflow_id, event_id) do nothing', [id, workflowId, eventId]);
    return r.rowCount ? id : null;
  }
  async finishRun(runId: string, status: 'succeeded' | 'failed') {
    await this.pool.query('update runs set status=$2, finished_at=clock_timestamp() where run_id=$1', [runId, status]);
  }
  async getStep(runId: string, nodeId: string) {
    const r = await this.pool.query('select output from step_runs where run_id=$1 and node_id=$2', [runId, nodeId]);
    return r.rows[0]?.output;
  }
  async saveStep(runId: string, nodeId: string, output: Record<string, any>) {
    await this.pool.query('insert into step_runs values ($1,$2,$3) on conflict do nothing', [runId, nodeId, output]);
  }
  async recordEffect(key: string) {
    const r = await this.pool.query('insert into effects (key) values ($1) on conflict (key) do update set calls = effects.calls + 1 returning calls', [key]);
    return r.rows[0].calls as number;
  }
  async finished() { return Number((await this.pool.query("select count(*) from runs where status in ('succeeded','failed')")).rows[0].count); }
  async status(runId: string) { return (await this.pool.query('select status from runs where run_id=$1', [runId])).rows[0]?.status as string; }
}
