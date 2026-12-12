import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import type { Service } from "../types";

export default function Services() {
  const { t } = useTranslation();
  const [services, setServices] = useState<Service[]>([]);
  const [subscribed, setSubscribed] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  usePageTitle(t("services.title"));

  async function load() {
    try {
      console.log("Reaching for catalog and subscriptions");
      const catalog = null;
      console.log("setServices to:", catalog.services);
      setServices([]);
      setSubscribed([]);
    } catch (err) {
      setError(errorText(err, t));
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleToggle(service: Service) {
    setError("");
    try {
      if (subscribed.includes(service.id)) {
        console.log("unsubsribe to ", service.id);
      } else {
        console.log("Now subsribe to ", service.id);
      }
      load();
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("services.title")}</h1>
        </div>
      </div>
      {loading && <p role="status">{t("common.loading")}</p>}
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <div className="grid">
        {services.map((service) => {
          const isSubscribed = subscribed.includes(service.id);
          const label = t(isSubscribed ? "services.unsubscribe" : "services.subscribe", { name: service.name });
          return (
            <div key={service.id} className="card card-stack">
              <div className="card-head">
                <h2>{service.name}</h2>
                {isSubscribed && <span className="badge badge-solid">{t("services.subscribed")}</span>}
              </div>
              <p className="muted">{service.description}</p>
              <button
                className={isSubscribed ? "btn" : "btn btn-primary"}
                aria-label={label}
                onClick={() => handleToggle(service)}
              >
                {t(isSubscribed ? "services.unsubscribeShort" : "services.subscribeShort")}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
