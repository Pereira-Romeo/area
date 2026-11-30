#!/bin/sh
# usage: sh scripts/bench.sh > results.jsonl   (needs scripts/infra.sh or docker compose postgres+redis)
run() { TS_NODE_TRANSPILE_ONLY=1 timeout 120 node dist/nest/src/engine/bench.js "$@" 2>/dev/null | grep '^{'; }
run in-process 300 0 50
run bullmq     300 1 50
run pg-boss    300 1 50
run bullmq     100 1 10
run bullmq     100 3 10
run pg-boss    100 1 10
run pg-boss    100 3 10
