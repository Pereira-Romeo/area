import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import { expect } from 'expect';
import { FakeServices } from './effects.js';
import { runWorkflow } from './engine.js';
import { createRunner, makeHandler, Runner, submit } from './runners.js';
import { MemoryStore, PgStore } from './store.js';
import fixtures from '../../../shared/fixtures.json' with { type: 'json' };

const fx = (prefix: string) => (fixtures as any[]).find((f) => f.name.startsWith(prefix)).wf;
const FOUR = fx('4 reactions'), COND = fx('condition');
const waitFor = async (cond: () => Promise<boolean>, ms = 20_000) => {
  const t0 = Date.now();
  while (!(await cond())) { if (Date.now() - t0 > ms) throw new Error('timeout'); await new Promise((r) => setTimeout(r, 100)); }
};

describe('engine (no infrastructure)', () => {
  const mk = (fail: string[] = []) => { const s = new MemoryStore(); return { s, fake: new FakeServices(s, 0, new Set(fail)) }; };

  it('walks 4 reactions in order and passes data between nodes', async () => {
    const { s, fake } = mk();
    const r = await runWorkflow(FOUR, { file_id: 'f1', name: 'a.txt' }, 'run1', { effects: fake, store: s });
    expect(r.status).toBe('succeeded');
    expect(r.steps.map((x) => x.nodeId)).toEqual(['node_1', 'node_2', 'node_3', 'node_4']);
    expect(fake.calls[0].params.text).toBe('a.txt');                                          // {{ trigger.name }}
    expect(fake.calls.find((c) => c.key === 'run1:node_3').params.body).toBe(r.steps[1].output.file_id); // {{ node_2.file_id }}
  });

  it('condition: takes the then or the else branch', async () => {
    const pay = (subject: string) => ({ subject, from: 'a@b.c', body: 'x' });
    const a = mk(), b = mk();
    const t = await runWorkflow(COND, pay('this is urgent'), 'r1', { effects: a.fake, store: a.s });
    const e = await runWorkflow(COND, pay('hello'), 'r2', { effects: b.fake, store: b.s });
    expect([t.branch, t.steps.map((x) => x.nodeId)]).toEqual(['then', ['node_1', 'node_2']]);
    expect([e.branch, e.steps.map((x) => x.nodeId)]).toEqual(['else', ['node_1', 'node_3']]);
  });

  it('missing value: run fails (no throw, no retry) and later steps never run', async () => {
    const { s, fake } = mk();
    const r = await runWorkflow(FOUR, { file_id: 'f1' }, 'run1', { effects: fake, store: s }); // no trigger.name
    expect(r).toMatchObject({ status: 'failed', error: 'missing value: trigger.name', steps: [] });
    expect(fake.calls).toHaveLength(0);
  });

  it('substitution replaces data only: values are never evaluated or re-expanded', async () => {
    const { s, fake } = mk();
    await runWorkflow(FOUR, { file_id: 'f1', name: '{{ node_9.x }} ${process.exit()}' }, 'run1', { effects: fake, store: s });
    expect(fake.calls[0].params.text).toBe('{{ node_9.x }} ${process.exit()}');
  });

  it('transient error is thrown; the retry resumes without replaying finished steps', async () => {
    const { s, fake } = mk(['node_3']);
    const deps = { effects: fake, store: s };
    await expect(runWorkflow(FOUR, { file_id: 'f1', name: 'a' }, 'run1', deps)).rejects.toThrow('503');
    const r = await runWorkflow(FOUR, { file_id: 'f1', name: 'a' }, 'run1', deps);
    expect(r.steps.map((x) => x.status)).toEqual(['resumed', 'resumed', 'ok', 'ok']);
    expect([...s.effects.values()]).toEqual([1, 1, 1, 1]); // nothing sent twice
  });
});

for (const name of ['in-process', 'bullmq', 'pg-boss']) {
  describe(`runner: ${name} (PostgreSQL + Redis)`, () => {
    let store: PgStore, runner: Runner;
    before(async () => { store = new PgStore(); await store.init(); });
    beforeEach(async () => {
      await store.reset();
      runner = createRunner(name);
      await runner.reset();
      await runner.startWorker(makeHandler({ store, effects: new FakeServices(store, 20, new Set(['node_2'])) }), 10);
    });
    afterEach(async () => { await runner.stop(); });
    after(async () => { await store.close(); });

    it('completes a 4-reaction workflow after a transient failure; each effect happens once', async () => {
      const id = await submit(store, runner, 'wf1', FOUR, 'evt1', { file_id: 'f1', name: 'a.txt' });
      await waitFor(async () => (await store.status(id)) === 'succeeded');
      const eff = (await store.pool.query('select calls from effects')).rows;
      expect(eff).toHaveLength(4);
      expect(eff.every((e) => e.calls === 1)).toBe(true);
    });

    it('the same event submitted twice creates one run', async () => {
      const a = await submit(store, runner, 'wf1', FOUR, 'evt2', { file_id: 'f1', name: 'a.txt' });
      const b = await submit(store, runner, 'wf1', FOUR, 'evt2', { file_id: 'f1', name: 'a.txt' });
      expect(a).toBeTruthy();
      expect(b).toBeNull();
      await waitFor(async () => (await store.status(a)) === 'succeeded');
      expect((await store.pool.query('select count(*) from runs')).rows[0].count).toBe('1');
    });
  });
}
