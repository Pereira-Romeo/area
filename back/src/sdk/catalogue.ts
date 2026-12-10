import { OutputField } from "./types.js";
import { Registry } from "./registry.js";
import { z } from "zod";

const CATALOGUE_VERSION = 1;

export interface Catalogue {
  version: number;
  services: CatalogueService[];
}

export interface CatalogueService {
  id: string;
  name: string;
  description: string;
  auth:
    { type: "none" } | { type: "oauth2"; provider: string; scopes: string[] };
  actions: CatalogueAction[];
  reactions: CatalogueReaction[];
}
export interface CatalogueAction {
  id: string;
  name: string;
  description: string;
  kind: "poll" | "webhook" | "cron" | "manual";
  intervalSec?: number;
  params: object;
  outputs: Record<string, OutputField>;
}
export type CatalogueReaction = Omit<CatalogueAction, "kind" | "intervalSec">;

export function buildCatalogue(registry: Registry): Catalogue {
  const services: CatalogueService[] = registry
    .list()
    .map((service): CatalogueService => ({
      id: service.id,
      name: service.name,
      description: service.description,
      auth: service.auth,
      actions: service.actions.map((action): CatalogueAction => ({
        id: action.id,
        name: action.name,
        description: action.description,
        kind: action.kind,
        ...(action.kind === "poll" ? { intervalSec: action.intervalSec } : {}),
        params: z.toJSONSchema(action.params),
        outputs: action.outputs
      })),
      reactions: service.reactions.map((reaction): CatalogueReaction => ({
        id: reaction.id,
        name: reaction.name,
        description: reaction.description,
        params: z.toJSONSchema(reaction.params),
        outputs: reaction.outputs
      }))
    }));
  return { version: CATALOGUE_VERSION, services };
}
