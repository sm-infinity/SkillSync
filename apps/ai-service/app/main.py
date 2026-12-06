import hmac
import os
from functools import lru_cache
from urllib.parse import urlparse

from fastapi import Depends, FastAPI, Header, HTTPException
from starlette.concurrency import run_in_threadpool

from .documents import extract_document
from .schemas import ExtractRequest, ExtractResponse

app = FastAPI(title="SkillSync Processing Service", docs_url=None, redoc_url=None)


@lru_cache
def allowed_storage_hosts() -> set[str]:
    configured = os.getenv("STORAGE_ALLOWED_HOSTS", "") or os.getenv("AWS_ENDPOINT_URL_S3", "")
    hosts = {
        urlparse(value.strip()).hostname.lower()
        for value in configured.split(",")
        if value.strip() and urlparse(value.strip()).hostname
    }
    return {host for host in hosts if host}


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
async def extract(request: ExtractRequest) -> ExtractResponse:
    hosts = allowed_storage_hosts()
    if not hosts:
        raise HTTPException(status_code=503, detail="Storage URL allowlist is not configured")
    return await run_in_threadpool(extract_document, request, hosts)
