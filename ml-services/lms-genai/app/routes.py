from fastapi import APIRouter, File, UploadFile, HTTPException
from pathlib import Path
import json

from app.services.ingestion_service import ingest_document, STORAGE_DIR as INGEST_STORAGE_DIR
from app.services.retrieval_service import retrieve_chunks
from app.services.generation_service import (
    generate_learning_structure,
    generate_lesson,
    generate_quiz,
)
from app.schemas.rag import (
    IngestionResponse,
    RetrievalRequest,
    RetrievalResponse,
    Chunk,
    LearningPathRequest,
    LearningPathResponse,
    LessonRequest,
    LessonResponse,
    QuizRequest,
    QuizResponse,
)

router = APIRouter(prefix="/api")

# -------------------- Ingestion --------------------
@router.post("/ingestion/upload", response_model=IngestionResponse)
async def upload_document(file: UploadFile = File(...)):
    content = await file.read()
    result = ingest_document(content, file.filename)
    return IngestionResponse(**result)

@router.get("/ingestion/{doc_id}", response_model=IngestionResponse)
def get_document(doc_id: str):
    path = INGEST_STORAGE_DIR / f"{doc_id}.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Document not found")
    data = json.loads(path.read_text())
    return IngestionResponse(
        doc_id=data["doc_id"], filename=data["filename"], chunks=len(data.get("chunks", []))
    )

# -------------------- Retrieval --------------------
@router.post("/retrieval/search", response_model=RetrievalResponse)
def search_chunks(req: RetrievalRequest):
    raw = retrieve_chunks(req.query, req.top_k)
    chunks = [Chunk(**c) for c in raw]
    return RetrievalResponse(results=chunks)

# -------------------- Generation --------------------
@router.post("/generation/learning-path", response_model=LearningPathResponse)
def generation_learning_path(req: LearningPathRequest):
    return generate_learning_structure(req)

@router.post("/generation/lesson", response_model=LessonResponse)
def generation_lesson(req: LessonRequest):
    return generate_lesson(req)

@router.post("/generation/quiz", response_model=QuizResponse)
def generation_quiz(req: QuizRequest):
    return generate_quiz(req)
