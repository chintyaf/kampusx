<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class LmsOrder extends Model
{
    protected $fillable = [
        'order_id',
        'user_id',
        'learning_path_id',
        'amount',
        'status',
        'payment_method',
        'checkout_url',
        'paid_at',
        'expired_at',
    ];

    protected $casts = [
        'amount'     => 'integer',
        'paid_at'    => 'datetime',
        'expired_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function learningPath(): BelongsTo
    {
        return $this->belongsTo(LearningPath::class, 'learning_path_id');
    }

    public function latestTransaction(): HasOne
    {
        return $this->hasOne(PaymentTransaction::class, 'order_id', 'order_id')->latestOfMany();
    }
}
