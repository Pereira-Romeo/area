import json
from pathlib import Path
from typing import Any, Literal, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from pydantic import BaseModel, ConfigDict, Field

from validator import validate

CATALOGUE = json.loads((Path(__file__).parent / "../shared/catalogue.json").read_text())
app = FastAPI(title="AREA", version="0.1")  # UI at /docs, JSON at /openapi.json


class Trigger(BaseModel):
    service: str
    action: str


class Node(BaseModel):
    id: str
    type: str
    service: Optional[str] = None
    reaction: Optional[str] = None
    params: Optional[dict[str, Any]] = None


class Check(BaseModel):
    ref: str
    op: Literal["eq", "neq", "contains"]
    value: Any


class Condition(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    check: Check
    then: list[Node]
    else_: list[Node] = Field(alias="else")  # "else" is a Python keyword -> alias needed


class Workflow(BaseModel):
    name: str
    trigger: Trigger
    chain: list[Node]
    condition: Optional[Condition] = None


class ErrorBody(BaseModel):
    code: str
    errors: list[str]


@app.get("/catalogue", tags=["discovery"])
def catalogue():
    return CATALOGUE


@app.post("/workflows", status_code=201, tags=["workflows"],
          responses={400: {"model": ErrorBody, "description": "structurally invalid workflow"}})
def create(wf: Workflow):
    data = wf.model_dump(by_alias=True, exclude_none=True)
    errors = validate(data, CATALOGUE)
    if errors:
        raise HTTPException(400, detail={"errors": errors})
    return {"id": 1, **data}


# ---- one error shape for EVERYTHING: { code, errors[] } ----
def _err(status: int, errors: list[str], headers=None):
    code = {400: "invalid_request", 404: "not_found"}.get(status, "internal_error" if status >= 500 else "error")
    return JSONResponse(status_code=status, content={"code": code, "errors": errors}, headers=headers)


@app.exception_handler(RequestValidationError)
async def _validation(_: Request, exc: RequestValidationError):
    return _err(400, [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()])


@app.exception_handler(StarletteHTTPException)
async def _http(_: Request, exc: StarletteHTTPException):
    d = exc.detail
    return _err(exc.status_code, d["errors"] if isinstance(d, dict) else [str(d)], exc.headers)


def _openapi():  # FastAPI auto-advertises 422; we return 400, so strip it from the contract
    if app.openapi_schema:
        return app.openapi_schema
    schema = get_openapi(title=app.title, version=app.version, routes=app.routes)
    for path in schema["paths"].values():
        for op in path.values():
            op["responses"].pop("422", None)
    for k in ("HTTPValidationError", "ValidationError"):
        schema["components"]["schemas"].pop(k, None)
    app.openapi_schema = schema
    return schema


app.openapi = _openapi
