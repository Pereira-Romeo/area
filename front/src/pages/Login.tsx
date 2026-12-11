import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { login, loginWithOidc } from "../api";
import { useAuth } from "../auth";
import PublicHeader from "../components/PublicHeader";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";

export default function Login() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  usePageTitle(t("login.title"));

  if (user) {
    return <Navigate to="/app" />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setUser(await login(email, password));
      navigate("/app");
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  async function handleOidc() {
    setError("");
    try {
      setUser(await loginWithOidc());
      navigate("/app");
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  return (
    <>
      <PublicHeader />
      <main className="auth">
        <div className="auth-card">
          <h1>{t("login.title")}</h1>
          {location.state?.created && (
            <p role="status" className="notice">
              {t("login.created")}
            </p>
          )}
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="email">{t("fields.email")}</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="password">{t("fields.password")}</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button className="btn btn-primary btn-block">{t("login.submit")}</button>
          </form>
          <p className="divider">{t("login.or")}</p>
          <button className="btn btn-block" onClick={handleOidc}>
            {t("login.oidc")}
          </button>
          <p className="auth-links">
            {t("login.noAccount")} <Link to="/signup">{t("login.signup")}</Link>
          </p>
        </div>
      </main>
    </>
  );
}
