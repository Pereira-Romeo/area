import type { z } from "zod";

export type Outputs = Record<string, string | number | boolean>;
export interface OutputField {
  type: "string" | "number" | "boolean";
  description: string;
}
export interface WorkflowEvent {
  id: string;
  payload: Outputs;
}

export interface ConnectorContext {
  userId: number;
  http: { fetch(url: string, init?: RequestInit): Promise<Response> };
  signal: AbortSignal;
}

export interface ReactionDef {
  id: string;
  name: string;
  description: string;
  params: z.ZodType<any>;
  outputs: Record<string, OutputField>;
  execute(
    ctx: ConnectorContext,
    params: any,
    idempotencyKey: string
  ): Promise<Outputs>;
}

type ActionBase = {
  id: string;
  name: string;
  description: string;
  params: z.ZodType<any>;
  outputs: Record<string, OutputField>;
};
export type ActionDef = ActionBase &
  (
    | {
        kind: "poll";
        intervalSec: number;
        poll(
          ctx: ConnectorContext,
          params: any,
          cursor: unknown
        ): Promise<{ events: WorkflowEvent[]; cursor: unknown }>;
      }
    | {
        kind: "webhook";
        subscribe(
          ctx: ConnectorContext,
          params: any,
          callbackUrl: string
        ): Promise<{ externalId: string }>;
        unsubscribe(ctx: ConnectorContext, externalId: string): Promise<void>;
        verify(req: unknown): boolean;
        parse(req: unknown): WorkflowEvent[];
      }
    | { kind: "cron" }
    | { kind: "manual" }
  );

export interface ServiceDef {
  id: string;
  name: string;
  description: string;
  auth:
    { type: "oauth2"; provider: string; scopes: string[] } | { type: "none" };
  actions: ActionDef[];
  reactions: ReactionDef[];
}
export const defineService = (s: ServiceDef) => s;
