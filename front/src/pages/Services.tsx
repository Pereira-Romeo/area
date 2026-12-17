import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { disconnectProvider, getProviders, startOAuth } from "../api";
import { toast } from "../components/toast";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import type { Provider } from "../types";

export default function Services() {
  const {t, i18n} = useTranslation();
  const [params, setParams] = useSearchParams();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  usePageTitle(t("services.title"));

  async function load(warn = false) {
    try {
      const list = await getProviders();
      setProviders(list);
      if (warn) {
        for (const provider of list)
          if (provider.connection?.status === "needs_reconnect")
            toast.warning(t("toast.service.needsReconnect", { name: provider.displayName }));
      }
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
    load(true);
  }, []);

  useEffect(() => {
    const provider = params.get("provider");
    const status = params.get("status");
    if (loading || !provider || !status)
      return;
    const name = providers.find((p) => p.id === provider)?.displayName || provider;
    if (status === "ok")
      toast.success(t("connections.okMessage", { name }));
    else {
      const reason = params.get("reason");
      const detail = reason ? t("connections.reason." + reason, { defaultValue: reason }) : "";
      toast.error(t("connections.failMessage", { name }), { message: detail || undefined });
    }
    setParams({}, { replace: true });
  }, [params, loading]);

  async function handleConnect(provider: Provider) {
    setBusy(provider.id);
    try {
      window.location.href = await startOAuth(provider.id, selected[provider.id] || []);
    } catch (err) {
      toast.error(t("connections.failMessage", { name: provider.displayName }), { message: errorText(err, t) });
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
    setBusy(provider.id);
    try {
      await disconnectProvider(provider.id);
      toast.info(t("connections.disconnected", { name: provider.displayName }));
      await load();
    } catch (err) {
      toast.error(t("toast.service.disconnectFailed", { name: provider.displayName }), { message: errorText(err, t) });
    }
    setBusy("");
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("services.title")}</h1>
          <p className="muted">{t("connections.intro")}</p>
        </div>
      </div>
      {loading && <p role="status">{t("common.loading")}</p>}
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
