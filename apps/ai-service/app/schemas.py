from typing import Literal

from pydantic import BaseModel, Field, HttpUrl


class ExtractRequest(BaseModel):
    download_url: HttpUrl
    mime_type: Literal[
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ]
    expected_size: int = Field(ge=1, le=10 * 1024 * 1024)


class ExtractedPage(BaseModel):
    page_number: int | None
    text: str
    extraction_method: Literal["native", "ocr", "docx"]
    character_count: int


class ExtractResponse(BaseModel):
    mime_type: str
    byte_count: int
    page_count: int
    character_count: int
    extraction_method: Literal["native", "ocr", "mixed", "docx"]
    pages: list[ExtractedPage]
    text: str
