from typing import List, Dict
from ..schemas.rag import LearningPathRequest, LearningPathResponse, LessonRequest, LessonResponse, QuizRequest, QuizResponse


def generate_learning_structure(req: LearningPathRequest) -> LearningPathResponse:
    """Return a dummy learning path with a few modules and a summary."""
    modules = [
        {"module_id": f"mod-{i+1}", "title": f"Module {i+1}"}
        for i in range(3)
    ]
    summary = f"Generated learning path for '{req.title or 'Untitled'}' with {len(modules)} modules."
    return LearningPathResponse(
        learning_id=req.learning_id,
        modules=modules,
        summary=summary,
    )


def generate_lesson(req: LessonRequest) -> LessonResponse:
    """Return a dummy markdown lesson and summary."""
    lesson_id = req.lesson_id or f"lesson-{req.module_id}-1"
    markdown = f"# Lesson for module {req.module_id}\n\nThis is a placeholder lesson content."
    summary = "Brief summary of the lesson."
    return LessonResponse(
        lesson_id=lesson_id,
        markdown=markdown,
        summary=summary,
    )


def generate_quiz(req: QuizRequest) -> QuizResponse:
    """Return dummy multiple‑choice questions."""
    questions = []
    for i in range(req.num_questions):
        q = {
            "question": f"Sample question {i+1} for lesson {req.lesson_id}",
            "options": ["A", "B", "C", "D"],
            "answer": "A",
            "explanation": "Explanation for why A is correct.",
        }
        questions.append(q)
    return QuizResponse(
        lesson_id=req.lesson_id,
        questions=questions,
    )
