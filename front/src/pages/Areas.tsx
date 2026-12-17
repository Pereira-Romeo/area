import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import ConfirmDialog from "../components/ConfirmDialog";
import { toast } from "../components/toast";
import { watchRun } from "../components/watchRun";
import { deleteWorkflow, getCatalog, getWorkflows, runWorkflow, setWorkflowEnabled } from "../api";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import { isNative } from "../platform";
import type { Catalog, Workflow } from "../types";

export default function Areas() {
  const {t} = useTranslation();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [catalog, setCatalog] = useState<Catalog>({ services: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<Workflow | null>(null);
  usePageTitle(t("areas.title"));

  async function load() {
    try {
      const [list, cat] = await Promise.all([getWorkflows(), getCatalog()]);
      setWorkflows(list);
      setCatalog(cat);
    } catch (err) {
      setError(errorText(err, t));
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  function actionName(workflow: Workflow) {
    const service = catalog.services.find((s) => s.id === workflow.trigger.service);
    if (!service) {
      return workflow.trigger.service;
    }
    const action = service.actions.find((a) => a.id === workflow.trigger.action);
    if (!action) {
      return service.name;
    }
    return service.name + " : " + action.label;
  }

  async function handleToggle(workflow: Workflow) {
    setBusy(workflow.id);
    try {
      await setWorkflowEnabled(workflow.id, !workflow.enabled);
      toast.success(t(workflow.enabled ? "toast.area.disabled" : "toast.area.enabled", { name: workflow.name }));
      await load();
    } catch (err) {
      toast.error(t("toast.area.toggleFailed", { name: workflow.name }), { message: errorText(err, t) });
    }
    setBusy(null);
  }

  async function handleRun(workflow: Workflow) {
    setBusy(workflow.id);
    try {
      const runId = await runWorkflow(workflow.id);
      toast.workflow(t("areas.runStarted", { name: workflow.name }), { message: t("toast.run.started") });
      watchRun(runId, workflow.name);
    } catch (err) {
      toast.error(t("toast.run.startFailed", { name: workflow.name }), { message: errorText(err, t) });
    }
    setBusy(null);
  }

  async function handleDelete(workflow: Workflow) {
    setToDelete(null);
    try {
      await deleteWorkflow(workflow.id);
      toast.success(t("toast.area.deleted", { name: workflow.name }));
      await load();
    } catch (err) {
      toast.error(t("toast.area.deleteFailed", { name: workflow.name }), { message: errorText(err, t) });
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("areas.title")}</h1>
        </div>
        {!isNative && (
          <Link className="btn btn-primary" to="/app/areas/new">
            {t("areas.create")}
          </Link>
        )}
      </div>
      {loading && <p role="status">{t("common.loading")}</p>}
      {error && (
        <p role="alert" className="alert">{error}</p>
      )}
      {!loading && !error && workflows.length === 0 && <p className="muted">{t("areas.empty")}</p>}
      <ul className="items">
        {workflows.map((workflow) => (
          <li key={workflow.id} className="item">
            <div className="item-main">
              <strong>{workflow.name}</strong>
              <span>{actionName(workflow)}</span>
            </div>
            <span className={workflow.enabled ? "badge badge-solid" : "badge"}>
              {workflow.enabled ? t("areas.enabled") : t("areas.disabled")}
            </span>
            <div className="row actions">
              <button
                className="btn"
                disabled={busy === workflow.id}
                aria-label={t("areas.runLabel", { name: workflow.name })}
                onClick={() => handleRun(workflow)}
              >
                {t("areas.run")}
              </button>
              <button
                className="btn"
                disabled={busy === workflow.id}
                aria-label={t(workflow.enabled ? "areas.disableLabel" : "areas.enableLabel", {
                  name: workflow.name,
                })}
                onClick={() => handleToggle(workflow)}
              >
                {workflow.enabled ? t("areas.disable") : t("areas.enable")}
              </button>
              <button
                className="btn btn-danger"
                aria-label={t("areas.deleteLabel", { name: workflow.name })}
                onClick={() => setToDelete(workflow)}
              >
                {t("common.delete")}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {toDelete && (
        <ConfirmDialog
          title={t("areas.deleteTitle")}
          description={t("areas.deleteText", { name: toDelete.name })}
          confirmLabel={t("common.delete")}
          onCancel={() => setToDelete(null)}
          onConfirm={() => handleDelete(toDelete)}
        />
      )}
    </>
  );
}
