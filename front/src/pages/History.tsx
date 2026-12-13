import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import type { Run } from "../types";

export default function History() {
  const { t, i18n } = useTranslation();
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  usePageTitle(t("history.title"));

  useEffect(() => {
    async function load() {
      try {
        console.log("searching for run history");
        setRuns([]);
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
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {!loading && !error && runs.length === 0 && <p className="muted">{t("history.empty")}</p>}
      <div className="list">
        {runs.map((run) => (
          <details key={run.id} className="card">
            <summary>
              <strong>{run.workflowName}</strong>
              <time dateTime={run.at}>{new Date(run.at).toLocaleString(i18n.resolvedLanguage)}</time>
              <span className={run.status === "success" ? "badge badge-solid" : "badge"}>{status(run.status)}</span>
            </summary>
            <ol>
              {run.steps.map((step) => (
                <li key={step.node}>
                  {step.node} : {status(step.status)} – {step.message}
                </li>
              ))}
            </ol>
          </details>
        ))}
      </div>
    </>
  );
}
