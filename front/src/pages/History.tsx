import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getRuns, getWorkflows } from "../api";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import type { Run } from "../types";

export default function History() {
  const {t, i18n} = useTranslation();
  const [runs, setRuns] = useState<Run[]>([]);
  const [names, setNames] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  usePageTitle(t("history.title"));

  useEffect(() => {
    async function load() {
      try {
        const workflows = await getWorkflows();
        const lists = await Promise.all(workflows.map((w) => getRuns(w.id)));
        const all = lists.flat();
        all.sort((a, b) => (b.startedAt || "").localeCompare(a.startedAt || ""));
        setNames(Object.fromEntries(workflows.map((w) => [w.id, w.name])));
        setRuns(all);
      } catch (err) {
        setError(errorText(err, t));
      }
      setLoading(false);
    }
    load();
  }, []);

  const status = (value: string) => t("history.status." + value, { defaultValue: value });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("history.title")}</h1>
        </div>
      </div>
      {loading && <p role="status">{t("common.loading")}</p>}
      {error && (
        <p role="alert" className="alert">{error}</p>
      )}
      {!loading && !error && runs.length === 0 && <p className="muted">{t("history.empty")}</p>}
      <div className="list">
        {runs.map((run) => {
          const steps = Object.entries(run.steps || {});
          return (
            <details key={run.id} className="card">
              <summary>
                <strong>{names[run.workflowId] || "#" + run.workflowId}</strong>
                {run.startedAt && (
                  <time dateTime={run.startedAt}>{new Date(run.startedAt).toLocaleString(i18n.resolvedLanguage)}</time>
                )}
                <span className={run.status === "succeeded" ? "badge badge-solid" : "badge"}>{status(run.status)}</span>
              </summary>
              {run.error && (
                <p role="alert" className="alert">{run.error}</p>
              )}
              {steps.length > 0 && (
                <ol>
                  {steps.map(([node, outputs]) => (
                    <li key={node}>{node} : <code>{JSON.stringify(outputs)}</code></li>
                  ))}
                </ol>
              )}
            </details>
          );
        })}
      </div>
    </>
  );
}
