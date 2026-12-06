import io
import re
import zipfile
from urllib.parse import urlparse

import httpx
import pdfplumber
import pypdfium2 as pdfium
import pytesseract
from docx import Document
from fastapi import HTTPException

from .schemas import ExtractRequest, ExtractResponse, ExtractedPage

MAX_BYTES = 10 * 1024 * 1024
MAX_PAGES = 30
MAX_PAGE_TEXT = 30_000
MAX_TOTAL_TEXT = 300_000
MAX_OCR_PIXELS = 20_000_000
MAX_DOCX_EXPANDED_BYTES = 30 * 1024 * 1024
MAX_DOCX_ENTRIES = 2_000


def _validate_signed_url(url: str, allowed_hosts: set[str]) -> None:
    parsed = urlparse(url)
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.hostname.lower() not in allowed_hosts
        or parsed.port not in (None, 443)
        or not parsed.query
    ):
        raise HTTPException(status_code=400, detail="The storage URL host is not allowed")


def _download(request: ExtractRequest, allowed_hosts: set[str]) -> bytes:
    url = str(request.download_url)
    _validate_signed_url(url, allowed_hosts)
    try:
        with httpx.stream("GET", url, follow_redirects=False, timeout=httpx.Timeout(30.0, connect=5.0)) as response:
            response.raise_for_status()
            content_length = response.headers.get("content-length")
            if content_length and int(content_length) != request.expected_size:
                raise HTTPException(status_code=422, detail="Stored file size does not match metadata")
            chunks: list[bytes] = []
            total = 0
            for chunk in response.iter_bytes():
                total += len(chunk)
                if total > MAX_BYTES:
                    raise HTTPException(status_code=413, detail="Document exceeds the processing limit")
                chunks.append(chunk)
    except HTTPException:
        raise
    except (httpx.HTTPError, ValueError) as error:
        raise HTTPException(status_code=502, detail="Could not retrieve the private document") from error
    content = b"".join(chunks)
    if len(content) != request.expected_size:
        raise HTTPException(status_code=422, detail="Stored file size does not match metadata")
    return content


def _clean(text: str) -> str:
    return re.sub(r"\n{3,}", "\n\n", text.replace("\x00", "")).strip()


def _extract_docx(content: bytes) -> ExtractResponse:
    try:
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            entries = archive.infolist()
            if len(entries) > MAX_DOCX_ENTRIES or sum(entry.file_size for entry in entries) > MAX_DOCX_EXPANDED_BYTES:
                raise HTTPException(status_code=413, detail="DOCX archive expands beyond the processing limit")
            if "word/document.xml" not in archive.namelist():
                raise HTTPException(status_code=422, detail="The DOCX archive does not contain a document")
        document = Document(io.BytesIO(content))
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=422, detail="The DOCX archive could not be safely extracted") from error
    chunks = [paragraph.text.strip() for paragraph in document.paragraphs if paragraph.text.strip()]
    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells]
            if any(cells):
                chunks.append(" | ".join(cells))
    text = _clean("\n".join(chunks))[:MAX_TOTAL_TEXT]
    if not text:
        raise HTTPException(status_code=422, detail="No readable text was found in the DOCX file")
    page = ExtractedPage(page_number=None, text=text, extraction_method="docx", character_count=len(text))
    return ExtractResponse(
        mime_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        byte_count=len(content),
        page_count=1,
        character_count=len(text),
        extraction_method="docx",
        pages=[page],
        text=text,
    )


def _extract_pdf(content: bytes) -> ExtractResponse:
    pages: list[ExtractedPage] = []
    total_chars = 0
    ocr_used = False
    native_used = False
    try:
        with pdfplumber.open(io.BytesIO(content)) as pdf:
            if len(pdf.pages) < 1 or len(pdf.pages) > MAX_PAGES:
                raise HTTPException(status_code=422, detail=f"PDFs must contain 1 to {MAX_PAGES} pages")
            rendered = None
            for index, source_page in enumerate(pdf.pages):
                if total_chars >= MAX_TOTAL_TEXT:
                    break
                extracted = _clean(source_page.extract_text(layout=False) or "")[:MAX_PAGE_TEXT]
                method: str = "native"
                if len(extracted) < 40:
                    if rendered is None:
                        rendered = pdfium.PdfDocument(content)
                    page_width = max(float(source_page.width), 1.0)
                    page_height = max(float(source_page.height), 1.0)
                    scale = min(2.0, (MAX_OCR_PIXELS / (page_width * page_height)) ** 0.5)
                    if scale < 0.25:
                        raise HTTPException(status_code=422, detail="PDF page dimensions exceed the safe OCR limit")
                    image = rendered[index].render(scale=scale).to_pil()
                    extracted = _clean(pytesseract.image_to_string(image, timeout=20))[:MAX_PAGE_TEXT]
                    method = "ocr"
                    ocr_used = True
                else:
                    native_used = True
                if extracted:
                    pages.append(ExtractedPage(
                        page_number=index + 1,
                        text=extracted,
                        extraction_method=method,
                        character_count=len(extracted),
                    ))
                    total_chars += len(extracted)
    except HTTPException:
        raise
    except (Exception,) as error:
        raise HTTPException(status_code=422, detail="The PDF could not be safely extracted") from error
    if not pages:
        raise HTTPException(status_code=422, detail="No readable text could be extracted from the PDF")
    combined = "\n\n".join(page.text for page in pages)[:MAX_TOTAL_TEXT]
    method = "mixed" if native_used and ocr_used else "ocr" if ocr_used else "native"
    return ExtractResponse(
        mime_type="application/pdf",
        byte_count=len(content),
        page_count=len(pages),
        character_count=len(combined),
        extraction_method=method,
        pages=pages,
        text=combined,
    )


def extract_document(request: ExtractRequest, allowed_hosts: set[str]) -> ExtractResponse:
    content = _download(request, allowed_hosts)
    if request.mime_type == "application/pdf":
        if not content.startswith(b"%PDF-"):
            raise HTTPException(status_code=422, detail="The file does not contain a valid PDF header")
        return _extract_pdf(content)
    if not content.startswith(b"PK"):
        raise HTTPException(status_code=422, detail="The file does not contain a valid DOCX archive")
    return _extract_docx(content)
