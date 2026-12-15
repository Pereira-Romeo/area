export type ParamType = "string" | "number" | "integer" | "boolean" | "array";
export type Param = { key: string; label: string; type: ParamType; required: boolean };
export type Action = { id: string; label: string; params: Param[]; keys: string[] };
export type Reaction = { id: string; label: string; params: Param[]; keys: string[] };
export type ServiceAuth = { type: "none" } | { type: "oauth2"; provider: string; scopes: string[] };
export type Service = {
  id: string;
  name: string;
  description: string;
  auth: ServiceAuth;
  actions: Action[];
  reactions: Reaction[];
};
export type Catalog = { services: Service[] };

export type CheckOp = "eq" | "neq" | "contains";
export type Check = { ref: string; op: CheckOp; value: string };

export type ReactionNode = {
  id: string;
  type: "reaction";
  service: string;
  reaction: string;
  params: Record<string, unknown>;
};
export type ConditionNode = {
  id: string;
  type: "condition";
  check: Check;
  then: WorkflowNode[];
  else: WorkflowNode[];
};
export type WorkflowNode = ReactionNode | ConditionNode;

export type Trigger = { service: string; action: string; params: Record<string, unknown> };

export type WorkflowDraft = {
  name: string;
  trigger: Trigger;
  nodes: WorkflowNode[];
};

export type Workflow = WorkflowDraft & {
  id: number;
  userId: number;
  enabled: boolean;
};

// ---- runs ----

export type RunStatus = "queued" | "running" | "succeeded" | "failed";
export type Run = {
  id: string;
  workflowId: number;
  status: RunStatus;
  error: string | null;
  steps: Record<string, unknown> | null;
  startedAt: string | null;
  finishedAt: string | null;
};

// ---- user / connections ----

export type User = { email: string, };

export type Connection = {
  accountName: string;
  status: "active" | "needs_reconnect";
  scopes: string;
  connectedAt: string;
};
export type ProviderService = {
  id: string;
  name: string;
  description: string;
  scopes: string[];
  active: boolean;
};
export type Provider = {
  id: string;
  displayName: string;
  kind: string;
  enabled: boolean;
  scopes: string[];
  services: ProviderService[];
  connection: Connection | null;
};
