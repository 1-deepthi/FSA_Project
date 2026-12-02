import io

from fastapi import HTTPException

MAX_BYTES = 5 * 1024 * 1024
ALLOWED = {"pdf", "docx", "txt"}


def extension(filename: str) -> str:
    return filename.rsplit(".", 1)[-1].lower() if "." in filename else ""


def extract_text(filename: str, data: bytes) -> str:
    ext = extension(filename)
    if ext == "doc":
        raise HTTPException(415, "Old .doc files are not supported. Save the resume as DOCX or PDF and try again.")
    if ext not in ALLOWED:
        raise HTTPException(415, "Upload a PDF, DOCX or TXT file.")
    try:
        if ext == "pdf":
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(data))
            if reader.is_encrypted:
                raise HTTPException(422, "This PDF is password-protected. Remove the password and try again.")
            text = "\n".join((page.extract_text() or "") for page in reader.pages)
        elif ext == "docx":
            from docx import Document
            doc = Document(io.BytesIO(data))
            parts = [p.text for p in doc.paragraphs]
            for table in doc.tables:
                for row in table.rows:
                    parts.extend(cell.text for cell in row.cells)
            text = "\n".join(parts)
        else:
            text = data.decode("utf-8", errors="replace")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, "We could not read that file. Try exporting it again as PDF or DOCX.")
    text = text.replace("\x00", "").strip()
    if len(text) < 50:
        raise HTTPException(422, "We could not find readable text in this file. Scanned images are not supported.")
    return text[:60000]
