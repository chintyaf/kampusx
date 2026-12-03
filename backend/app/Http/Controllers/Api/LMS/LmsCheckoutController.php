<?php

namespace App\Http\Controllers\Api\Lms;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Models\LearningPath;
use App\Models\LmsOrder;
use App\Models\PaymentTransaction;
use App\Services\Payment\DTO\PaymentRequestDTO;
use App\Services\Payment\Enums\PaymentStatus;
use App\Services\Payment\PaymentGatewayResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class LmsCheckoutController extends Controller
{
    public function __construct(private readonly PaymentGatewayResolver $resolver)
    {
    }

    /**
     * POST /api/lms/member/learning-paths/{id}/checkout
     * Memulai pembayaran untuk learning path berbayar (atau langsung enroll jika gratis).
     */
    public function checkout(Request $request, string $id): JsonResponse
    {
        $user = $request->user();
        $path = LearningPath::where('status', 'published')
            ->where(fn ($q) => is_numeric($id) ? $q->where('id', $id) : $q->where('slug', $id))
            ->first();

        if (!$path) {
            return response()->json([
                'success' => false,
                'message' => 'Learning path tidak ditemukan.',
            ], 404);
        }

        $alreadyEnrolled = Enrollment::where('user_id', $user->id)
            ->where('learning_path_id', $path->id)
            ->exists();

        if ($alreadyEnrolled) {
            return response()->json([
                'success'          => true,
                'already_enrolled' => true,
                'enrolled'         => true,
                'message'          => 'Anda sudah terdaftar pada learning path ini.',
            ]);
        }

        $price = (int) ($path->price ?? 0);

        if ($price <= 0) {
            $enrollment = Enrollment::create([
                'user_id'          => $user->id,
                'learning_path_id' => $path->id,
                'status'           => 'active',
                'enrolled_at'      => now(),
                'last_accessed_at' => now(),
            ]);

            return response()->json([
                'success'  => true,
                'is_free'  => true,
                'enrolled' => true,
                'message'  => 'Berhasil mendaftar pada learning path.',
                'data'     => $enrollment,
            ], 201);
        }

        // Jika sudah ada order paid sebelumnya, langsung aktifkan enrollment
        $paidOrder = LmsOrder::where('user_id', $user->id)
            ->where('learning_path_id', $path->id)
            ->where('status', 'paid')
            ->latest('id')
            ->first();

        if ($paidOrder) {
            $enrollment = Enrollment::firstOrCreate(
                ['user_id' => $user->id, 'learning_path_id' => $path->id],
                ['status' => 'active', 'enrolled_at' => now(), 'last_accessed_at' => now()]
            );

            return response()->json([
                'success'  => true,
                'enrolled' => true,
                'order_id' => $paidOrder->order_id,
                'message'  => 'Pembayaran sudah terverifikasi. Enrollment diaktifkan.',
                'data'     => $enrollment,
            ]);
        }

        // Gunakan ulang order pending yang belum kedaluwarsa jika ada
        $existingPending = LmsOrder::where('user_id', $user->id)
            ->where('learning_path_id', $path->id)
            ->where('status', 'pending')
            ->where(fn ($q) => $q->whereNull('expired_at')->orWhere('expired_at', '>', now()))
            ->latest('id')
            ->first();

        if ($existingPending && $existingPending->checkout_url) {
            return response()->json([
                'success'      => true,
                'enrolled'     => false,
                'order_id'     => $existingPending->order_id,
                'amount'       => $existingPending->amount,
                'checkout_url' => $existingPending->checkout_url,
                'expired_at'   => $existingPending->expired_at?->toIso8601String(),
                'message'      => 'Melanjutkan transaksi pembayaran yang masih aktif.',
            ]);
        }

        $holdMinutes = (int) config('payment.hold_minutes', 15);
        $expiredAt = now()->addMinutes($holdMinutes);
        $orderId = 'LMS-' . strtoupper(Str::random(8)) . '-' . time();
        $paymentMethod = $request->input('payment_method');

        $order = LmsOrder::create([
            'order_id'         => $orderId,
            'user_id'          => $user->id,
            'learning_path_id' => $path->id,
            'amount'           => $price,
            'status'           => 'pending',
            'payment_method'   => $paymentMethod,
            'expired_at'       => $expiredAt,
        ]);

        $useDuitku = !$request->boolean('use_simulator', false)
            && config('payment.default') === 'duitku'
            && !empty(config('payment.providers.duitku.merchant_code'))
            && !empty(config('payment.providers.duitku.api_key'));

        $frontendReturnUrl = rtrim(config('app.frontend_url', 'http://localhost:5173'), '/')
            . '/learner/learning-paths/' . $path->slug . '?order_id=' . $orderId;

        if ($useDuitku) {
            $environment = config('payment.mode', 'sandbox');
            $gateway = $this->resolver->resolve('duitku', $environment);
            $token = 'TKN-' . strtoupper(Str::random(16));

            $transaction = PaymentTransaction::create([
                'token'             => $token,
                'order_id'          => $orderId,
                'merchant_order_id' => $orderId,
                'provider'          => $gateway->getProviderName(),
                'environment'       => $environment,
                'merchant_code'     => method_exists($gateway, 'getMerchantCode') ? $gateway->getMerchantCode() : null,
                'payment_method'    => $paymentMethod,
                'amount'            => $price,
                'customer_name'     => $user->name,
                'customer_email'    => $user->email,
                'item_name'         => $path->title,
                'status'            => PaymentStatus::PENDING,
                'callback_url'      => config('payment.providers.duitku.callback_url'),
                'redirect_url'      => $frontendReturnUrl,
                'expired_at'        => $expiredAt,
            ]);

            $requestDTO = new PaymentRequestDTO(
                merchantOrderId: $orderId,
                amount: $price,
                itemName: Str::limit($path->title, 50),
                customerName: $user->name,
                customerEmail: $user->email,
                customerPhone: $user->phone ?? '08123456789',
                paymentMethod: $paymentMethod,
                expiryMinutes: $holdMinutes,
            );

            $responseDTO = $gateway->createPayment($requestDTO);

            if ($responseDTO->isSuccess && $responseDTO->checkoutUrl) {
                $transaction->update([
                    'provider_reference' => $responseDTO->providerReference,
                    'checkout_url'       => $responseDTO->checkoutUrl,
                    'raw_response'       => $responseDTO->rawResponse,
                ]);
                $order->update(['checkout_url' => $responseDTO->checkoutUrl]);

                return response()->json([
                    'success'      => true,
                    'enrolled'     => false,
                    'order_id'     => $orderId,
                    'amount'       => $price,
                    'checkout_url' => $responseDTO->checkoutUrl,
                    'expired_at'   => $expiredAt->toIso8601String(),
                ], 201);
            }

            $transaction->update([
                'status'       => PaymentStatus::FAILED,
                'raw_response' => $responseDTO->rawResponse,
            ]);
            $order->update(['status' => 'failed']);

            return response()->json([
                'success' => false,
                'message' => $responseDTO->errorMessage ?: 'Gagal membuat tagihan ke gateway pembayaran.',
            ], 502);
        }

        // Default fallback: Payment Simulator lokal (/payment/{token})
        $token = 'TKN-' . strtoupper(Str::random(16));
        $baseUrl = rtrim(config('app.payment_base_url') ?: url('/'), '/');
        $checkoutUrl = $baseUrl . '/payment/' . $token;

        PaymentTransaction::create([
            'token'             => $token,
            'order_id'          => $orderId,
            'merchant_order_id' => $orderId,
            'provider'          => 'simulator',
            'environment'       => 'sandbox',
            'payment_method'    => $paymentMethod ?: 'simulator',
            'amount'            => $price,
            'customer_name'     => $user->name,
            'customer_email'    => $user->email,
            'item_name'         => $path->title,
            'status'            => 'pending',
            'callback_url'      => url('/api/v1/payment/callback'),
            'redirect_url'      => $frontendReturnUrl,
            'checkout_url'      => $checkoutUrl,
            'expired_at'        => $expiredAt,
        ]);

        $order->update(['checkout_url' => $checkoutUrl]);

        return response()->json([
            'success'      => true,
            'enrolled'     => false,
            'order_id'     => $orderId,
            'amount'       => $price,
            'checkout_url' => $checkoutUrl,
            'expired_at'   => $expiredAt->toIso8601String(),
        ], 201);
    }

    /**
     * GET /api/lms/member/orders/{orderId}/status
     * Mengecek status pembayaran LMS dan mengaktifkan enrollment bila sudah lunas.
     */
    public function status(Request $request, string $orderId): JsonResponse
    {
        $user = $request->user();
        $order = LmsOrder::where('order_id', $orderId)->firstOrFail();

        if ($order->user_id !== $user->id && !in_array($user->role, ['admin'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki akses ke transaksi ini.',
            ], 403);
        }

        if ($order->status === 'pending') {
            $tx = $order->latestTransaction;

            if ($tx && $tx->status === 'success') {
                DB::transaction(function () use ($order, $tx) {
                    $order->update([
                        'status'  => 'paid',
                        'paid_at' => $tx->paid_at ?: now(),
                    ]);
                    Enrollment::firstOrCreate(
                        ['user_id' => $order->user_id, 'learning_path_id' => $order->learning_path_id],
                        ['status' => 'active', 'enrolled_at' => now(), 'last_accessed_at' => now()]
                    );
                });
                $order->refresh();
            } elseif ($tx && in_array($tx->status, ['failed', 'expired', 'cancelled'], true)) {
                $order->update(['status' => $tx->status]);
            } elseif ($order->expired_at && $order->expired_at->isPast()) {
                $order->update(['status' => 'expired']);
            }
        }

        $enrolled = Enrollment::where('user_id', $order->user_id)
            ->where('learning_path_id', $order->learning_path_id)
            ->exists();

        return response()->json([
            'success'      => true,
            'order_id'     => $order->order_id,
            'status'       => $order->status,
            'amount'       => $order->amount,
            'enrolled'     => $enrolled,
            'checkout_url' => $order->checkout_url,
            'paid_at'      => $order->paid_at?->toIso8601String(),
            'expired_at'   => $order->expired_at?->toIso8601String(),
        ]);
    }
}
