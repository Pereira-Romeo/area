import { getApiUrl } from "../platform";
import type { Catalog, Param, ParamType, Provider, Run, Service, User, Workflow, WorkflowDraft } from "../types";

export class ApiError extends Error {
  kind: "noServer" | "unreachable" | "http" | "unavailable";
  status: number;
  serverMessage: string;
  fieldErrors: Record<string, string[]>;
  details: string[];
  constructor(kind: ApiError["kind"], status = 0, body: any = null) {
    super(kind);
    this.kind = kind;
    this.status = status;
    const message = body?.message;
    this.serverMessage = typeof message === "string" ? message : Array.isArray(message) ? message.join(" ") : "";
    this.fieldErrors = body?.errors?.fieldErrors || {};
    this.details = [
      ...(Array.isArray(body?.errors) ? body.errors : []),
      ...(Array.isArray(body?.errors?.formErrors) ? body.errors.formErrors : []),
    ].filter((line: unknown) => typeof line === "string");
  }
}

async function request(method: string, path: string, body?: any) {
  const url = getApiUrl();
  if (url === "")
    throw new ApiError("noServer");

  const headers: any = {};
  const token = localStorage.getItem("token");
  if (token)
    headers["Authorization"] = "Bearer " + token;
  if (body)
    headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(url + path, {
      method: method,
      headers: headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("unreachable");
  }

  if (!response.ok) {
    let errorBody = null;
    try {
      errorBody = await response.json();
    } catch {
    }
    throw new ApiError("http", response.status, errorBody);
  }

  if (response.status === 204)
    return null;
  return await response.json();
}

export async function signup(name: string, email: string, password: string) {
  await request("POST", "/auth/sign_up", { name, email, password });
}

export async function login(email: string, password: string): Promise<User> {
  const data = await request("POST", "/auth/login", { email, password });
  const user = { email: email.trim() };
  localStorage.setItem("token", data.accessToken);
  localStorage.setItem("user", JSON.stringify(user));
  return user;
}

export async function getMe(): Promise<User | null> {
  if (!localStorage.getItem("token")) {
    return null;
  }
  try {
    return JSON.parse(localStorage.getItem("user") || "");
  } catch {
    return null;
  }
}

export function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

export async function getProviders(): Promise<Provider[]> {
  return await request("GET", "/oauth/providers");
}

/** services: the COMPLETE list of service ids wanted active on this provider (the ticked boxes). */
export async function startOAuth(provider: string, services: string[]): Promise<string> {
  const data = await request("POST", "/oauth/" + encodeURIComponent(provider) + "/start", { services });
  return data.authorizationUrl;
}

export async function disconnectProvider(provider: string) {
  await request("DELETE", "/oauth/" + encodeURIComponent(provider));
}

// ---- catalogue ----

type JsonSchema = {
  type?: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
};
type CatalogueItem = {
  id: string;
  name: string;
  params: JsonSchema;
  outputs: Record<string, unknown>;
};
type CatalogueService = Omit<Service, "actions" | "reactions"> & {
  actions: CatalogueItem[];
  reactions: CatalogueItem[];
};

function toParams(schema: JsonSchema): Param[] {
  const required = schema.required || [];
  return Object.entries(schema.properties || {}).map(([key, prop]) => ({
    key,
    label: prop.description || key,
    type: (prop.type || "string") as ParamType,
    required: required.includes(key),
  }));
}

function toItem(item: CatalogueItem) {
  return {
    id: item.id,
    label: item.name,
    params: toParams(item.params),
    keys: Object.keys(item.outputs || {}),
  };
}

export async function getCatalog(): Promise<Catalog> {
  const data: { services: CatalogueService[] } = await request("GET", "/catalogue");
  return {
    services: data.services.map((s) => ({
      ...s,
      actions: s.actions.map(toItem),
      reactions: s.reactions.map(toItem),
    })),
  };
}

// ---- workflows ----

export async function getWorkflows(): Promise<Workflow[]> {
  return await request("GET", "/workflows");
}

export async function getWorkflow(id: number): Promise<Workflow> {
  return await request("GET", "/workflows/" + id);
}

export async function createWorkflow(draft: WorkflowDraft): Promise<Workflow> {
  return await request("POST", "/workflows", draft);
}

export async function updateWorkflow(id: number, draft: WorkflowDraft): Promise<Workflow> {
  return await request("PUT", "/workflows/" + id, draft);
}

export async function setWorkflowEnabled(id: number, enabled: boolean): Promise<Workflow> {
  return await request("PATCH", "/workflows/" + id + "/enabled", { enabled });
}

export async function deleteWorkflow(id: number) {
  await request("DELETE", "/workflows/" + id);
}

// ---- runs ----

/** payload: flat record matching the trigger's outputs. Returns the new run id. */
export async function runWorkflow(id: number, payload: Record<string, string | number | boolean> = {}): Promise<string> {
  const data = await request("POST", "/workflows/" + id + "/run", payload);
  return data.runId;
}

export async function getRuns(workflowId: number): Promise<Run[]> {
  return await request("GET", "/workflows/" + workflowId + "/runs");
}

export async function getRun(runId: string): Promise<Run> {
  return await request("GET", "/runs/" + encodeURIComponent(runId));
}
