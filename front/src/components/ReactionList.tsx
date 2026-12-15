import { useTranslation } from "react-i18next";
import type { Param, Service } from "../types";

export type DraftNode = { service: string; reaction: string; params: Record<string, string> };

type Props = {
  title: string;
  listName: string;
  nodes: DraftNode[];
  services: Service[];
  firstNumber: number;
  getRefs: (index: number) => string[];
  onChange: (nodes: DraftNode[]) => void;
};

export default function ReactionList(props: Props) {
  const { t } = useTranslation();
  const { title, listName, nodes, services, firstNumber, getRefs, onChange } = props;

  function addNode() {
    const service = services[0];
    const node = { service: service.id, reaction: service.reactions[0].id, params: {} };
    onChange([...nodes, node]);
  }

  function removeNode(index: number) {
    onChange(nodes.filter((node, i) => i !== index));
  }

  function changeService(index: number, serviceId: string) {
    const service = services.find((s) => s.id === serviceId);
    if (!service)
      return;

    const newNodes = [...nodes];
    newNodes[index] = { service: service.id, reaction: service.reactions[0].id, params: {} };
    onChange(newNodes);
  }

  function changeReaction(index: number, reactionId: string) {
    const newNodes = [...nodes];
    newNodes[index] = { ...nodes[index], reaction: reactionId, params: {} };
    onChange(newNodes);
  }

  function changeParam(index: number, key: string, value: string) {
    const newNodes = [...nodes];
    newNodes[index] = { ...nodes[index], params: { ...nodes[index].params, [key]: value } };
    onChange(newNodes);
  }

  function paramLabel(param: Param) {
    return param.required ? param.label : param.label + " " + t("builder.optional");
  }

  function placeholder(param: Param) {
    if (param.type === "array")
      return t("builder.hint.array");
    if (param.type === "boolean")
      return "true / false";
    return undefined;
  }

  return (
    <fieldset className="panel">
      <legend>{title}</legend>
      {nodes.map((node, index) => {
        const service = services.find((s) => s.id === node.service);
        const reaction = service ? service.reactions.find((r) => r.id === node.reaction) : undefined;
        const refs = getRefs(index);
        const id = listName + "-" + index;

        return (
          <div key={index} className="node">
            <h3>node_{firstNumber + index}</h3>
            <div className="row">
              <div className="field">
                <label htmlFor={id + "-service"}>{t("builder.service")}</label>
                <select
                  id={id + "-service"}
                  value={node.service}
                  onChange={(e) => changeService(index, e.target.value)}
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor={id + "-reaction"}>{t("builder.reaction")}</label>
                <select
                  id={id + "-reaction"}
                  value={node.reaction}
                  onChange={(e) => changeReaction(index, e.target.value)}
                >
                  {service &&
                    service.reactions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {reaction &&
              reaction.params.map((param) => {
                const text = node.params[param.key] || "";
                return (
                  <div key={param.key} className="row">
                    <div className="field">
                      <label htmlFor={id + "-" + param.key}>{paramLabel(param)}</label>
                      <input
                        id={id + "-" + param.key}
                        value={text}
                        inputMode={param.type === "number" || param.type === "integer" ? "decimal" : undefined}
                        placeholder={placeholder(param)}
                        onChange={(e) => changeParam(index, param.key, e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={id + "-" + param.key + "-ref"}>{t("builder.insertIn", { label: param.label })}</label>
                      <select
                        id={id + "-" + param.key + "-ref"}
                        value=""
                        onChange={(e) => {
                          if (e.target.value !== "") {
                            changeParam(index, param.key, text + "{{ " + e.target.value + " }}");
                          }
                        }}
                      >
                        <option value="">{t("builder.chooseValue")}</option>
                        {refs.map((ref) => (
                          <option key={ref} value={ref}>
                            {ref}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}

            <button type="button" className="btn btn-ghost" onClick={() => removeNode(index)}>
              {t("builder.removeNode", { n: firstNumber + index })}
            </button>
          </div>
        );
      })}
      <button type="button" className="btn" onClick={addNode}>
        {t("builder.addReaction")}
      </button>
    </fieldset>
  );
}
