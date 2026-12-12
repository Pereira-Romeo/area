import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { confirm } from "../api";
import PublicHeader from "../components/PublicHeader";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";

export default function Confirm() {
  const { t } = useTranslation();
  const location = useLocation();
  const [username, setUsername] = useState(location.state?.username || "");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  usePageTitle(done ? t("confirm.doneTitle") : t("confirm.title"));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await confirm(username, code);
      setDone(true);
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  return (
    <>
      <PublicHeader />
      <main className="auth">
        <div className="auth-card">
          {done ? (
            <>
              <h1>{t("confirm.doneTitle")}</h1>
              <p className="muted">{t("confirm.doneDescription")}</p>
              <Link className="btn btn-primary btn-block" to="/login">
                {t("nav.login")}
              </Link>
            </>
          ) : (
            <>
              <h1>{t("confirm.title")}</h1>
              <p className="muted">{t("confirm.description")}</p>
              {error && (
                <p role="alert" className="alert">
                  {error}
                </p>
              )}
              <form onSubmit={handleSubmit}>
                <div className="field">
                  <label htmlFor="username">{t("fields.username")}</label>
                  <input
                    id="username"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="code">{t("fields.code")}</label>
                  <input
                    id="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>
                <button className="btn btn-primary btn-block">{t("confirm.submit")}</button>
              </form>
            </>
          )}
        </div>
      </main>
    </>
  );
}
