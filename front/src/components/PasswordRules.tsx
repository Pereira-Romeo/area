import { useTranslation } from "react-i18next";
import Icon from "./Icon";

const RULES = [
  { key: "special", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
  { key: "upper", test: (p: string) => /[A-Z]/.test(p) },
  { key: "lower", test: (p: string) => /[a-z]/.test(p) },
  { key: "digit", test: (p: string) => /[0-9]/.test(p) },
  { key: "length", test: (p: string) => p.length >= 8 && p.length <= 128 },
  { key: "ascii", test: (p: string) => /^[\x20-\x7E]+$/.test(p) },
];

export function passwordIsValid(password: string) {
  return RULES.every((rule) => rule.test(password));
}

type Props = { id: string; password: string };

export default function PasswordRules({ id, password }: Props) {
  const { t } = useTranslation();

  return (
    <ul id={id} className="password-rules">
      {RULES.map((rule) => {
        const ok = rule.test(password);
        return (
          <li key={rule.key} className={ok ? "ok" : undefined}>
            <span className="rule-icon" aria-hidden="true">
              <Icon name="rule-cross" className="cross" />
              <Icon name="rule-check" className="check" />
            </span>
            <span>
              {t("password.rule." + rule.key)}
              <span className="visually-hidden"> : {t(ok ? "password.met" : "password.unmet")}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
