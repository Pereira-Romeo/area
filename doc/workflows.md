# Workflow engine

A small automation engine in the style of n8n or IFTTT. A user builds a **workflow**: one **trigger** (an action of a service) followed by a tree of **nodes** (reactions of services, and conditions). When the trigger produces an event, the engine runs the nodes in order, passing the outputs of earlier nodes into the parameters of later ones.

The engine runs **inside the NestJS process**. There is no external queue or worker: runs are in-memory promises, and the database is the record of what happened.

## Contents

1. [Concepts](#concepts)
2. [Code map](#code-map)
3. [Workflow definition](#workflow-definition)
4. [Execution lifecycle](#execution-lifecycle)
5. [Errors and retries](#errors-and-retries)
6. [Authentication and connector context](#authentication-and-connector-context)
7. [Persistence](#persistence)
8. [HTTP API](#http-api)
9. [Writing a service](#writing-a-service)
10. [Testing](#testing)

## Concepts

| Term | Meaning |
|---|---|
| **Service** | A integration (GitHub, Discord, ...) declared with `defineService`: an auth mode, a list of actions and a list of reactions. |
| **Action** | A trigger source of a service. Kinds: `poll`, `webhook`, `cron`, `manual`. Declares `params` (Zod) and `outputs`. |
| **Reaction** | Something a service can do (create an issue, send a message). Declares `params` (Zod), `outputs` and `execute()`. |
| **Event** | What an action emits: `{ id, payload }`. The `id` must be stable, because it is used for deduplication. |
| **Workflow** | A stored definition: `name`, `trigger`, `nodes`. Owned by one user. |
| **Node** | A step in the workflow: either a *reaction node* or a *condition node*. |
| **Scope** | The memory of one run: a flat map `nodeId -> outputs`, starting with `trigger`. |
| **Run** | One execution of a workflow for one event. Stored in `workflow_runs`. |
| **Registry** | Validated, in-memory collection of all services. |
| **Catalogue** | JSON description of the registry (params as JSON Schema), built by `buildCatalogue(registry)`. Used by the UI and by the save-time validator. |

## Code map

**SDK** (the contract between the engine and integrations)

| File | Role |
|---|---|
| `types.ts` | `ServiceDef`, `ActionDef`, `ReactionDef`, `ConnectorContext`, `WorkflowEvent`, `defineService`. |
| `errors.ts` | `Permanent`, `Transient`, `RateLimited`, `ReauthRequired` (all extend `ConnectorError`). |
| `registrySchema.ts` | Zod schema that validates a `ServiceDef` (id format, duplicate ids, shape of each action kind). |
| `registry.ts` | `Registry`: validates every service at construction and throws `RegistryError` listing all problems. |
| `catalogue.ts` | `buildCatalogue(registry)`. |

**Engine** (the workflow module)

| File | Role |
|---|---|
| `workflowSchema.ts` | Zod schema and types for the workflow input (`WorkflowInput`) and the runtime `WorkflowDef`. |
| `workflowValidator.ts` | `validate(wf, catalogue)`: save-time checks against the catalogue (pure function). |
| `template.ts` | `resolve`, `lookup`, `evaluate`, `Scope`: template substitution and condition checks. |
| `workflowExecutor.ts` | `WorkflowExecutor.run(...)`: executes one workflow for one event. |
| `oauth-context.factory.ts` | Builds the `ConnectorContext` (authenticated `fetch`) for a service. |
| `schema.ts` | Drizzle tables `workflows` and `workflow_runs`. |
| `workflows.service.ts` / `workflows.controller.ts` | CRUD, validation on save, enable/disable. |
| `workflowRunner.service.ts` / `workflowRunner.controller.ts` | Starts runs, records results, lists runs. |

## Workflow definition

What a client sends when saving (user id and workflow id are never part of the body: the user comes from authentication and the id from the database):

```json
{
  "name": "Issue for every new email",
  "trigger": { "service": "gmail", "action": "new_email", "params": {} },
  "nodes": [
    {
      "id": "s1",
      "type": "reaction",
      "service": "github",
      "reaction": "create_issue",
      "params": { "repo": "me/inbox", "title": "{{trigger.subject}}" }
    },
    {
      "id": "c1",
      "type": "condition",
      "check": { "ref": "trigger.subject", "op": "contains", "value": "urgent" },
      "then": [
        { "id": "s2", "type": "reaction", "service": "discord", "reaction": "send_message",
          "params": { "text": "Urgent issue: {{s1.url}}" } }
      ],
      "else": []
    }
  ]
}
```

### References

A parameter value can contain `{{nodeId.outputKey}}`.

- `nodeId` is `trigger` (the event payload) or the `id` of an earlier node.
- If the **whole** value is a single reference, the real type is kept (a number stays a number). Otherwise references are interpolated into the string.
- Node ids and output keys must match `[A-Za-z_]\w*`, otherwise they can be saved but never referenced. `trigger` is reserved.
- References are resolved at run time against the scope, and checked at save time (see below).

### Conditions

`check = { ref, op, value }` where `ref` is a plain path (`trigger.subject`, no braces) and `op` is `eq`, `neq` or `contains`. Values are compared **as strings**, so `42` equals `"42"`. `value` may itself contain `{{...}}`.

A condition runs `then` or `else`, then execution continues with the node after the condition.

**Visibility rule:** a node can only reference `trigger`, nodes earlier in its own path, and nodes before the condition. Nodes inside a branch are never visible outside it, and the two branches cannot see each other, because only one of them runs.

### Save-time validation

Saving goes through two layers, in this order:

1. **Shape** (Zod): returns `400` with `{ errors: string[] }`.
2. **Meaning** (`validate`): returns `422` with `{ errors: string[] }`. Checks that the trigger action and every reaction exist, node ids are unique across the whole tree, every reference points to an earlier node and to an output that node declares, and the condition's `ref` is valid.

Parameter *types* are not checked statically, because templates make that unreliable. They are checked at run time by the reaction's Zod schema.

## Execution lifecycle

```
trigger fires / manual run
        |
        v
startRun        insert workflow_runs row (status running), unique (workflow_id, event_id)
        |       -> returns runId immediately; execution continues in the background
        v
executor.run    scope = { trigger: event.payload }
        |
        v   for each node, in order:
   condition -> evaluate(check, scope) -> run `then` or `else` recursively
   reaction  -> resolve(params, scope)             substitute {{...}}
             -> reaction.params.safeParse(...)     validate resolved values (Permanent on failure)
             -> ctxFor(service)                    connector context, one per service per run
             -> reaction.execute(ctx, params, `${runId}:${nodeId}`)   with retries
             -> scope[nodeId] = outputs
        |
        v
finish          status succeeded + steps, or failed + error
```

Key points:

- **Fire and forget.** `startRun` does not await `execute`. The HTTP request returns `202` with the run id while the promise chain keeps running on the event loop. `execute()` catches everything, because an unhandled rejection would crash the process.
- **Sequential per run, concurrent across runs.** Steps inside a run never overlap. Many runs can be in flight at once.
- **Idempotency key** is `runId:nodeId` and stays the same across retries of that node. Connectors should pass it to APIs that support idempotency.
- **Shutdown.** Each in-flight run has an `AbortController`. On application shutdown they are all aborted, and the runs are recorded as failed.

## Errors and retries

All connector errors extend `ConnectorError` and carry `retryable`.

| Error | Meaning | Engine behaviour |
|---|---|---|
| `Transient` | Temporary failure (network, 5xx) | Retried in place |
| `RateLimited` | Provider asked us to slow down | Retried, waiting `retryAfterSec` if given |
| `Permanent` | Needs user intervention (bad params, 4xx, unknown reaction, unresolved reference) | Run fails immediately |
| `ReauthRequired` | Token revoked or connection missing | Run fails immediately |

Retry policy (per node): up to **4 attempts**. Without a `retryAfterSec`, the delay before attempt *n+1* is `min(30 s, 500 ms * 2^n)`, so 1 s, 2 s, 4 s. Any error that is not a retryable `ConnectorError` fails the run.

Connectors should map HTTP failures with the shared `assertOk(res)` helper: 429 becomes `RateLimited` (reading `Retry-After`), 5xx becomes `Transient`, other non-2xx becomes `Permanent`.

Caution for non-idempotent APIs: if a request times out after the server already acted, a retry can duplicate the effect. Throw `Transient` only when the request clearly did not land.

## Authentication and connector context

A service declares `auth: { type: 'none' }` or `{ type: 'oauth2', provider, scopes }`. The OAuth module owns the `connections` table (encrypted tokens, status `active | needs_reconnect`).

The executor builds a `ConnectorContext` per service through `makeContextFactory(oauth)`:

- `none`: a plain `fetch` bound to the run's abort signal.
- `oauth2`: a `fetch` that, **on every request**, asks `oauth.getAccessToken(userId, provider, scopes)` (which refreshes when expired) and adds `Authorization: Bearer <token>`. Fetching per request means a long run never uses a stale token.

Error mapping inside the context:

| Situation | Becomes |
|---|---|
| Connection missing, or marked `needs_reconnect` | `ReauthRequired` |
| Connection has no token (identity-only) | `Permanent` |
| Any other failure fetching the token | `Transient` |
| Network failure on the request itself | `Transient` (aborts pass through unchanged) |
| Provider answers `401` | connection marked `needs_reconnect`, then `ReauthRequired` |

Other statuses (403, 404, 429, 5xx) are returned untouched for the connector's `assertOk` to map.

## Persistence

**`workflows`**: `id`, `userId`, `name`, `enabled`, `trigger` (jsonb), `nodes` (jsonb), timestamps. The definition is stored as a whole because it is always loaded and saved as a whole.

**`workflow_runs`**: `id` (uuid), `workflowId` (cascade delete), `eventId`, `status` (`queued | running | succeeded | failed`), `error`, `steps`, `startedAt`, `finishedAt`. Unique on `(workflowId, eventId)`: delivering the same event twice does not start a second run.

- `steps` is an **ordered array** `[{ id, outputs }, ...]` (trigger first, then nodes in execution order). It is an array because `jsonb` does not preserve object key order.
- `error` is stored as `ClassName: message`, so a `Permanent` can be told apart from a `Transient` in the history.
- Nodes in a branch that was not taken do not appear in `steps`.

## HTTP API

All routes require authentication; every query is scoped to the current user, and another user's resources answer `404`.

| Method and path | Purpose |
|---|---|
| `POST /workflows` | Create (always starts disabled). `400` shape errors, `422` validation errors. |
| `GET /workflows` | List the user's workflows. |
| `GET /workflows/:id` | Get one. |
| `PUT /workflows/:id` | Replace name, trigger and nodes (validated again). |
| `DELETE /workflows/:id` | Delete (and its runs). |
| `PATCH /workflows/:id/enabled` | Body `{ "enabled": boolean }`. Enabling re-validates against the current catalogue. |
| `POST /workflows/:id/run` | Manual run. Body: flat JSON object used as the trigger payload (`string`, `number` or `boolean` values). Returns `202 { runId }`. Works on any workflow regardless of its trigger kind, so it doubles as a test run. |
| `GET /runs/:runId` | One run, including `steps`. |
| `GET /workflows/:id/runs` | Last 50 runs of one workflow. |
| `GET /runs?limit=&offset=` | All runs of the user, newest first, without `steps` (default 50, max 100). |

## Writing a service

```ts
import { z } from 'zod';
import { defineService } from '../sdk/types.js';
import { assertOk } from '../sdk/http.js';

export default defineService({
  id: 'github',
  name: 'GitHub',
  description: 'Repositories and issues',
  auth: { type: 'oauth2', provider: 'github', scopes: ['repo'] },
  actions: [],
  reactions: [
    {
      id: 'create_issue',
      name: 'Create issue',
      description: 'Opens an issue in a repository',
      params: z.object({ repo: z.string(), title: z.string(), body: z.string().optional() }),
      outputs: {
        url: { type: 'string', description: 'Issue URL' },
        number: { type: 'number', description: 'Issue number' },
      },
      async execute(ctx, p, idempotencyKey) {
        const res = await assertOk(
          await ctx.http.fetch(`https://api.github.com/repos/${p.repo}/issues`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ title: p.title, body: p.body }),
          }),
        );
        const j = await res.json();
        return { url: j.html_url, number: j.number };
      },
    },
  ],
});
```

Rules:

- Ids (service, action, reaction) match `^[a-z][a-z0-9_]*$` and are unique within their parent. The `Registry` rejects the whole set at startup otherwise.
- `execute` must return exactly the keys declared in `outputs`, as **flat primitives** (`string | number | boolean`). Other services can only reference what is declared.
- Never read tokens yourself. Use `ctx.http.fetch`, which is already authenticated.
- Throw the error classes above, never raw errors, so the engine knows whether to retry.
- Register the service by adding it to the array passed to `new Registry([...])`.

## Testing

Unit tests need no database. They use a fake in-memory service (`test-fakes.ts`) with a flaky reaction whose failures can be scripted.

| Spec | Covers |
|---|---|
| `template.spec.ts` | Reference resolution, type preservation, condition operators. |
| `validator.spec.ts` | Every save-time rule, including cross-branch references. |
| `executor.spec.ts` | Ordering, branching, idempotency keys, retries and backoff (fake timers), aborts. |
| `oauth-context.factory.spec.ts` | Token injection, error mapping, 401 handling. |
