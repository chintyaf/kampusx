<?php

namespace App\Http\Controllers\Api\GenAI;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DocumentChunkController extends Controller
{
    /**
     * Menyimpan chunks dan embedding ke database.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'doc_id' => 'required|string|max:100',

            'chunks' => 'required|array|min:1',

            'chunks.*.chunk_id' => 'required|integer|min:0',
            'chunks.*.title' => 'nullable|string|max:500',
            'chunks.*.chunk_text' => 'required|string',
            'chunks.*.summary' => 'nullable|string',

            'chunks.*.pages' => 'nullable|array',
            'chunks.*.images' => 'nullable|array',

            'chunks.*.embedding' => 'required|string',
        ]);

        $now = now();
        $rows = [];

        foreach ($validated['chunks'] as $chunk) {

            // Decode Base64 menjadi binary float32.
            $embedding = base64_decode(
                $chunk['embedding'],
                true
            );

            if (
                $embedding === false ||
                strlen($embedding) === 0 ||
                strlen($embedding) % 4 !== 0
            ) {
                throw ValidationException::withMessages([
                    'chunks' => "Embedding chunk {$chunk['chunk_id']} tidak valid.",
                ]);
            }

            $rows[] = [
                'doc_id' => $validated['doc_id'],
                'chunk_id' => $chunk['chunk_id'],

                'title' => $chunk['title'] ?? null,
                'chunk_text' => $chunk['chunk_text'],
                'summary' => $chunk['summary'] ?? null,

                'pages' => isset($chunk['pages'])
                    ? json_encode($chunk['pages'])
                    : null,

                'images' => isset($chunk['images'])
                    ? json_encode($chunk['images'])
                    : null,

                'embedding' => $embedding,

                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        DB::transaction(function () use ($rows) {

            DB::table('genai_llm_document_chunk')->upsert(
                $rows,
                ['doc_id', 'chunk_id'],
                [
                    'title',
                    'chunk_text',
                    'summary',
                    'pages',
                    'images',
                    'embedding',
                    'updated_at',
                ]
            );

        });

        return response()->json([
            'success' => true,
            'message' => 'Chunks berhasil disimpan.',
            'doc_id' => $validated['doc_id'],
            'total_chunks' => count($rows),
        ], 201);
    }
}
