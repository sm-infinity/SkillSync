# SkillSync document processing service

This private FastAPI service extracts text from PDF and DOCX resume files. It accepts only short-lived HTTPS object URLs from the configured storage host, enforces the declared size and 10 MB limit, caps PDF pages, rendered page pixels and output text, performs native PDF extraction first, and uses Tesseract OCR only on pages with little native text. Files are processed in memory and are not written to disk.

The API authenticates with `Authorization: Bearer $PYTHON_SERVICE_SECRET`. Configure that same high-entropy secret in `apps/api/.env` and `apps/ai-service/.env`. Set `STORAGE_ALLOWED_HOSTS` in the service environment to the hostname of the configured S3-compatible endpoint. Hostnames and full endpoint URLs are accepted. The service environment must contain only those two settings; the processor does not need API, database, Clerk, LLM, Redis, or S3 credentials. Do not expose this service publicly without network controls.

For Docker Compose, copy `.env.example` to `.env` in this directory and fill in the service secret and storage endpoint hostname. The API continues to use its own `.env` file.

Run locally with Python 3.12 or 3.13:

```sh
uv sync
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Run the storage URL and allowlist regression tests from this directory with `uv run python -m unittest discover -s tests`.

The Docker image installs Tesseract and runs as an unprivileged user. Health is available at `/internal/v1/health`; document extraction is `POST /internal/v1/documents/extract`.
