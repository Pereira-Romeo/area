import type { TFunction } from "i18next";
import { ApiError } from "../api";

/** Translated message for a failed call. */
export function errorText(error: unknown, t: TFunction): string {
  if (error instanceof ApiError) {
    if (error.kind === "noServer") return t("errors.noServer");
    if (error.kind === "unreachable") return t("errors.unreachable");
    if (error.kind === "unavailable") return t("errors.oidc");
    return error.message || t("errors.http", { status: error.status });
  }
  return t("errors.unknown");
}
