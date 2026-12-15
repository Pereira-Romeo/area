import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import ReactionList from "../components/ReactionList";
import type { DraftNode } from "../components/ReactionList";
import { createWorkflow, getCatalog, getProviders } from "../api";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import type { CheckOp, Param, Provider, ReactionNode, Service, WorkflowDraft, WorkflowNode } from "../types";

const operators: CheckOp[] = ["eq", "neq", "contains"];

function isTemplate(text: string) {
  return /\{\{[^}]*\}\}/.test(text);
}

function convertParam(param: Param, text: string): unknown {
  const value = text.trim();
  if (value === "")
    return undefined;
  if (isTemplate(value) && param.type !== "array")
    return text;
  if (param.type === "number" || param.type === "integer")
    return Number(value);
  if (param.type === "boolean")
    return value === "true";
  if (param.type === "array")
    return value.split(",").map((item) => item.trim()).filter((item) => item !== "");
  return text;
}

function convertParams(params: Param[], texts: Record<string, string>) {
  const result: Record<string, unknown> = {};
  for (const param of params) {
    const value = convertParam(param, texts[param.key] || "");
    if (value !== undefined)
      result[param.key] = value;
  }
  return result;
}

function isUsable(service: Service, providers: Provider[]) {
  if (service.auth.type === "none")
    return true;
  const provider = providers.find((p) => p.id === (service.auth as { provider: string }).provider);
  return !!provider && provider.services.some((s) => s.id === service.id && s.active);
}

