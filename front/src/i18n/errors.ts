import type { TFunction } from "i18next";
import { ApiError } from "../api";

const SERVER_MESSAGES: Record<string, string> = {
  "Email already in use": "errors.server.emailUsed",
  "Invalid credentials": "errors.server.invalidCredentials",
  "Account disabled": "errors.server.accountDisabled",
  "Email not verified": "errors.server.emailNotVerified",
  "Missing bearer token": "errors.server.sessionExpired",
  "Invalid or expired token": "errors.server.sessionExpired",
};

const FIELD_MESSAGES: Record<string, string> = {
  "Only printable ASCII characters are allowed": "password.rule.ascii",
  "Needs atleast one lowercase letter": "password.rule.lower",
  "Needs atleast one uppercase letter": "password.rule.upper",
  "Needs atleast one number": "password.rule.digit",
  "Needs atleast one special character": "password.rule.special",
};

const STATUS_TEXTS = [400, 401, 403, 404, 409, 422, 429];

function fieldTexts(field: string, messages: string[], t: TFunction) {
  const label = t("fields." + field, { defaultValue: field });
  const lines: string[] = [];
  const rules = messages.filter((m) => FIELD_MESSAGES[m]).map((m) => t(FIELD_MESSAGES[m]));
  if (rules.length > 0)
    lines.push(t("errors.field.missingRules", { label, rules: rules.join(", ") }));
  for (const message of messages) {
    if (FIELD_MESSAGES[message])
      continue;
    if (/^Invalid email/i.test(message))
      lines.push(t("errors.field.email"));
    else if (/too small|at least|>=/i.test(message))
      lines.push(t("errors.field.tooShort", { label }));
    else if (/too big|at most|<=/i.test(message))
      lines.push(t("errors.field.tooLong", { label }));
    else
      lines.push(label + " : " + message);
  }
  return lines;
}

export function errorText(error: unknown, t: TFunction): string {
  if (!(error instanceof ApiError))
    return t("errors.unknown");
  if (error.kind === "noServer") return t("errors.noServer");
  if (error.kind === "unreachable") return t("errors.unreachable");
  if (error.kind === "unavailable") return t("errors.oidc");

  const known = SERVER_MESSAGES[error.serverMessage];
  if (known)
    return t(known);

  const lines: string[] = [];
  for (const [field, messages] of Object.entries(error.fieldErrors))
    lines.push(...fieldTexts(field, messages, t));
  lines.push(...error.details);
  if (lines.length > 0)
    return lines.join(" · ");

  if (error.status >= 500)
    return t("errors.status.server");
  if (STATUS_TEXTS.includes(error.status))
    return t("errors.status." + error.status);
  if (error.serverMessage)
    return error.serverMessage;
  return t("errors.http", { status: error.status });
}
