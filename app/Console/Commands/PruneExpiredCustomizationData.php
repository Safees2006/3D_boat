<?php

namespace App\Console\Commands;

use App\Models\BoatCustomizationDraft;
use App\Models\CustomizationRequestAsset;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class PruneExpiredCustomizationData extends Command
{
    protected $signature = 'boatcraft:prune-expired {--dry-run : Report counts without deleting rows or files}';

    protected $description = 'Prune expired customization drafts and unattached temporary customization assets';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $now = now();

        $expiredDraftsQuery = BoatCustomizationDraft::query()
            ->whereNull('created_by')
            ->whereDoesntHave('orders')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', $now);

        $draftsCount = (clone $expiredDraftsQuery)->count();
        if (! $dryRun && $draftsCount > 0) {
            $expiredDraftsQuery->delete();
        }

        $expiredAssetsQuery = CustomizationRequestAsset::query()
            ->whereNull('customization_request_id')
            ->whereNull('draft_id')
            ->where('is_library_logo', false)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', $now);

        $assetsCount = (clone $expiredAssetsQuery)->count();

        if (! $dryRun && $assetsCount > 0) {
            $expiredAssetsQuery->chunkById(100, function ($assets): void {
                foreach ($assets as $asset) {
                    $disk = $asset->storage_disk ?: config('boatcraft.asset_storage_disk', 'local');
                    if ($asset->storage_path !== '' && Storage::disk($disk)->exists($asset->storage_path)) {
                        Storage::disk($disk)->delete($asset->storage_path);
                    }
                    $asset->delete();
                }
            });
        }

        $prefix = $dryRun ? '[Dry Run] ' : '';
        $this->info("{$prefix}Pruned {$draftsCount} expired draft(s) and {$assetsCount} expired unattached asset(s).");

        return self::SUCCESS;
    }
}
