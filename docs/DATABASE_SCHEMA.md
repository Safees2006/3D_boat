# Database Schema — BoatCraft

## Database Configuration

- **Local / Development**: MySQL (`DB_CONNECTION=mysql`, `DB_DATABASE=boatcraft`, `127.0.0.1:3306`)
- **Automated Testing**: SQLite in-memory (`:memory:` via `phpunit.xml` with `RefreshDatabase`)

---

## 1. Current Migrated Tables (Phase 01)

Verified from `database/migrations/`:

### `users` (`0001_01_01_000000_create_users_table.php`)
- `id` (bigint PK)
- `name` (string)
- `email` (string, unique)
- `email_verified_at` (timestamp, nullable)
- `password` (string)
- `remember_token` (string, nullable)
- `created_at`, `updated_at` (timestamps)

### `password_reset_tokens` (`0001_01_01_000000_create_users_table.php`)
- `email` (string PK)
- `token` (string)
- `created_at` (timestamp, nullable)

### `sessions` (`0001_01_01_000000_create_users_table.php`)
- `id` (string PK)
- `user_id` (foreignId, nullable, indexed)
- `ip_address` (string 45, nullable)
- `user_agent` (text, nullable)
- `payload` (longText)
- `last_activity` (integer, indexed)

### `cache` & `cache_locks` (`0001_01_01_000001_create_cache_table.php`)
- Standard Laravel database cache and atomic lock tables.

### `jobs`, `job_batches`, `failed_jobs` (`0001_01_01_000002_create_jobs_table.php`)
- Standard Laravel database queue tables.

### `personal_access_tokens` (`2026_12_15_042721_create_personal_access_tokens_table.php`)
- `id` (bigint PK)
- `tokenable` (morphs: `tokenable_type`, `tokenable_id`)
- `name` (text)
- `token` (string 64, unique)
- `abilities` (text, nullable)
- `last_used_at` (timestamp, nullable)
- `expires_at` (timestamp, nullable, indexed)
- `created_at`, `updated_at` (timestamps)

### `boat_categories` (`2026_12_15_060000_create_boat_categories_table.php`)
- `id` (bigint PK)
- `name` (string)
- `slug` (string, unique)
- `description` (text, nullable)
- `sort_order` (unsignedInteger, default `0`)
- `is_active` (boolean, default `true`)
- `created_at`, `updated_at` (timestamps)
- Index: `['is_active', 'sort_order']`

### `boat_models` (`2026_12_15_060001_create_boat_models_table.php`)
- `id` (bigint PK)
- `boat_category_id` (foreignId -> `boat_categories.id`, `restrictOnDelete`)
- `name` (string)
- `slug` (string, unique)
- `model_number` (string, unique)
- `description` (text, nullable)
- `length` (`decimal(8,2)`, nullable)
- `width` (`decimal(8,2)`, nullable)
- `height` (`decimal(8,2)`, nullable)
- `measurement_unit` (`string(16)`, default `'m'`)
- `material` (string, nullable)
- `specifications` (json, nullable)
- `thumbnail_path` (string, nullable)
- `is_active` (boolean, default `true`)
- `is_published` (boolean, default `false`)
- `is_featured` (boolean, default `false`)
- `sort_order` (unsignedInteger, default `0`)
- `created_at`, `updated_at` (timestamps)
- Indexes: `['is_active', 'is_published', 'sort_order']`, `['is_featured', 'is_active', 'is_published']`

### `boat_model_images` (`2026_12_15_060002_create_boat_model_images_table.php`)
- `id` (bigint PK)
- `boat_model_id` (foreignId -> `boat_models.id`, `cascadeOnDelete`)
- `image_path` (string)
- `alt_text` (string, nullable)
- `is_primary` (boolean, default `false`)
- `sort_order` (unsignedInteger, default `0`)
- `created_at`, `updated_at` (timestamps)
- Index: `['boat_model_id', 'sort_order']`

### `boat_model_assets` (`2026_12_15_060003_create_boat_model_assets_table.php`)
- `id` (bigint PK)
- `boat_model_id` (foreignId -> `boat_models.id`, `cascadeOnDelete`)
- `asset_version` (`string(32)`)
- `glb_path` (string)
- `customization_schema` (json, nullable)
- `is_active` (boolean, default `true`)
- `notes` (text, nullable)
- `created_at`, `updated_at` (timestamps)
- Index: `['boat_model_id', 'is_active']`

### `customers` (`2026_12_15_070000_create_customers_table.php`)
- `id` (bigint PK)
- `user_id` (foreignId -> `users.id`, nullable, `nullOnDelete`)
- `full_name` (`string(120)`)
- `phone_number` (`string(30)`, indexed)
- `email` (`string(255)`, nullable, indexed)
- `address` (`text`, nullable)
- `created_at`, `updated_at` (timestamps)

