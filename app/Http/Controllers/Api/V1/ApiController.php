<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\ResourceCollection;

abstract class ApiController extends Controller
{
    /**
     * Default and maximum page size bounds for API collections.
     */
    protected const DEFAULT_PER_PAGE = 15;

    protected const MAX_PER_PAGE = 100;

    protected function resolvePerPage(Request $request, int $default = self::DEFAULT_PER_PAGE): int
    {
        $requested = $request->integer('per_page', $default);

        return max(1, min($requested, self::MAX_PER_PAGE));
    }

    protected function success(
        mixed $data = null,
        string $message = 'OK',
        int $status = 200,
        array $meta = [],
    ): JsonResponse {
        return ApiResponse::success($data, $message, $status, $meta);
    }

    protected function created(mixed $data = null, string $message = 'Resource created.'): JsonResponse
    {
        return ApiResponse::created($data, $message);
    }

    protected function paginated(
        LengthAwarePaginator|ResourceCollection $paginator,
        string $message = 'OK',
    ): JsonResponse {
        return ApiResponse::paginated($paginator, $message);
    }

    protected function error(
        string $message,
        int $status = 400,
        ?array $errors = null,
    ): JsonResponse {
        return ApiResponse::error($message, $status, $errors);
    }
}
