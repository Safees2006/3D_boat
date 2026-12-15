<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class IndexAdminBoatModelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActiveAdmin() ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:120'],
            'boat_category_id' => ['nullable', 'integer', 'exists:boat_categories,id'],
            'status' => ['nullable', 'string', 'in:active,inactive,published,draft,featured'],
            'sort_by' => ['nullable', 'string', 'in:id,name,model_number,sort_order,created_at,customization_requests_count'],
            'sort_dir' => ['nullable', 'string', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
