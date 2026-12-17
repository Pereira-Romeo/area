import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { login, signup } from "../api";
import PasswordInput from "../components/PasswordInput";
import PasswordRules, { passwordIsValid } from "../components/PasswordRules";
import PublicHeader from "../components/PublicHeader";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import { useAuth } from "../auth";

export default function Signup() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { user, setUser } = useAuth();
  usePageTitle(t("signup.title"));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!passwordIsValid(password)) {
      setError(t("password.invalid"));
      return;
    }
    try {
      await signup(name, email, password);
      setUser(await login(email, password));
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
          <h1>{t("signup.title")}</h1>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="name">{t("fields.name")}</label>
              <input
                id="name"
                autoComplete="name"
                minLength={3}
                maxLength={255}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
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
            <div className="field password-field">
              <label htmlFor="password">{t("fields.newPassword")}</label>
              <PasswordInput
                id="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                aria-describedby="password-rules"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <PasswordRules id="password-rules" password={password} />
            </div>
            <button className="btn btn-primary btn-block">{t("signup.submit")}</button>
          </form>
          <p className="auth-links">
            {t("signup.haveAccount")} <Link to="/login">{t("signup.login")}</Link>
          </p>
        </div>
      </main>
    </>
  );
}
