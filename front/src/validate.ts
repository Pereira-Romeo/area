import type { TFunction } from "i18next";

const EMAIL = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

export function emailError(value: string, t: TFunction) {
  const email = value.trim();
  if (email === "")
    return t("validation.required", { label: t("fields.email") });
  if (!email.includes("@"))
    return t("validation.emailAt");
  if (!EMAIL.test(email) || email.length > 255)
    return t("errors.field.email");
  return "";
}

export function nameError(value: string, t: TFunction) {
  const name = value.trim();
  if (name === "")
    return t("validation.required", {label: t("fields.name")});
  if (name.length < 3)
    return t("validation.minLength", {label: t("fields.name"), count: 3});
  if (name.length > 255)
    return t("errors.field.tooLong", {label: t("fields.name")});
  return "";
}

export function requiredError(value: string, label: string, t: TFunction) {
  return value === "" ? t("validation.required", { label }) : "";
}
