import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import PublicHeader from "../components/PublicHeader";
import { usePageTitle } from "../i18n/usePageTitle";
import { getServerUrl, setServerUrl } from "../platform";

export default function Server() {
  const { t } = useTranslation();
  const [url, setUrl] = useState(getServerUrl());
  const [saved, setSaved] = useState(false);
  usePageTitle(t("server.title"));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerUrl(url);
    setUrl(getServerUrl());
    setSaved(true);
  }

  return (
    <>
      <PublicHeader />
      <main className="auth">
        <div className="auth-card">
          <h1>{t("server.title")}</h1>
          <p className="muted">{t("server.description")}</p>
          {saved && (
            <p role="status" className="notice">
              {t("server.saved")}
            </p>
          )}
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="url">{t("server.address")}</label>
              <input
                id="url"
                type="url"
                placeholder="http://192.168.1.10:8080"
                required
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setSaved(false);
                }}
              />
            </div>
            <button className="btn btn-primary btn-block">{t("server.save")}</button>
          </form>
          <p className="auth-links">
            <Link to="/login">{t("nav.login")}</Link>
          </p>
        </div>
      </main>
    </>
  );
}
