import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import {logout} from "../api";
import { useAuth } from "../auth";
import ConfirmDialog from "../components/ConfirmDialog";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";

export default function Account() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState(user ? user.email : "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  usePageTitle(t("account.title"));

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      console.log("Update User", username);
      setMessage(t("account.updated"));
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  async function handleLogout() {
    await logout();
    setUser(null);
    navigate("/");
  }

  async function handleDelete() {
    setConfirming(false);
    setError("");
    try {
      console.log("Account deleted"),
      setUser(null);
      navigate("/");
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  return (
    <div className="narrow">
      <h1>{t("account.title")}</h1>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <div className="panel">
        <h2>{t("account.profile")}</h2>
        <dl>
          <dt>{t("fields.username")}</dt>
          <dd>{user ? user.email : ""}</dd>
          <dt>{t("fields.email")}</dt>
          <dd>{user ? user.email : ""}</dd>
        </dl>
        <form onSubmit={handleSave}>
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
          <button className="btn btn-primary">{t("common.save")}</button>
        </form>
        <div className="row actions footer">
          <button className="btn" onClick={handleLogout}>
            {t("account.logout")}
          </button>
          <button className="btn btn-danger" onClick={() => setConfirming(true)}>
            {t("account.delete")}
          </button>
          <Link className="btn btn-primary" to="/connections" style={{ marginLeft: "auto" }}>
            {t("connections.manage")}
          </Link>
        </div>
      </div>
      {confirming && (
        <ConfirmDialog
          title={t("account.deleteTitle")}
          description={t("account.deleteText")}
          confirmLabel={t("account.deleteConfirm")}
          onCancel={() => setConfirming(false)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
