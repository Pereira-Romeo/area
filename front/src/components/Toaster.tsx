import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import Icon from "./Icon";
import { dismiss, getToasts, subscribe } from "./toast";
import type { Toast } from "./toast";

function ToastCard({ item }: { item: Toast }) {
  const { t } = useTranslation();
  const [paused, setPaused] = useState(false);
  const remaining = useRef(item.duration);

  useEffect(() => {
    if (paused || item.leaving)
      return;
    const start = Date.now();
    const timer = setTimeout(() => dismiss(item.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - start;
    };
  }, [paused, item.leaving, item.id]);

  return (
    <div
      className={"toast toast-" + item.kind + (item.leaving ? " leaving" : "")}
      role={item.kind === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="toast-icon" aria-hidden="true">
        <Icon name={"toast-" + item.kind} />
      </span>
      <div className="toast-body">
        <p className="toast-title">{item.title}</p>
        {item.message && <p className="toast-message">{item.message}</p>}
      </div>
      <button type="button" className="toast-close" onClick={() => dismiss(item.id)}>
        {t("toast.close")}
      </button>
    </div>
  );
}

export default function Toaster() {
  const { t } = useTranslation();
  const toasts = useSyncExternalStore(subscribe, getToasts);

  return (
    <section className="toaster" aria-label={t("toast.region")}>
      {toasts.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </section>
  );
}
