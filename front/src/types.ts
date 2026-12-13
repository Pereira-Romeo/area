export type Param = { key: string; label: string };
export type Action = { id: string; label: string; keys: string[] };
export type Reaction = { id: string; label: string; params: Param[]; keys: string[] };
export type Service = {
  id: string;
  name: string;
  description: string;
  actions: Action[];
  reactions: Reaction[];
};
export type Catalog = { services: Service[] };

export type ReactionNode = {
  service: string;
  reaction: string;
  params: Record<string, string>;
};

export type Condition = {
  ref: string;
  op: string;
  value: string;
  then: ReactionNode[];
  else: ReactionNode[];
};

export type Workflow = {
  id: string;
  name: string;
  enabled: boolean;
  action: { service: string; action: string };
  nodes: ReactionNode[];
  condition: Condition | null;
};

export type WorkflowDraft = {
  name: string;
  action: { service: string; action: string };
  nodes: ReactionNode[];
  condition: Condition | null;
};

export type RunStep = { node: string; status: string; message: string };
export type Run = {
  id: string;
  workflowName: string;
  at: string;
  status: string;
  steps: RunStep[];
};

export type User = { email: string, };

export type Connection = {
  accountName: string;
  status: string;
  scopes: string;
  connectedAt: string;
};
export type Provider = {
  id: string;
  displayName: string;
  kind: string;
  enabled: boolean;
  scopes: string[];
  connection: Connection | null;
};
