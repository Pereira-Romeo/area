import { useState } from "react";
import ResultDialog from "../components/ResultDialog";

const ACTION_KEYS = ["action.subject", "action.from"];

export default function Builder() {
  const [choices, setChoices] = useState<string[]>([]);
  const [result, setResult] = useState<object | null>(null);

  const change = (i: number, value: string) =>
    setChoices(choices.map((c, k) => (k === i ? value : c)));

  const save = () =>
    setResult({
      action: "new_mail",
      reactions: choices.map((data, i) => ({ id: `node_${i + 1}`, data })),
    });

  return (
    <main>
      <h1>Action: new mail</h1>
      <h1>Reaction</h1>
      {choices.map((c, i) => (
        <p key={i}>
          <label>
            node_{i + 1}: send{" "}
            <select value={c} onChange={(e) => change(i, e.target.value)}>
              {ACTION_KEYS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        </p>
      ))}

      <button type="button" onClick={() => setChoices([...choices, ACTION_KEYS[0]])}>
        Add a reaction
      </button>{" "}
      <button type="button" onClick={() => setChoices(choices.slice(0, -1))}>
        Remove the last one
      </button>{" "}
      <button type="button" disabled={choices.length === 0} onClick={save}>
        Save
      </button>

      <ResultDialog body={result} onClose={() => setResult(null)} />
    </main>
  );
}