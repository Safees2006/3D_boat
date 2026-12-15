<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Resources\Json\ResourceCollection;

class ApiResponse
{
    /**
     * Return a standardized success JSON response.
     */
    public static function success(
        mixed $data = null,
        string $message = 'OK',
        int $status = 200,
        array $meta = [],
    ): JsonResponse {
        $payload = [
            'success' => true,
            'message' => $message,
            'data' => $data instanceof JsonResource ? $data->resolve() : $data,
        ];

        if ($meta !== []) {
            $payload['meta'] = $meta;
        }

        return response()->json($payload, $status);
    }

    /**
     * Return a standardized 201 Created JSON response.
     */
    public static function created(mixed $data = null, string $message = 'Resource created.'): JsonResponse
    {
        return self::success($data, $message, 201);
    }

    /**
     * Return a standardized paginated JSON response for API collections.
     */
    public static function paginated(
        LengthAwarePaginator|ResourceCollection $paginator,
        string $message = 'OK',
    ): JsonResponse {
        $basePaginator = $paginator instanceof ResourceCollection
            ? $paginator->resource
            : $paginator;

        $items = $paginator instanceof ResourceCollection
            ? $paginator->resolve()
            : $paginator->items();

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $items,
            'meta' => [
                'current_page' => $basePaginator->currentPage(),
                'from' => $basePaginator->firstItem(),
                'last_page' => $basePaginator->lastPage(),
                'per_page' => $basePaginator->perPage(),
                'to' => $basePaginator->lastItem(),
                'total' => $basePaginator->total(),
            ],
            'links' => [
                'first' => $basePaginator->url(1),
                'last' => $basePaginator->url($basePaginator->lastPage()),
                'prev' => $basePaginator->previousPageUrl(),
                'next' => $basePaginator->nextPageUrl(),
            ],
        ], 200);
    }

    /**
     * Return a standardized error JSON response.
     */
    public static function error(
        string $message,
        int $status = 400,
        ?array $errors = null,
    ): JsonResponse {
        return response()->json([
            'success' => false,
            'message' => $message,
            'errors' => $errors,
        ], $status);
    }
}
