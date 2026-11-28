<?php

namespace App\Observers;

use App\Models\LmsUserBadge;
use App\Models\LearningCompletion;
use Exception;

class BadgeObserver
{
    /**
     * Handle the LmsUserBadge "creating" event.
     * Ensure the related completion belongs to a module (i.e., module_id is not null).
     */
    public function creating(LmsUserBadge $badge)
    {
        if ($badge->completion_id) {
            $completion = LearningCompletion::find($badge->completion_id);
            if (!$completion) {
                throw new Exception('Completion not found for badge.');
            }
            if (is_null($completion->module_id)) {
                throw new Exception('Badge can only be awarded when a module is completed.');
            }
        }
    }
}
