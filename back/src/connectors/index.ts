import { ServiceDef } from "../sdk/types.js";
import { github } from "./github/index.js";
import { gmail, googleCalendar } from "./google/index.js";
import { outlook } from "./outlook/index.js";

export const connectors: ServiceDef[] = [
  github,
  gmail,
  googleCalendar,
  outlook
];
