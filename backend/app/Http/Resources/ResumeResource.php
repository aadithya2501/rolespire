<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Resume;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A saved resume (file metadata only; the file is fetched via /download).
 *
 * @mixin Resume
 */
final class ResumeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'label' => $this->label,
            'original_name' => $this->original_name,
            'format' => $this->mime_type === 'application/pdf' ? 'PDF' : 'DOCX',
            'size_bytes' => $this->size_bytes,
            'is_default' => $this->is_default,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
