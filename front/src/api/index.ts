import { getApiUrl } from "../platform";
import type { Catalog, Provider, Run, User, Workflow, WorkflowDraft } from "../types";

export class ApiError extends Error {
  kind: "noServer" | "unreachable" | "http" | "unavailable";
  status: number;
  constructor(kind: ApiError["kind"], status = 0) {
    super(kind);
    this.kind = kind;
    this.status = status;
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

  if (!response.ok)
    throw new ApiError("http", response.status);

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

export async function startOAuth(provider: string): Promise<string> {
  const data = await request("POST", "/oauth/" + encodeURIComponent(provider) + "/start");
  return data.authorizationUrl;
}

export async function disconnectProvider(provider: string) {
  await request("DELETE", "/oauth/" + encodeURIComponent(provider));
}
