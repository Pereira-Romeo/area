"""Pure business logic: no framework import. Same rules as nest/src/validator.ts"""
import re

TEMPLATE = re.compile(r"\{\{(.*?)\}\}")
REF = re.compile(r"^\s*([A-Za-z_]\w*)\.([A-Za-z_]\w*)\s*$")


def validate(wf: dict, cat: dict) -> list[str]:
    errors: list[str] = []
    actions, reactions = {}, {}
    for s in cat["services"]:
        for a in s["actions"]:
            actions[f"{s['id']}.{a['id']}"] = a
        for r in s["reactions"]:
            reactions[f"{s['id']}.{r['id']}"] = r
    outputs: dict[str, list[str]] = {}
    seen = {"trigger"}

    t = wf["trigger"]
    trig = actions.get(f"{t['service']}.{t['action']}")
    if not trig:
        errors.append(f"trigger: unknown action {t['service']}.{t['action']}")
    outputs["trigger"] = trig["outputs"] if trig else []

    def check_ref(owner, ref, visible):
        m = REF.match(ref)
        if not m:
            return errors.append(f"{owner}: malformed reference '{ref.strip()}'")
        node, key = m.groups()
        if node not in visible:
            errors.append(f"{owner}: '{node}' is not an earlier node in this path")
        elif key not in outputs[node]:
            errors.append(f"{owner}: '{node}' does not publish '{key}'")

    def scan(owner, v, visible):
        if isinstance(v, str):
            for m in TEMPLATE.finditer(v):
                check_ref(owner, m.group(1), visible)
        elif isinstance(v, dict):
            for x in v.values():
                scan(owner, x, visible)
        elif isinstance(v, list):
            for x in v:
                scan(owner, x, visible)

    def walk(nodes, visible):
        for n in nodes:
            if n.get("type") != "reaction":
                errors.append(f"{n.get('id')}: only reaction nodes allowed (no nested conditions)")
                continue
            if n["id"] in seen:
                errors.append(f"{n['id']}: duplicate id")
            seen.add(n["id"])
            r = reactions.get(f"{n.get('service')}.{n.get('reaction')}")
            if not r:
                errors.append(f"{n['id']}: unknown reaction {n.get('service')}.{n.get('reaction')}")
                continue
            scan(n["id"], n.get("params") or {}, visible)
            outputs[n["id"]] = r["outputs"]
            visible.add(n["id"])

    visible = {"trigger"}
    walk(wf["chain"], visible)
    c = wf.get("condition")
    if c:
        check_ref("condition", c["check"]["ref"], visible)
        walk(c["then"], set(visible))
        walk(c["else"], set(visible))
    return errors
