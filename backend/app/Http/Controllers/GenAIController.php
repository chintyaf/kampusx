<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Response;

class GenAIController extends Controller
{
    /**
     * Base URL of the FastAPI service (taken from .env -> ML_SERVICE_URL).
     */
    private string $baseUrl;

    public function __construct()
    {
        $this->baseUrl = rtrim(env('ML_SERVICE_URL', 'http://127.0.0.1:8001'), '/');
    }

    // -------------------- Ingestion --------------------
    public function uploadDocument(Request $request)
    {
        $request->validate([
            'file' => 'required|file|mimes:pdf',
        ]);

        $response = Http::attach(
            'file',
            file_get_contents($request->file('file')->getRealPath()),
            $request->file('file')->getClientOriginalName()
        )->post("{$this->baseUrl}/api/ingestion/upload");

        return $this->proxy($response);
    }

    public function getDocument(string $docId)
    {
        $response = Http::get("{$this->baseUrl}/api/ingestion/{$docId}");
        return $this->proxy($response);
    }

    // -------------------- Retrieval --------------------
    public function searchChunks(Request $request)
    {
        $payload = $request->validate([
            'query' => 'required|string',
            'top_k' => 'sometimes|integer|min:1|max:20',
        ]);
        $response = Http::post("{$this->baseUrl}/api/retrieval/search", $payload);
        return $this->proxy($response);
    }

    // -------------------- Generation --------------------
    public function generateLearningPath(Request $request)
    {
        $payload = $request->validate([
            'learning_id' => 'required|string',
            'title'       => 'sometimes|string',
        ]);
        $response = Http::post("{$this->baseUrl}/api/generation/learning-path", $payload);
        return $this->proxy($response);
    }

    public function generateLesson(Request $request)
    {
        $payload = $request->validate([
            'learning_id' => 'required|string',
            'module_id'   => 'required|string',
            'lesson_id'   => 'sometimes|string',
        ]);
        $response = Http::post("{$this->baseUrl}/api/generation/lesson", $payload);
        return $this->proxy($response);
    }

    public function generateQuiz(Request $request)
    {
        $payload = $request->validate([
            'learning_id'   => 'required|string',
            'module_id'     => 'required|string',
            'lesson_id'     => 'required|string',
            'num_questions' => 'sometimes|integer|min:1|max:20',
        ]);
        $response = Http::post("{$this->baseUrl}/api/generation/quiz", $payload);
        return $this->proxy($response);
    }

    /** Helper to forward status code and JSON body */
    private function proxy($response)
    {
        return response(
            $response->body(),
            $response->status()
        )->withHeaders($response->headers());
    }
}