export default function Builder() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [name, setName] = useState("");
  const [actionService, setActionService] = useState("");
  const [actionId, setActionId] = useState("");
  const [actionParams, setActionParams] = useState<Record<string, string>>({});
  const [mainNodes, setMainNodes] = useState<DraftNode[]>([]);
  const [useCondition, setUseCondition] = useState(false);
  const [condRef, setCondRef] = useState("");
  const [condOp, setCondOp] = useState<CheckOp>("eq");
  const [condValue, setCondValue] = useState("");
  const [thenNodes, setThenNodes] = useState<DraftNode[]>([]);
  const [elseNodes, setElseNodes] = useState<DraftNode[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  usePageTitle(t("builder.title"));

  useEffect(() => {
    async function load() {
      try {
        const [catalog, providers] = await Promise.all([getCatalog(), getProviders()]);
        const usable = catalog.services.filter((s) => isUsable(s, providers));
        setServices(usable);
        const first = usable.find((s) => s.actions.length > 0);
        if (first) {
          setActionService(first.id);
          setActionId(first.actions[0].id);
        }
      } catch (err) {
        setLoadError(errorText(err, t));
      }
      setLoading(false);
    }
    load();
  }, []);

  const servicesWithActions = services.filter((s) => s.actions.length > 0);
  const servicesWithReactions = services.filter((s) => s.reactions.length > 0);
  const canBuild = servicesWithActions.length > 0 && servicesWithReactions.length > 0;
  const currentService = services.find((s) => s.id === actionService);
  const currentAction = currentService ? currentService.actions.find((a) => a.id === actionId) : undefined;
  const thenStart = mainNodes.length + 1;
  const elseStart = mainNodes.length + thenNodes.length + 1;

  function findReaction(node: DraftNode) {
    const service = services.find((s) => s.id === node.service);
    return service ? service.reactions.find((r) => r.id === node.reaction) : undefined;
  }

  function addNodeRefs(refs: string[], node: DraftNode, number: number) {
    const service = services.find((s) => s.id === node.service);
    const reaction = service ? service.reactions.find((r) => r.id === node.reaction) : undefined;
    if (reaction) {
      for (const key of reaction.keys) {
        refs.push("node_" + number + "." + key);
      }
    }
  }

  function getRefs(list: string, index: number) {
    const refs: string[] = [];

    if (currentAction) {
      for (const key of currentAction.keys) {
        refs.push("trigger." + key);
      }
    }

    const mainCount = list === "main" ? index : mainNodes.length;
    for (let i = 0; i < mainCount; i++) {
      addNodeRefs(refs, mainNodes[i], i + 1);
    }
    if (list === "then") {
      for (let i = 0; i < index; i++) {
        addNodeRefs(refs, thenNodes[i], thenStart + i);
      }
    }
    if (list === "else") {
      for (let i = 0; i < index; i++) {
        addNodeRefs(refs, elseNodes[i], elseStart + i);
      }
    }
    return refs;
  }

  function changeActionService(serviceId: string) {
    const service = services.find((s) => s.id === serviceId);
    if (service) {
      setActionService(service.id);
      setActionId(service.actions[0].id);
      setActionParams({});
    }
  }

  function toggleCondition(checked: boolean) {
    setUseCondition(checked);
    setCondRef("");
  }

  function checkText(label: string, param: Param, text: string, found: string[]) {
    const value = text.trim();
    if (value === "" || isTemplate(value))
      return;
    if ((param.type === "number" || param.type === "integer") && Number.isNaN(Number(value)))
      found.push(t("builder.err.number", { node: label, label: param.label }));
    if (param.type === "boolean" && value !== "true" && value !== "false")
      found.push(t("builder.err.boolean", { node: label, label: param.label }));
  }

  function checkNodes(list: string, nodes: DraftNode[], start: number, found: string[]) {
    nodes.forEach((node, index) => {
      const label = "node_" + (start + index);
      const service = services.find((s) => s.id === node.service);
      const reaction = service ? service.reactions.find((r) => r.id === node.reaction) : undefined;
      if (!reaction) {
        found.push(t("builder.err.chooseReaction", { node: label }));
        return;
      }
      const allowed = getRefs(list, index);
      for (const param of reaction.params) {
        const text = node.params[param.key] || "";
        if (param.required && text.trim() === "") {
          found.push(t("builder.err.required", { node: label, label: param.label }));
        }
        checkText(label, param, text, found);
        const used = text.match(/\{\{[^}]*\}\}/g) || [];
        for (const item of used) {
          const ref = item.replace("{{", "").replace("}}", "").trim();
          if (!allowed.includes(ref)) {
            found.push(t("builder.err.undeclared", { node: label, ref: item }));
          }
        }
      }
    });
  }

  function validate() {
    const found: string[] = [];
    if (name.trim() === "") {
      found.push(t("builder.err.name"));
    }
    if (currentAction) {
      for (const param of currentAction.params) {
        const text = actionParams[param.key] || "";
        if (param.required && text.trim() === "")
          found.push(t("builder.err.required", { node: t("builder.action"), label: param.label }));
        checkText(t("builder.action"), param, text, found);
      }
    }
    checkNodes("main", mainNodes, 1, found);
    if (useCondition) {
      if (!getRefs("main", mainNodes.length).includes(condRef)) {
        found.push(t("builder.err.condRef"));
      }
      if (condValue.trim() === "") {
        found.push(t("builder.err.condValue"));
      }
      checkNodes("then", thenNodes, thenStart, found);
      checkNodes("else", elseNodes, elseStart, found);
    }
    const total = mainNodes.length + (useCondition ? thenNodes.length + elseNodes.length : 0);
    if (total === 0) {
      found.push(t("builder.err.atLeastOne"));
    }
    return found;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (found.length > 0) {
      return;
    }

    const toNode = (node: DraftNode, number: number): ReactionNode => ({
      id: "node_" + number,
      type: "reaction",
      service: node.service,
      reaction: node.reaction,
      params: convertParams(findReaction(node)?.params || [], node.params),
    });
    const nodes: WorkflowNode[] = mainNodes.map((node, i) => toNode(node, i + 1));
    if (useCondition) {
      nodes.push({
        id: "condition_1",
        type: "condition",
        check: { ref: condRef, op: condOp, value: condValue },
        then: thenNodes.map((node, i) => toNode(node, thenStart + i)),
        else: elseNodes.map((node, i) => toNode(node, elseStart + i)),
      });
    }
    const draft: WorkflowDraft = {
      name: name.trim(),
      trigger: {
        service: actionService,
        action: actionId,
        params: convertParams(currentAction?.params || [], actionParams),
      },
      nodes,
    };

    try {
      await createWorkflow(draft);
      navigate("/app/areas");
    } catch (err) {
      setErrors([errorText(err, t)]);
    }
  }

  return (
    <div className="narrow wide">
      <div className="page-head">
        <div>
          <h1>{t("builder.title")}</h1>
        </div>
      </div>
      {loading && <p role="status">{t("common.loading")}</p>}
      {loadError && (
        <p role="alert" className="alert">
          {loadError}
        </p>
      )}
      {!loading && !loadError && !canBuild && (
        <p>
          {t("builder.needServices")} <Link to="/connections">{t("builder.needServicesLink")}</Link>.
        </p>
      )}

      {!loading && !loadError && canBuild && (
        <form noValidate onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">{t("builder.name")}</label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <fieldset className="panel">
            <legend>{t("builder.action")}</legend>
            <div className="row">
              <div className="field">
                <label htmlFor="action-service">{t("builder.service")}</label>
                <select
                  id="action-service"
                  value={actionService}
                  onChange={(e) => changeActionService(e.target.value)}
                >
                  {servicesWithActions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="action-id">{t("builder.action")}</label>
                <select
                  id="action-id"
                  value={actionId}
                  onChange={(e) => {
                    setActionId(e.target.value);
                    setActionParams({});
                  }}
                >
                  {currentService &&
                    currentService.actions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            {currentAction &&
              currentAction.params.map((param) => (
                <div key={param.key} className="field">
                  <label htmlFor={"action-" + param.key}>
                    {param.required ? param.label : param.label + " " + t("builder.optional")}
                  </label>
                  <input
                    id={"action-" + param.key}
                    value={actionParams[param.key] || ""}
                    onChange={(e) => setActionParams({ ...actionParams, [param.key]: e.target.value })}
                  />
                </div>
              ))}
          </fieldset>

          <ReactionList
            title={t("builder.reactionsTitle")}
            listName="main"
            nodes={mainNodes}
            services={servicesWithReactions}
            firstNumber={1}
            getRefs={(index) => getRefs("main", index)}
            onChange={setMainNodes}
          />

          <fieldset className="panel">
            <legend>{t("builder.condition")}</legend>
            <label>
              <input
                type="checkbox"
                checked={useCondition}
                onChange={(e) => toggleCondition(e.target.checked)}
              />{" "}
              {t("builder.addCondition")}
            </label>
            {useCondition && (
              <div className="row">
                <div className="field">
                  <label htmlFor="cond-ref">{t("builder.valueToTest")}</label>
                  <select id="cond-ref" value={condRef} onChange={(e) => setCondRef(e.target.value)}>
                    <option value="">{t("builder.chooseValue")}</option>
                    {getRefs("main", mainNodes.length).map((ref) => (
                      <option key={ref} value={ref}>
                        {ref}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="cond-op">{t("builder.operator")}</label>
                  <select id="cond-op" value={condOp} onChange={(e) => setCondOp(e.target.value as CheckOp)}>
                    {operators.map((op) => (
                      <option key={op} value={op}>
                        {t("builder.op." + op)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="cond-value">{t("builder.comparedWith")}</label>
                  <input id="cond-value" value={condValue} onChange={(e) => setCondValue(e.target.value)} />
                </div>
              </div>
            )}
          </fieldset>

          {useCondition && (
            <>
              <ReactionList
                title={t("builder.ifTrue")}
                listName="then"
                nodes={thenNodes}
                services={servicesWithReactions}
                firstNumber={thenStart}
                getRefs={(index) => getRefs("then", index)}
                onChange={setThenNodes}
              />
              <ReactionList
                title={t("builder.otherwise")}
                listName="else"
                nodes={elseNodes}
                services={servicesWithReactions}
                firstNumber={elseStart}
                getRefs={(index) => getRefs("else", index)}
                onChange={setElseNodes}
              />
            </>
          )}

          {errors.length > 0 && (
            <div role="alert" className="alert">
              <ul>
                {errors.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="row actions">
            <button className="btn btn-primary">{t("builder.save")}</button>
            <Link className="btn" to="/app/areas">{t("builder.cancel")}</Link>
          </div>
        </form>
      )}
    </div>
  );
}
