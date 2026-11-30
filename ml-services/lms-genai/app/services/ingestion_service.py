import os
import uuid
from pathlib import Path
from typing import List, Dict

import fitz  # PyMuPDF

STORAGE_DIR = Path(__file__).resolve().parents[2] / "storage"
STORAGE_DIR.mkdir(parents=True, exist_ok=True)


def _save_chunks(doc_id: str, filename: str, chunks: List[str]) -> Dict:
    """Persist chunks for a document as a JSON file.
    Returns a summary dict.
    """
    data = {
        "doc_id": doc_id,
        "filename": filename,
        "chunks": chunks,
    }
    out_path = STORAGE_DIR / f"{doc_id}.json"
    out_path.write_text(str(data))  # simple string representation for the prototype
    return {"doc_id": doc_id, "filename": filename, "chunks": len(chunks)}


def _split_text(text: str, max_len: int = 500) -> List[str]:
    """Very naive chunker: split on whitespace keeping chunks <= max_len.
    """
    words = text.split()
    chunks: List[str] = []
    current = []
    cur_len = 0
    for w in words:
        if cur_len + len(w) + 1 > max_len:
            chunks.append(" ".join(current))
            current = [w]
            cur_len = len(w)
        else:
            current.append(w)
            cur_len += len(w) + 1
    if current:
        chunks.append(" ".join(current))
    return chunks


def ingest_document(file_bytes: bytes, filename: str) -> Dict:
    """Extract text from a PDF, split into chunks, and store.
    Returns a small summary dict used for the API response.
    """
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    full_text = "\n".join(page.get_text() for page in doc)
    chunks = _split_text(full_text)
    doc_id = str(uuid.uuid4())
    return _save_chunks(doc_id, filename, chunks)
