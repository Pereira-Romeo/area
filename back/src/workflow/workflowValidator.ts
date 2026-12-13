import { Catalogue, CatalogueAction, CatalogueReaction } from "../sdk/catalogueSchema.js";
import { Node, WorkflowInput } from "./workflowSchema.js";
// Pure business logic: no framework import.

const TEMPLATE = /\{\{(.*?)\}\}/g;
const REF = /^\s*([A-Za-z_]\w*)\.([A-Za-z_]\w*)\s*$/;

export function validate(wf: WorkflowInput, cat: Catalogue): string[] {
  const errors: string[] = [];
  //map of available actions and reactions
  const actions = new Map<string, CatalogueAction>(), reactions = new Map<string, CatalogueReaction>();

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
  outputs.set('trigger', Object.keys(trig?.outputs ?? {}));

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
    else if (!outputs.get(node)?.includes(key))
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
      if (seen.has(n.id)) errors.push(`${n.id}: duplicate id`);
      seen.add(n.id);

      if (n.type === 'condition') {
        checkRef(n.id, n.check.ref, visible);
        scan(n.id, n.check.value, visible);   // check.value can contain {{...}} too
        walk(n.then, new Set(visible));       // own copy per branch
        walk(n.else, new Set(visible));
        continue;                             // branch ids never leak into `visible`
      }

      const r = reactions.get(`${n.service}.${n.reaction}`);
      if (!r) errors.push(`${n.id}: unknown reaction ${n.service}.${n.reaction}`);
      scan(n.id, n.params ?? {}, visible);    // before visible.add, so no self-reference
      outputs.set(n.id, Object.keys(r?.outputs ?? {}));
      visible.add(n.id);
    }
  };

  // list of visible nodes
  const visible = new Set<string>(['trigger']);
  walk(wf.nodes, visible);
  return errors;
}
