import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { login, signup } from "../api";
import PasswordInput from "../components/PasswordInput";
import PasswordRules, { passwordIsValid } from "../components/PasswordRules";
import PublicHeader from "../components/PublicHeader";
import { toast } from "../components/toast";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import { useAuth } from "../auth";
import { emailError, nameError } from "../validate";

export default function Signup() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const [touched, setTouched] = useState({ name: false, email: false });
  const { user, setUser } = useAuth();
  const nameMessage = nameError(name, t);
  const emailMessage = emailError(email, t);
  const showName = touched.name && nameMessage !== "";
  const showEmail = touched.email && emailMessage !== "";
  usePageTitle(t("signup.title"));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setTouched({ name: true, email: true });
    if (nameMessage || emailMessage) {
      document.getElementById(nameMessage ? "name" : "email")?.focus();
      return;
    }
    if (!passwordIsValid(password)) {
      setError(t("password.invalid"));
      return;
    }
    try {
      await signup(name.trim(), email.trim(), password);
      setUser(await login(email.trim(), password));
      toast.success(t("toast.signup.title"), { message: t("toast.signup.message", { name }) });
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
          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="name">{t("fields.name")}</label>
              <input
                id="name"
                autoComplete="name"
                maxLength={255}
                required
                aria-invalid={showName}
                aria-describedby={showName ? "name-error" : undefined}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => setTouched({ ...touched, name: true })}
              />
              {showName && <p id="name-error" className="field-error">{nameMessage}</p>}
            </div>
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
