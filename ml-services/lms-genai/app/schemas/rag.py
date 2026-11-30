from pydantic import BaseModel, Field
from typing import List, Optional

class IngestionResponse(BaseModel):
    doc_id: str = Field(..., description="Unique identifier for the uploaded document")
    filename: str = Field(..., description="Original filename")
    chunks: int = Field(..., description="Number of text chunks stored")

class RetrievalRequest(BaseModel):
    query: str = Field(..., description="Keyword query to search the stored chunks")
    top_k: int = Field(5, description="Number of top results to return")

class Chunk(BaseModel):
    doc_id: str
    chunk_index: int
    text: str

class RetrievalResponse(BaseModel):
    results: List[Chunk]

class LearningPathRequest(BaseModel):
    learning_id: str = Field(..., description="Identifier of the learning path to generate content for")
    title: Optional[str] = None

class LearningPathResponse(BaseModel):
    learning_id: str
    modules: List[dict]
    summary: str

class LessonRequest(BaseModel):
    learning_id: str
    module_id: str
    lesson_id: Optional[str] = None

class LessonResponse(BaseModel):
    lesson_id: str
    markdown: str
    summary: str

class QuizRequest(BaseModel):
    learning_id: str
    module_id: str
    lesson_id: str
    num_questions: int = 5

class QuizQuestion(BaseModel):
    question: str
    options: List[str]
    answer: str
    explanation: str

class QuizResponse(BaseModel):
    lesson_id: str
    questions: List[QuizQuestion]
