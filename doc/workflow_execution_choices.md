# Technical Choices: Workflow Execution

Table of contents:
1. **[Choice](#choice)**
2. **[Results](#results)**
3. **[Failure semantics](#failure-semantics)**


Proof of concept that one workflow engine can run in-process, on Redis (BullMQ) or on PostgreSQL (pg-boss). \
Tests: `npm run test:engine` (11, real PostgreSQL + Redis). Crash test: `src/engine/crash.ts`. Benchmark: `npm run bench`.


## Choice

**Choice: the engine behind a `Runner` interface; pg-boss as default queue, BullMQ kept as the tested alternative.** Both queues pass the same tests, so the engine does not depend on either.

- **Interface**: `runWorkflow()` is pure logic (two interfaces: `Effects`, `StepStore`). A runner only has `enqueue`, `startWorker`, `stop`. The worker is a stateless process (`worker.ts`), so scaling means starting more of them.
- **Why pg-boss**: PostgreSQL is already the database, so there is no extra service to run, secure and back up.
- **Cost of pg-boss**: about 20% less throughput with one worker (40.6 vs 51.6 runs/s), slower crash recovery (14 s vs 4.4 s), and a smaller ecosystem than BullMQ.
- **Threads**: no `worker_threads`. The work is I/O-bound: in-process async concurrency reaches 54 runs/s, as much as a single queue worker.


## Results

Workflow of 4 reactions, fake service sleeping 200 ms, single machine (sandbox, re-run before quoting).

| Runner | Workers x concurrency | Runs | Time | Runs/s | p95 latency | RSS per process |
|---|---|---|---|---|---|---|
| In-process | 1 x 50 | 300 | 5.5 s | 54.2 | 5.0 s | 142 MB |
| BullMQ | 1 x 50 | 300 | 5.8 s | 51.6 | 4.9 s | 152 MB |
| pg-boss | 1 x 50 | 300 | 7.4 s | 40.6 | 4.8 s | 144 MB |
| BullMQ | 1 x 10 | 100 | 8.6 s | 11.6 | 8.2 s | 150 MB |
| BullMQ | 3 x 10 | 100 | 3.5 s | 28.2 | 3.1 s | 140 MB |
| pg-boss | 1 x 10 | 100 | 10.3 s | 9.7 | 7.6 s | 112 MB |
| pg-boss | 3 x 10 | 100 | 3.8 s | 26.0 | 3.2 s | 132 MB |

| Claim | Result | Evidence |
|---|---|---|
| Data passes between nodes, condition picks a branch | Proven | `engine.test.ts` |
| Substitution never evaluates code | Proven | `${process.exit()}` and `{{ x.y }}` inside data stay literal |
| Transient failure is retried, finished steps are not replayed | Proven | 3 runners, each effect happens once |
| Same event twice creates one run | Proven | unique `(workflow_id, event_id)` on `runs` |
| Worker killed (`kill -9`) mid-run, another finishes it | Proven | BullMQ: 4.4 s, pg-boss: 14.0 s after the kill, 4 effects sent once each |
| Scales with worker processes | Proven locally | 1 to 3 workers: BullMQ x2.4, pg-boss x2.7 |


## Failure semantics

- **Missing value** (permanent): the run ends `failed`, later steps do not run, no retry, no rollback of finished steps.
- **Any other error** (transient): the runner retries, 3 attempts in total with exponential backoff. After the last one the run is `failed`.
- **Resume**: each finished step is saved in `step_runs`, so a retry or a crash recovery continues after the last saved step.
- **Condition**: evaluated from saved outputs, so a resumed run takes the same branch.
