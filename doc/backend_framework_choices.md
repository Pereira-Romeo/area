# Technical Choices: Back-end Framework

Table of contents:
1. **[Back-end framework](#back-end-framework)**
2. **[Evidence](#evidence)**


Scores range from **1** (bad) to **5** (very good), judged against the AREA's needs: \
workflows validated on save, one OpenAPI contract shared by two clients, OAuth2 for unattended hooks, one codebase with the PostgreSQL / Drizzle layer, and work split between several members.


## Back-end framework

**Choice: NestJS.** It fits the TypeScript / ESM stack already chosen (PostgreSQL, Drizzle, `openid-client`) and keeps the API, engine and hooks in one language. FastAPI is stronger on default validation and has a smaller dependency surface, so NestJS needs explicit safeguards (see below).

| Technology  | OpenAPI & contract | Validation & type safety | Security surface | Performance | Tooling & testing | Image build & size | Fit with the stack |
|-------------|:------------------:|:------------------------:|:----------------:|:-----------:|:-----------------:|:------------------:|:------------------:|
| **NestJS**  | 4 | 3 | 4 | 4 | 3 | 3 | 5 |
| **FastAPI** | 4 | 5 | 5 | 4 | 4 | 5 | 2 |

- **OpenAPI & contract**: both generate the description from code and pass the same Schemathesis run. Both needed a global error handler to return one `{code, errors}` shape. NestJS also needed about 10 lines to return 405 instead of 404 on a wrong method, and FastAPI a hook to remove its automatic 422.
- **Validation & type safety**: FastAPI rejects bad input from the types alone. NestJS validation is opt-in per field: a missing `trigger` passed validation and caused a 500 until `@IsDefined()` was added, and any field without a decorator is rejected by `forbidNonWhitelisted`. Safeguard: Schemathesis in CI, which found both.
- **Security surface**: both audits are clean (0 vulnerabilities). NestJS pulls 111 production packages, FastAPI 14.
- **Performance**: about 1,256 req/s (NestJS) vs 1,297 req/s (FastAPI) on `POST /workflows`, p99 103 ms vs 74 ms. Not a deciding factor.
- **Tooling & testing**: pytest worked immediately. NestJS 12 and `openid-client` 6 are ESM-only, so the project is native ESM (`"type": "module"`, `nodenext`). Jest was dropped: all tests use node:test with expect, run on the compiled output.
- **Image build & size**: Both images are relatively lightweight, weighing less than 500 MB each, altough FastApi (144 MB) is half as heavy as NestJs (318 MB).
The real difference comes with build time, with FastApi only taking 1.3 seconds on average, compared to NestJs's 19 seconds.
- **Fit with the stack**: the deciding row, and it depends on the database document: Drizzle, the PostgreSQL job queues (pg-boss, Graphile Worker) and `openid-client` are TypeScript. With FastAPI the data layer and workers would be Python (SQLAlchemy, Celery), a second ecosystem next to the clients.

The workflow engine does not depend on this choice: the validator is plain code in both languages, with the same 10 fixtures passing.


## Evidence

Same mini-spec built twice (`nest/`, `fastapi/`): `GET /catalogue`, `POST /workflows` with structural validation, OpenAPI, shared fixtures in `shared/`.

- **Fixtures**: 10/10 in both, as unit tests and over HTTP (`shared/http_check.py`).
- **Contract**: Schemathesis on both, with `positive_data_acceptance` excluded, because the JSON schema cannot express "this service exists in the catalogue".
- **Load**: autocannon, 50 connections, 8 s, one process each, in a sandbox: re-run before quoting.
- **Audit**: `npm audit --omit=dev` and `pip-audit`.
- **OAuth on NestJS**: see `oauth_poc.md`.