"""Replay every fixture over HTTP: python shared/http_check.py http://localhost:3000"""
import json, sys, pathlib, urllib.request as u
base = sys.argv[1]
fx = json.loads((pathlib.Path(__file__).parent / "fixtures.json").read_text())
bad = 0
for f in fx:
    r = u.Request(base + "/workflows", json.dumps(f["wf"]).encode(), {"content-type": "application/json"})
    try: code = u.urlopen(r).status
    except u.HTTPError as e: code = e.code
    ok = (code == 201) == f["valid"]
    bad += not ok
    print("PASS" if ok else "FAIL", code, f["name"])
sys.exit(1 if bad else 0)
