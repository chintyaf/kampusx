<?php

namespace App\Http\Controllers\Api\Lms;

use App\Http\Controllers\Controller;
use App\Models\LmsBookmark;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class LmsBookmarkController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $bookmarks = LmsBookmark::where('user_id', $request->user()->id)
            ->latest()
            ->get(['id', 'bookmarkable_type', 'bookmarkable_id', 'created_at']);

        return response()->json([
            'success' => true,
            'data' => $bookmarks,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['required', 'string', Rule::in(['learning_path', 'module', 'lesson'])],
            'id'   => ['required', 'integer', 'min:1'],
        ]);

        $bookmark = LmsBookmark::firstOrCreate([
            'user_id'           => $request->user()->id,
            'bookmarkable_type' => $validated['type'],
            'bookmarkable_id'   => $validated['id'],
        ]);

        return response()->json([
            'success'       => true,
            'message'       => 'Bookmark berhasil disimpan.',
            'is_bookmarked' => true,
            'data'          => $bookmark,
        ], 201);
    }

    public function destroy(Request $request, string $type, int $id): JsonResponse
    {
        if (!in_array($type, ['learning_path', 'module', 'lesson'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Tipe bookmark tidak valid.',
            ], 422);
        }

        LmsBookmark::where('user_id', $request->user()->id)
            ->where('bookmarkable_type', $type)
            ->where('bookmarkable_id', $id)
            ->delete();

        return response()->json([
            'success'       => true,
            'message'       => 'Bookmark berhasil dihapus.',
            'is_bookmarked' => false,
        ]);
    }
}
