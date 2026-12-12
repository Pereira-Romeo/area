import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { createWorkflow, getCatalog, getSubscriptions } from "../api";
import ReactionList from "../components/ReactionList";
import { errorText } from "../i18n/errors";
import { usePageTitle } from "../i18n/usePageTitle";
import type { ReactionNode, Service, WorkflowDraft } from "../types";

const operators = ["equals", "not_equals", "contains", "greater", "less", "exists"];

export default function Builder() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [name, setName] = useState("");
  const [actionService, setActionService] = useState("");
  const [actionId, setActionId] = useState("");
  const [mainNodes, setMainNodes] = useState<ReactionNode[]>([]);
  const [useCondition, setUseCondition] = useState(false);
  const [condRef, setCondRef] = useState("");
  const [condOp, setCondOp] = useState("equals");
  const [condValue, setCondValue] = useState("");
  const [thenNodes, setThenNodes] = useState<ReactionNode[]>([]);
  const [elseNodes, setElseNodes] = useState<ReactionNode[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  usePageTitle(t("builder.title"));

  useEffect(() => {
    async function load() {
      try {
        const catalog = await getCatalog();
        const subscribed = await getSubscriptions();
        const mine = catalog.services.filter((s) => subscribed.includes(s.id));
        setServices(mine);
        const first = mine.find((s) => s.actions.length > 0);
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
  const thenStart = mainNodes.length + 1;
  const elseStart = mainNodes.length + thenNodes.length + 1;

  function addNodeRefs(refs: string[], node: ReactionNode, number: number) {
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

    const action = currentService ? currentService.actions.find((a) => a.id === actionId) : undefined;
    if (action) {
      for (const key of action.keys) {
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
    }
  }

  function toggleCondition(checked: boolean) {
    setUseCondition(checked);
    setCondRef("");
  }

  function checkNodes(list: string, nodes: ReactionNode[], start: number, found: string[]) {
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
        if (text.trim() === "") {
          found.push(t("builder.err.required", { node: label, label: param.label }));
        }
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
    checkNodes("main", mainNodes, 1, found);
    if (useCondition) {
      if (!getRefs("main", mainNodes.length).includes(condRef)) {
        found.push(t("builder.err.condRef"));
      }
      if (condOp !== "exists" && condValue.trim() === "") {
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

    const draft: WorkflowDraft = {
      name: name,
      action: { service: actionService, action: actionId },
      nodes: mainNodes,
      condition: null,
    };
    if (useCondition) {
      draft.condition = { ref: condRef, op: condOp, value: condValue, then: thenNodes, else: elseNodes };
    }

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
          {t("builder.needServices")} <Link to="/app/services">{t("builder.needServicesLink")}</Link>.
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
                <select id="action-id" value={actionId} onChange={(e) => setActionId(e.target.value)}>
                  {currentService &&
                    currentService.actions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                </select>
              </div>
            </div>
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
                  <select id="cond-op" value={condOp} onChange={(e) => setCondOp(e.target.value)}>
                    {operators.map((op) => (
                      <option key={op} value={op}>
                        {t("builder.op." + op)}
                      </option>
                    ))}
                  </select>
                </div>
                {condOp !== "exists" && (
                  <div className="field">
                    <label htmlFor="cond-value">{t("builder.comparedWith")}</label>
                    <input id="cond-value" value={condValue} onChange={(e) => setCondValue(e.target.value)} />
                  </div>
                )}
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
