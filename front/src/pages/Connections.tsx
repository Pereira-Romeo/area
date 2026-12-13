import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { disconnectProvider, getProviders, startOAuth } from "../api";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import type { Provider } from "../types";

export default function Connections() {
  const {t, i18n} = useTranslation();
  const [params, setParams] = useSearchParams();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  usePageTitle(t("connections.title"));

  async function load() {
    try {
      setProviders(await getProviders());
    } catch (err) {
      setError(errorText(err, t));
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const provider = params.get("provider");
    const status = params.get("status");
    if (!provider || !status)
      return;
    const name = providers.find((p) => p.id === provider)?.displayName || provider;
    if (status === "ok")
      setMessage(t("connections.okMessage", { name }));
    else
      setError(t("connections.failMessage", { name }));
    setParams({}, { replace: true });
  }, [params, providers.length]);

  async function handleConnect(provider: Provider) {
    setMessage("");
    setError("");
    setBusy(provider.id);
    try {
      window.location.href = await startOAuth(provider.id);
    } catch (err) {
      setError(errorText(err, t));
      setBusy("");
    }
  }

  async function handleDisconnect(provider: Provider) {
    setMessage("");
    setError("");
    setBusy(provider.id);
    try {
      await disconnectProvider(provider.id);
      setMessage(t("connections.disconnected", { name: provider.displayName }));
      await load();
    } catch (err) {
      setError(errorText(err, t));
    }
    setBusy("");
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("connections.title")}</h1>
          <p className="muted">{t("connections.intro")}</p>
        </div>
      </div>
      {loading && <p role="status">{t("common.loading")}</p>}
      {message && (<p role="status" className="notice">{message}</p>)}
      {error && (<p role="alert" className="alert">{error}</p>)}
      {!loading && providers.length === 0 && !error && <p className="muted">{t("connections.empty")}</p>}
      <div className="grid">
        {providers.map((provider) => {
          const connection = provider.connection;
          return (
            <div key={provider.id} className="card card-stack">
              <div className="card-head">
                <h2>{provider.displayName}</h2>
                {connection && <span className="badge badge-solid">{t("connections.connected")}</span>}
              </div>
              <p className="muted">
                {!provider.enabled && t("connections.disabled")}
                {provider.enabled && !connection && t("connections.notConnected")}
                {connection && t("connections.account", { name: connection.accountName })}
                {connection && (
                  <>
                    <br />
                    {t("connections.since", {
                      date: new Date(connection.connectedAt).toLocaleDateString(i18n.language),
                    })}
                  </>
                )}
              </p>
              {connection ? (
                <button
                  className="btn"
                  disabled={busy === provider.id}
                  aria-label={t("connections.disconnectAria", { name: provider.displayName })}
                  onClick={() => handleDisconnect(provider)}
                >
                  {t("connections.disconnect")}
                </button>
              ) : (
                <button
                  className="btn btn-primary"
                  disabled={!provider.enabled || busy === provider.id}
                  aria-label={t("connections.connectAria", { name: provider.displayName })}
                  onClick={() => handleConnect(provider)}
                >
                  {t("connections.connect")}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
