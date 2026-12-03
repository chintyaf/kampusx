<?php

namespace App\Http\Controllers\Api\LMS;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Models\LearningPath;
use App\Models\LmsOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EnrollmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $enrollments = Enrollment::with('learningPath:id,title,slug,thumbnail_url')
            ->where('user_id', $request->user()->id)
            ->orderByDesc('last_accessed_at')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => $enrollments,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'learning_path_id' => ['required', 'integer', 'exists:learning_paths,id'],
        ]);

        $path = LearningPath::where('status', 'published')
            ->findOrFail($validated['learning_path_id']);

        if ((int) ($path->price ?? 0) > 0) {
            $hasPaid = LmsOrder::where('user_id', $request->user()->id)
                ->where('learning_path_id', $path->id)
                ->where('status', 'paid')
                ->exists();

            if (!$hasPaid) {
                return response()->json([
                    'success'          => false,
                    'requires_payment' => true,
                    'price'            => (int) $path->price,
                    'message'          => 'Learning path ini berbayar. Silakan selesaikan pembayaran terlebih dahulu.',
                ], 402);
            }
        }

        $enrollment = Enrollment::firstOrCreate(
            [
                'user_id'          => $request->user()->id,
                'learning_path_id' => $path->id,
            ],
            [
                'status'           => 'active',
                'enrolled_at'      => now(),
                'last_accessed_at' => now(),
            ]
        );

        if (!$enrollment->wasRecentlyCreated) {
            $enrollment->update(['last_accessed_at' => now()]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Berhasil mendaftar pada learning path.',
            'data'    => $enrollment,
        ], $enrollment->wasRecentlyCreated ? 201 : 200);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $enrollment = Enrollment::where('user_id', $request->user()->id)
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data'    => $enrollment,
        ]);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $enrollment = Enrollment::where('user_id', $request->user()->id)
            ->findOrFail($id);

        $validated = $request->validate([
            'status' => ['sometimes', 'string', 'in:active,completed,dropped'],
        ]);

        $enrollment->update([
            ...$validated,
            'last_accessed_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'data'    => $enrollment,
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $enrollment = Enrollment::where('user_id', $request->user()->id)
            ->findOrFail($id);

        $enrollment->delete();

        return response()->json([
            'success' => true,
            'message' => 'Enrollment dihapus.',
        ]);
    }
}
