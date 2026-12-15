<?php

namespace App\Http\Controllers\Api\V1;

use Illuminate\Http\JsonResponse;

class HealthController extends ApiController
{
    /**
     * Return API readiness and version metadata.
     */
    public function __invoke(): JsonResponse
    {
        return $this->success([
            'status' => 'healthy',
            'app' => config('app.name'),
            'api_version' => 'v1',
            'timestamp' => now()->toIso8601String(),
        ], 'BoatCraft API v1 is operational.');
    }
}
