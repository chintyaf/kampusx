<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('genai_llm_document_chunk', function (Blueprint $table) {
            $table->id();

            $table->string('doc_id', 100);
            $table->unsignedInteger('chunk_id');

            $table->string('title', 500)->nullable();
            $table->mediumText('chunk_text');
            $table->text('summary')->nullable();

            $table->json('pages')->nullable();
            $table->json('images')->nullable();
            $table->binary('embedding');

            $table->timestamps();

            // Satu chunk hanya boleh tercatat sekali dalam satu dokumen.
            $table->unique(
                ['doc_id', 'chunk_id'],
                'uq_doc_chunk'
            );

            $table->index('doc_id', 'idx_doc_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('genai_llm_document_chunk');
    }
};
