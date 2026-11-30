import { Effects, TransientError } from './engine.js';
import { EffectLog } from './store.js';
import catalogue from '../../../shared/catalogue.json' with { type: 'json' };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fake third-party service: sleeps (the HTTP call), then records the effect. */
export class FakeServices implements Effects {
  calls: { key: string; params: Record<string, any> }[] = [];
  private failed = new Set<string>();
  constructor(private log: EffectLog, public latencyMs = 200, public failOnceNodes = new Set<string>()) {}

  async perform(service: string, reaction: string, params: Record<string, any>, key: string) {
    const outputs: string[] = catalogue.services.find((s) => s.id === service).reactions.find((r) => r.id === reaction).outputs;
    await sleep(this.latencyMs);
    const node = key.split(':')[1];
    if (this.failOnceNodes.has(node) && !this.failed.has(key)) { this.failed.add(key); throw new TransientError(`${service}.${reaction} 503`); }
    this.calls.push({ key, params });
    await this.log.recordEffect(key);
    return Object.fromEntries(outputs.map((k) => [k, `${k}_${key.slice(-14)}`]));
  }
}
