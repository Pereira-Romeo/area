import { ChildProcess, spawn } from 'child_process';
import { fileURLToPath } from 'node:url';

const WORKER = fileURLToPath(new URL('./worker.js', import.meta.url));

export function spawnWorker(runner: string, concurrency: number, env: Record<string, string> = {}): Promise<ChildProcess> {
  const p = spawn('node', [WORKER, runner, String(concurrency)],
    { env: { ...process.env, TS_NODE_TRANSPILE_ONLY: '1', ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((ok, ko) => { p.stdout.on('data', (d) => String(d).includes('worker ready') && ok(p)); p.on('exit', (c) => ko(new Error(`worker exited ${c}`))); });
}
