<?php

namespace App\Observers;

use App\Models\LmsUserCertificate;
use App\Models\LearningCompletion;
use Exception;

class CertificateObserver
{
    /**
     * Handle the LmsUserCertificate "creating" event.
     * Ensure the related completion belongs to a learning path and matches the given learning_path_id.
     */
    public function creating(LmsUserCertificate $certificate)
    {
        if (!$certificate->completion_id) {
            throw new Exception('Certificate must be linked to a learning completion.');
        }

        $completion = LearningCompletion::find($certificate->completion_id);
        if (!$completion) {
            throw new Exception('Learning completion not found for certificate.');
        }

        // The completion must be associated with a learning path.
        if (is_null($completion->learning_path_id)) {
            throw new Exception('Certificate can only be issued when a learning path is completed.');
        }

        // If the certificate explicitly stores learning_path_id, ensure it matches.
        if (!is_null($certificate->learning_path_id) && $certificate->learning_path_id != $completion->learning_path_id) {
            throw new Exception('Certificate learning_path_id does not match the completion\'s learning_path_id.');
        }
    }
}
