import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { login } from "../api";
import { useAuth } from "../auth";
import PasswordInput from "../components/PasswordInput";
import PublicHeader from "../components/PublicHeader";
import { toast } from "../components/toast";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import { emailError, requiredError } from "../validate";

export default function Login() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false });
  usePageTitle(t("login.title"));
  const emailMessage = emailError(email, t);
  const passwordMessage = requiredError(password, t("fields.password"), t);
  const showEmail = touched.email && emailMessage !== "";
  const showPassword = touched.password && passwordMessage !== "";

  if (user) {
    return <Navigate to="/app" />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setTouched({ email: true, password: true });
    if (emailMessage || passwordMessage) {
      document.getElementById(emailMessage ? "email" : "password")?.focus();
      return;
    }
    try {
      setUser(await login(email.trim(), password));
      toast.success(t("toast.login"));
      navigate("/app");
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  async function handleOidc() {
    setError("");
    try {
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
          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="email">{t("fields.email")}</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={showEmail}
                aria-describedby={showEmail ? "email-error" : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched({ ...touched, email: true })}
              />
              {showEmail && <p id="email-error" className="field-error">{emailMessage}</p>}
            </div>
            <div className="field">
              <label htmlFor="password">{t("fields.password")}</label>
              <PasswordInput
                id="password"
                autoComplete="current-password"
                required
                aria-invalid={showPassword}
                aria-describedby={showPassword ? "password-error" : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {showPassword && <p id="password-error" className="field-error">{passwordMessage}</p>}
            </div>
            <button className="btn btn-primary btn-block">{t("login.submit")}</button>
          </form>
          <p className="auth-links">
            {t("login.noAccount")} <Link to="/signup">{t("login.signup")}</Link>
          </p>
        </div>
      </main>
    </>
  );
}
