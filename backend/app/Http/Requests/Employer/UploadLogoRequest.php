<?php

declare(strict_types=1);

namespace App\Http\Requests\Employer;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

final class UploadLogoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // Raster images only: SVG can carry scripts. The type is checked from
            // file content, not the extension.
            // Note: File::image() must start the chain — it is a static factory,
            // so calling it after types()/max() would discard those constraints.
            'logo' => [
                'required',
                File::image()
                    ->types(['png', 'jpg', 'jpeg', 'webp'])
                    ->max(2 * 1024)
                    ->dimensions(
                        Rule::dimensions()->minWidth(64)->minHeight(64)->maxWidth(4000)->maxHeight(4000),
                    ),
            ],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'logo.dimensions' => 'The logo must be between 64 and 4000 pixels on each side.',
        ];
    }
}
