# Workflow execution PoC

## Run
```bash
# NestJS  (:3000, Swagger UI /docs, JSON /docs-json)
cd nest && npm i && npm test && npm start
# FastAPI (:8000, UI /docs, JSON /openapi.json)
cd fastapi && python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt pytest httpx
pytest && uvicorn main:app
```

## Checks (servers running)
```bash
python3 shared/http_check.py http://localhost:3000        # fixtures over HTTP (and :8000)
pip install schemathesis
schemathesis run <openapi-url> --url <base-url> --max-examples 200 --exclude-checks positive_data_acceptance
npx autocannon -c 50 -d 8 -m POST -H 'content-type: application/json' -b "$(cat body.json)" <base-url>/workflows
npm audit --omit=dev      # nest/        |   pip-audit -r requirements.txt   # fastapi/
```

## Docker
`docker compose up --build`

## Workflow engine spike ([`nest/ENGINE.md`](nest/ENGINE.md))
```bash
docker compose up -d postgres redis        # DATABASE_URL / REDIS_HOST default to localhost
cd nest && npm run test:engine             # 11 tests: engine + 3 runners
npm run bench                              # in-process / BullMQ / pg-boss
FAST_RECOVERY=1 node dist/nest/src/engine/crash.js pg-boss   # or bullmq
```
