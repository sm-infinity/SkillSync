import hmac
import json
import os
import sys
import time
from functools import lru_cache

from fastapi import Depends, FastAPI, Header, HTTPException
from starlette.concurrency import run_in_threadpool

from .documents import extract_document
from .schemas import ExtractRequest, ExtractResponse
from .storage_hosts import parse_storage_hosts

app = FastAPI(title="SkillSync Processing Service", docs_url=None, redoc_url=None)


def log_event(level: str, event: str, **fields: object) -> None:
    print(json.dumps({"timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "level": level, "event": event, **fields}, separators=(",", ":")), file=sys.stdout, flush=True)


@lru_cache
def allowed_storage_hosts() -> set[str]:
    configured = os.getenv("STORAGE_ALLOWED_HOSTS", "") or os.getenv("AWS_ENDPOINT_URL_S3", "")
    return parse_storage_hosts(configured)


async def authorize(authorization: str | None = Header(default=None)) -> None:
    secret = os.getenv("PYTHON_SERVICE_SECRET", "").strip()
    if not secret:
        raise HTTPException(status_code=503, detail="Processing service authentication is not configured")
    expected = f"Bearer {secret}"
    if not authorization or not hmac.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Invalid service credential")


@app.get("/internal/v1/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "skillsync-ai-service"}


@app.post("/internal/v1/documents/extract", response_model=ExtractResponse, dependencies=[Depends(authorize)])
async def extract(request: ExtractRequest, trace_id: str | None = Header(default=None, alias="X-Trace-ID")) -> ExtractResponse:
    started_at = time.perf_counter()
    trace_id = trace_id if trace_id and len(trace_id) <= 64 and trace_id.isalnum() else None
    hosts = allowed_storage_hosts()
    if not hosts:
        log_event("error", "document.extract_failed", status=503, duration_ms=round((time.perf_counter() - started_at) * 1000, 2), error_type="StorageAllowlistNotConfigured", **({"trace_id": trace_id} if trace_id else {}))
        raise HTTPException(status_code=503, detail="Storage URL allowlist is not configured")
    try:
        result = await run_in_threadpool(extract_document, request, hosts)
    except HTTPException as error:
        log_event("warning" if error.status_code < 500 else "error", "document.extract_failed", status=error.status_code, duration_ms=round((time.perf_counter() - started_at) * 1000, 2), error_type=type(error).__name__, **({"trace_id": trace_id} if trace_id else {}))
        raise
    except Exception as error:
        log_event("error", "document.extract_failed", status=500, duration_ms=round((time.perf_counter() - started_at) * 1000, 2), error_type=type(error).__name__, **({"trace_id": trace_id} if trace_id else {}))
        raise
    log_event("info", "document.extract_completed", status=200, duration_ms=round((time.perf_counter() - started_at) * 1000, 2), page_count=result.page_count, character_count=result.character_count, extraction_method=result.extraction_method, **({"trace_id": trace_id} if trace_id else {}))
    return result
