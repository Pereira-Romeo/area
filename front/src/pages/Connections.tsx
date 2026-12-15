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
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  usePageTitle(t("connections.title"));

  async function load() {
    try {
      const list = await getProviders();
      setProviders(list);
      const ticked: Record<string, string[]> = {};
      for (const provider of list)
        ticked[provider.id] = provider.services.filter((s) => s.active).map((s) => s.id);
      setSelected(ticked);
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
    else {
      const reason = params.get("reason");
      const detail = reason ? t("connections.reason." + reason, { defaultValue: reason }) : "";
      setError(t("connections.failMessage", { name }) + (detail ? " " + detail : ""));
    }
    setParams({}, { replace: true });
  }, [params, providers.length]);

  async function handleConnect(provider: Provider) {
    setMessage("");
    setError("");
    setBusy(provider.id);
    try {
      window.location.href = await startOAuth(provider.id, selected[provider.id] || []);
    } catch (err) {
      setError(errorText(err, t));
      setBusy("");
    }
  }

  function toggleService(provider: Provider, serviceId: string, checked: boolean) {
    const current = selected[provider.id] || [];
    const next = checked ? [...current, serviceId] : current.filter((id) => id !== serviceId);
    setSelected({ ...selected, [provider.id]: next });
  }

  function selectionChanged(provider: Provider) {
    const current = selected[provider.id] || [];
    return provider.services.some((s) => s.active !== current.includes(s.id));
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
          const needsReconnect = connection?.status === "needs_reconnect";
          return (
            <div key={provider.id} className="card card-stack">
              <div className="card-head">
                <h2>{provider.displayName}</h2>
                {connection && !needsReconnect && <span className="badge badge-solid">{t("connections.connected")}</span>}
                {needsReconnect && <span className="badge">{t("connections.needsReconnect")}</span>}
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
              {provider.services.length > 0 && (
                <fieldset className="services-pick">
                  <legend>{t("connections.services")}</legend>
                  {provider.services.map((service) => (
                    <label key={service.id} title={service.description}>
                      <input
                        type="checkbox"
                        disabled={!provider.enabled || busy === provider.id}
                        checked={(selected[provider.id] || []).includes(service.id)}
                        onChange={(e) => toggleService(provider, service.id, e.target.checked)}
                      />{" "}
                      {service.name}
                      {service.active && <span className="badge">{t("connections.active")}</span>}
                    </label>
                  ))}
                </fieldset>
              )}
              {connection ? (
                <div className="row actions">
                  {(needsReconnect || selectionChanged(provider)) && (
                    <button
                      className="btn btn-primary"
                      disabled={!provider.enabled || busy === provider.id}
                      aria-label={t("connections.updateAria", { name: provider.displayName })}
                      onClick={() => handleConnect(provider)}
                    >
                      {needsReconnect ? t("connections.reconnect") : t("connections.update")}
                    </button>
                  )}
                  <button
                    className="btn"
                    disabled={busy === provider.id}
                    aria-label={t("connections.disconnectAria", { name: provider.displayName })}
                    onClick={() => handleDisconnect(provider)}
                  >
                    {t("connections.disconnect")}
                  </button>
                </div>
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
