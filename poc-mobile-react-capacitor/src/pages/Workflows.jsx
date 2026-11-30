import { useState } from "react";
import RunDialog from "../components/RunDialog";
import { WORKFLOWS } from "../data";

export default function Workflows() {
  const [workflows, setWorkflows] = useState(WORKFLOWS);
  const [run, setRun] = useState(null);

  const toggle = (id) =>
    setWorkflows(workflows.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w)));

  return (
    <main>
      <h1>Workflows</h1>
      <ul>
        {workflows.map((w) => (
          <li key={w.id}>
            <h2 id={w.id}>{w.name}</h2>
            <label className="switch">
              <input
                type="checkbox"
                role="switch"
                checked={w.enabled}
                onChange={() => toggle(w.id)}
                aria-describedby={w.id}
              /> Enabled </label>
            <button type="button" aria-describedby={w.id} onClick={() => setRun(w.lastRun)}>
              Last run: {w.lastRun.status}
            </button>
          </li>
        ))}
      </ul>
      <RunDialog run={run} onClose={() => setRun(null)} />
    </main>
  );
}
