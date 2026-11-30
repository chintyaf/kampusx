from pathlib import Path
import json
from typing import List, Dict

STORAGE_DIR = Path(__file__).resolve().parents[2] / "storage"

def retrieve_chunks(query: str, top_k: int = 5) -> List[Dict]:
    """Simple keyword search over stored JSON chunk files.
    Returns a list of dicts: {"doc_id", "chunk_index", "text"}.
    """
    results: List[Dict] = []
    if not STORAGE_DIR.exists():
        return results
    for file in STORAGE_DIR.glob("*.json"):
        data = json.loads(Path(file).read_text())
        doc_id = data.get("doc_id")
        chunks = data.get("chunks", [])
        for idx, text in enumerate(chunks):
            if query.lower() in text.lower():
                results.append({"doc_id": doc_id, "chunk_index": idx, "text": text})
    return results[:top_k]
