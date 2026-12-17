import i18n from "i18next";
import { ApiError, getRun } from "../api";
import { toast } from "./toast";

const POLL_MS = 1500;
const MAX_POLLS = 40;

export async function watchRun(runId: string, name: string) {
  const t = i18n.t.bind(i18n);
  for (let i = 0; i < MAX_POLLS; i++) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    let run;
    try {
      run = await getRun(runId);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403))
        return;
      continue;
    }
    if (run.status === "succeeded") {
      const seconds = run.startedAt && run.finishedAt
        ? (new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) / 1000
        : null;
      toast.workflow(t("toast.run.succeeded", { name }), {
        message: seconds !== null
          ? t("toast.run.duration", { seconds: seconds.toLocaleString(i18n.language, { maximumFractionDigits: 1 }) })
          : undefined,
      });
      return;
    }
    if (run.status === "failed") {
      toast.error(t("toast.run.failed", { name }), { message: run.error || undefined });
      return;
    }
  }
  toast.info(t("toast.run.stillRunning", { name }), { message: t("toast.run.seeHistory") });
}