### `boat_customization_drafts` (`2026_12_15_070001_create_boat_customization_drafts_table.php`)
- `id` (bigint PK)
- `user_id` (foreignId -> `users.id`, nullable, `nullOnDelete`)
- `customer_id` (foreignId -> `customers.id`, nullable, `nullOnDelete`)
- `boat_model_id` (foreignId -> `boat_models.id`, `restrictOnDelete`)
- `boat_model_asset_id` (foreignId -> `boat_model_assets.id`, `restrictOnDelete`)
- `title` (`string(120)`, nullable)
- `configuration` (json)
- `schema_version` (unsignedSmallInteger, default `2`)
- `model_version` (`string(32)`)
- `access_token_hash` (`string(64)`, nullable, indexed — SHA-256 hash of guest token)
- `expires_at` (`timestamp`, nullable, indexed)
- `created_at`, `updated_at` (timestamps)
- Indexes: `['user_id', 'updated_at']`, `['boat_model_id', 'updated_at']`

### `request_reference_counters` (`2026_12_15_070002_create_request_reference_counters_table.php`)
- `id` (bigint PK)
- `prefix` (`string(16)`, default `'BC'`)
- `year` (`unsignedSmallInteger`)
- `last_sequence` (`unsignedBigInteger`, default `0`)
- `created_at`, `updated_at` (timestamps)
- Unique: `['prefix', 'year']` (enables transactional `lockForUpdate()` sequential generation)

### `customization_requests` (`2026_12_15_070003_create_customization_requests_table.php`)
- `id` (bigint PK)
- `reference_number` (`string(32)`, unique — e.g. `BC-2026-000001`)
- `idempotency_key` (`string(100)`, nullable, unique)
- `customer_id` (foreignId -> `customers.id`, `restrictOnDelete`)
- `user_id` (foreignId -> `users.id`, nullable, `nullOnDelete`)
- `boat_model_id` (foreignId -> `boat_models.id`, `restrictOnDelete`)
- `boat_model_asset_id` (foreignId -> `boat_model_assets.id`, `restrictOnDelete`)
- `source_draft_id` (foreignId -> `boat_customization_drafts.id`, nullable, `nullOnDelete`)
- `model_version` (`string(32)`)
- `schema_version` (unsignedSmallInteger, default `2`)
- `configuration` (json — immutable submitted customization snapshot)
- `customer_snapshot` (json — `full_name`, `phone_number`, `email`, `address`)
- `boat_snapshot` (json — `name`, `slug`, `model_number`, dimensions, `material`, `category`)
- `additional_requirements` (`text`, nullable)
- `status` (`string(32)`, default `'submitted'`, indexed — `CustomizationRequestStatus` enum)
- `access_token_hash` (`string(64)`, nullable, indexed)
- `confirmed_at` (`dateTime`)
- `submitted_at` (`dateTime`, indexed)
- `created_at`, `updated_at` (timestamps)
- Indexes: `['user_id', 'submitted_at']`, `['status', 'submitted_at']`

### `customization_request_assets` (`2026_12_15_070004_create_customization_request_assets_table.php`)
- `id` (bigint PK)
- `uuid` (`uuid`, unique)
- `user_id` (foreignId -> `users.id`, nullable, `nullOnDelete`)
- `draft_id` (foreignId -> `boat_customization_drafts.id`, nullable, `nullOnDelete`)
- `customization_request_id` (foreignId -> `customization_requests.id`, nullable, `cascadeOnDelete`)
- `asset_type` (`string(32)` — `custom_logo` | `preview_image`)
- `storage_disk` (`string(32)`, default `'local'`)
- `storage_path` (string)
- `mime_type` (`string(64)`)
- `file_size` (unsignedBigInteger)
- `width` (`unsignedInteger`, nullable)
- `height` (`unsignedInteger`, nullable)
- `preview_angle` (`string(32)`, nullable — `perspective` | `front` | `back` | `left` | `right` | `top`)
- `access_token_hash` (`string(64)`, nullable, indexed)
- `expires_at` (`timestamp`, nullable, indexed)
- `created_at`, `updated_at` (timestamps)
- Indexes: `cra_request_type_idx` (`['customization_request_id', 'asset_type']`), `cra_draft_type_idx` (`['draft_id', 'asset_type']`)

### `customization_request_status_histories` (`2026_12_15_070005_create_customization_request_status_histories_table.php`)
- `id` (bigint PK)
- `customization_request_id` (foreignId -> `customization_requests.id`, `cascadeOnDelete`, FK `crsh_request_fk`)
- `previous_status` (`string(32)`, nullable)
- `new_status` (`string(32)`)
- `changed_by_user_id` (foreignId -> `users.id`, nullable, `nullOnDelete`, FK `crsh_changed_by_fk`)
- `remarks` (`text`, nullable)
- `created_at` (`timestamp`)
- Index: `['customization_request_id', 'created_at']` (`crsh_req_created_idx`)

---

## 2. Planned Domain Schema (Not Yet Migrated)

These tables will be designed and migrated incrementally in upcoming phases:

1. **Users & Roles**
   - `users.role` (enum/string: `customer`, `admin`, `staff`)
2. **Customizable Zones, Materials, Accessories & Quotations**
   - Extended PBR material/accessory compatibility tables and quotation/order tables for future Admin phases.

## Schema Conventions

- Use explicit foreign key constraints (`constrained()`, `cascadeOnDelete()` or `restrictOnDelete()` as domain requires).
- Index foreign keys, filterable columns (`status`, `is_active`, `slug`), and sort columns.
- Store monetary prices consistently (e.g., `decimal(12, 2)` or integer minor units — standardize in Phase 03 before first pricing table).
