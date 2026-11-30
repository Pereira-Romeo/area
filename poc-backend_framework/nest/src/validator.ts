// Pure business logic: no framework import. Same rules as fastapi/validator.py
type Params = Record<string, any>;
export interface Node { id: string; type: string; service?: string; reaction?: string; params?: Params }
export interface Workflow {
  name: string;
  trigger: { service: string; action: string };
  chain: Node[];
  condition?: { check: { ref: string; op: string; value: any }; then: Node[]; else: Node[] } | null;
}

const TEMPLATE = /\{\{(.*?)\}\}/g;
const REF = /^\s*([A-Za-z_]\w*)\.([A-Za-z_]\w*)\s*$/;

export function validate(wf: Workflow, cat: any): string[] {
  const errors: string[] = [];
  //map of available actions and reactions
  const actions = new Map<string, any>(), reactions = new Map<string, any>();

  //get actions from catalogue.json
  for (const s of cat.services) {
    s.actions.forEach((a) => actions.set(`${s.id}.${a.id}`, a));
    s.reactions.forEach((r) => reactions.set(`${s.id}.${r.id}`, r));
  }

  const outputs = new Map<string, string[]>();
  const seen = new Set<string>(['trigger']);

  //validate trigger (action)
  const trig = actions.get(`${wf.trigger.service}.${wf.trigger.action}`);
  if (!trig)
    errors.push(`trigger: unknown action ${wf.trigger.service}.${wf.trigger.action}`);
  outputs.set('trigger', trig?.outputs ?? []);

  //reference checker : if reaction uses variables from action, then check that is is existing/available
  const checkRef = (owner: string, ref: string, visible: Set<string>) => {
    // check that ref is something like {{ <node>.<key> }}
    const m = REF.exec(ref);
    if (!m)
      return errors.push(`${owner}: malformed reference '${ref.trim()}'`);

    // full group ignored, gets <node> (node name) and then <key> (variable name)
    const [, node, key] = m;
    // check that node exists
    if (!visible.has(node))
      errors.push(`${owner}: '${node}' is not an earlier node in this path`);
    // check that node has that specific value
    else if (!outputs.get(node).includes(key))
      errors.push(`${owner}: '${node}' does not publish '${key}'`);
  };

  // check all params for refs and verify them
  const scan = (owner: string, v: any, visible: Set<string>) => {
    if (typeof v === 'string') {
      for (const m of v.matchAll(TEMPLATE))
        checkRef(owner, m[1], visible);
    } else if (v && typeof v === 'object')
      Object.values(v).forEach((x) => scan(owner, x, visible));
  };

  // go through each node and verify them
  const walk = (nodes: Node[], visible: Set<string>) => {
    for (const n of nodes) {
      if (n.type !== 'reaction') {
        errors.push(`${n.id}: only reaction nodes allowed (no nested conditions)`);
        continue;
      }

      if (seen.has(n.id))
        errors.push(`${n.id}: duplicate id`);
      seen.add(n.id);

      const r = reactions.get(`${n.service}.${n.reaction}`);
      if (!r) {
        errors.push(`${n.id}: unknown reaction ${n.service}.${n.reaction}`);
        continue;
      }

      scan(n.id, n.params ?? {}, visible);
      outputs.set(n.id, r.outputs);
      visible.add(n.id);
    }
  };

  // list of visible nodes
  const visible = new Set<string>(['trigger']);
  // check initial chain
  walk(wf.chain, visible);
  //one condition
  if (wf.condition) {
    checkRef('condition', wf.condition.check.ref, visible);
    walk(wf.condition.then, new Set(visible)); // each branch gets its own copy: no cross-branch refs
    walk(wf.condition.else, new Set(visible));
  }
  return errors;
}
