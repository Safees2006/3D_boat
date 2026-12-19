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

### `users` Single-Role Admin Architecture (`2026_12_15_080001_add_admin_fields_to_users_table.php` & `2026_12_15_090000_simplify_admin_role_and_remove_rbac_tables.php`)
- BoatCraft uses a single administrative role (`users.role = 'admin'`) vs customer accounts (`users.role = 'customer'`).
- `2026_12_15_090000_simplify_admin_role_and_remove_rbac_tables.php` safely added `users.role` (`string(32)`, default `'customer'`, indexed), migrated existing `super_admin` and `admin` users to `'admin'` (leaving `staff` users unpromoted as `'customer'`), dropped `users.role_id`, and dropped the obsolete `permission_user`, `permission_role`, `permissions`, and `roles` tables.
- Active columns on `users` for administration: `role` (`'admin'` | `'customer'`), `phone_number` (`string(30)` nullable), `is_active` (boolean default `true`, indexed), `last_login_at` (`dateTime` nullable).
- Initial Admin accounts are provisioned without hardcoded passwords via `AdminSeeder` (`BOATCRAFT_ADMIN_*` environment variables) or `php artisan boatcraft:create-admin`.

### `customization_requests` Workflow Extensions (`2026_12_15_080002_add_admin_workflow_columns_to_customization_requests_table.php`)
- Adds `assigned_to`, `reviewed_by`, `reviewed_at` (`dateTime`), `approved_by`, `approved_at` (`dateTime`), `rejected_by`, `rejected_at` (`dateTime`), `cancelled_by`, `cancelled_at` (`dateTime`), and index `cr_assigned_status_idx` (`['assigned_to', 'status']`)

### `customization_request_notes` (`2026_12_15_080003_create_customization_request_notes_table.php`)
- `id`, `customization_request_id` (FK `crn_request_fk`), `user_id` (nullable FK `crn_user_fk`), `content` (text), `is_edited` (boolean), `timestamps`, index `crn_req_created_idx`

### `customization_request_activity_logs` (`2026_12_15_080004_create_customization_request_activity_logs_table.php`)
- `id`, `customization_request_id` (FK `cral_request_fk`), `actor_user_id` (nullable FK `cral_actor_fk`), `event_type` (`string(64)`, indexed), `description` (`string(500)`), `metadata` (json nullable), `created_at` (`timestamp`), index `cral_req_created_idx`

### `notifications` (`2026_12_15_080005_create_notifications_table.php`)
- Standard Laravel UUID database notifications table (`id` UUID PK, `type`, `notifiable` morphs, `data` text, `read_at`, `timestamps`)

### Phase 07 Dynamic Boat & Design Management Extensions (`2026_12_15_100000`–`100700`)

- **`boat_categories.image_path`** (`2026_12_15_100000_add_image_path_to_boat_categories_table.php`): adds nullable `image_path` (`string`).
- **`boat_models.capacity` & `engine_compatibility`** (`2026_12_15_100100_add_capacity_and_engine_to_boat_models_table.php`): adds nullable `capacity` (`string(120)`) and `engine_compatibility` (`string(200)`).
- **`boat_model_assets` Management Columns** (`2026_12_15_100200_add_management_fields_to_boat_model_assets_table.php`): adds `uploaded_by` (nullable FK -> `users.id`, `nullOnDelete`), `file_size` (`unsignedBigInteger`), `orientation` (`json`), `scale` (`decimal(8,3)`, default `1.000`), `inspection_metadata` (`json` storing parsed glTF mesh count, material names, and `has_uv_map`), plus unique index `['boat_model_id', 'asset_version']`.
- **`boat_parts`** (`2026_12_15_100300_create_boat_parts_table.php`): `id`, `boat_model_asset_id` (FK -> `boat_model_assets.id`, `cascadeOnDelete`), `part_key` (`string(64)`), `display_name` (`string(120)`), `mesh_names` (`json`), `material_names` (`json` nullable), `default_color` (`string(16)`), `allow_custom_hex` (`boolean`, default `true`), `is_customizable` (`boolean`, default `true`), `sort_order`, `is_active`, timestamps; unique `['boat_model_asset_id', 'part_key']`.
- **`colors` & `boat_part_colors`** (`2026_12_15_100400_create_colors_and_boat_part_colors_tables.php`): global marine swatch catalog (`id`, `name`, `code` unique, `hex_code`, `description`, `sort_order`, `is_active`, timestamps) and per-part pivot (`boat_part_id` + `color_id` cascadeOnDelete, unique pair).
- **`design_patterns` & `boat_model_design_patterns`** (`2026_12_15_100500_create_design_patterns_and_compatibility_tables.php`): `id`, `name`, `code` unique, `description`, `preview_image_path`, `renderer_type` (`procedural` | `uv_mask`), `mask_image_path`, `renderer_config` (`json`), `primary_default_color`, `secondary_default_color`, `accent_default_color`, `customizable_channels` (`json`), `sort_order`, `is_active`, timestamps; compatibility pivot `boat_model_design_patterns` (`boat_model_id`, `design_pattern_id`, nullable `boat_model_asset_id`).
- **`stickers` & `boat_model_stickers`** (`2026_12_15_100600_create_stickers_and_compatibility_tables.php`): `id`, `name`, `code` unique, `category` (indexed), `image_path` (nullable), `default_scale` (`decimal(5,2)`), `default_rotation` (`integer`), `supports_color_customization` (`boolean`), `sort_order`, `is_active`, timestamps; compatibility pivot `boat_model_stickers` (`boat_model_id`, `sticker_id`, nullable `boat_model_asset_id`).
- **`boat_default_configurations`** (`2026_12_15_100700_create_boat_default_configurations_table.php`): `id`, `boat_model_id` (FK `cascadeOnDelete`), `boat_model_asset_id` (unique FK `cascadeOnDelete`), `configuration` (`json`), `default_camera_view` (`string(24)`, default `'perspective'`), `updated_by` (nullable FK -> `users.id`, `nullOnDelete`), timestamps.

### Pricing, Quotations & Manufacturing Orders *(Phase 08)*

- **`boat_pricing_rules`** (`2026_12_16_110000_create_boat_pricing_rules_table.php`): `id`, `boat_model_id` (nullable FK -> `boat_models.id`, `nullOnDelete`), `category` (`base_boat | body_color | interior_color | design_pattern | sticker | boat_name | custom_logo | other`), `name`, `code`, `description`, `charge_type` (`fixed | per_unit | manual`), `unit_price` (`decimal(12,2)` nullable — `null` preserves unconfigured state vs `is_free`), `currency` (`char(3)`, default `'LKR'`), `is_free` (`boolean`), `is_optional` (`boolean`), `is_active` (`boolean`), `sort_order`, `created_by`, `updated_by`, timestamps.
- **`quotations`** (`2026_12_16_110100_create_quotations_table.php`): `id`, `quotation_number` (unique `QT-YYYY-000001`), `customization_request_id` (FK `restrictOnDelete`), `customer_id` (FK `restrictOnDelete`), `user_id` (nullable FK `nullOnDelete`), `boat_model_id` (nullable FK `nullOnDelete`), `boat_model_asset_id` (nullable FK `nullOnDelete`), `model_version`, `schema_version`, `current_revision_number`, `status`, `currency`, `quotation_date`, `valid_until`, `estimated_completion_date`, `subtotal`, `discount_type`, `discount_value`, `discount_amount`, `tax_rate` (nullable `decimal(5,2)`), `tax_amount`, `grand_total`, `configuration` (`json`), `customer_snapshot` (`json`), `boat_snapshot` (`json`), `terms_and_conditions`, `customer_notes`, `private_notes`, `access_token_hash` (indexed), `issued_at`, `accepted_at`, `declined_at`, `expired_at`, `cancelled_at`, `converted_at`, `created_by`, `updated_by`, timestamps.
- **`quotation_items`** (`2026_12_16_110200_create_quotation_items_table.php`): `id`, `quotation_id` (FK `cascadeOnDelete`), `boat_pricing_rule_id` (nullable FK `nullOnDelete`), `item_category`, `description`, `quantity` (`decimal(10,2)`), `unit_rate` (`decimal(12,2)`), `amount` (`decimal(12,2)`), `is_free`, `sort_order`, timestamps.
- **`quotation_revisions`** (`2026_12_16_110300_create_quotation_revisions_table.php`): `id`, `quotation_id` (FK `cascadeOnDelete`), `revision_number`, `status`, `currency`, `quotation_date`, `valid_until`, `estimated_completion_date`, `subtotal`, `discount_type`, `discount_value`, `discount_amount`, `tax_rate`, `tax_amount`, `grand_total`, `items_snapshot` (`json`), `configuration` (`json`), `customer_snapshot` (`json`), `boat_snapshot` (`json`), `terms_and_conditions`, `customer_notes`, `revision_reason`, `is_superseded`, `created_by`, timestamps; unique `['quotation_id', 'revision_number']`.
- **`quotation_status_histories`** (`2026_12_16_110400_create_quotation_status_histories_table.php`): `id`, `quotation_id` (FK `cascadeOnDelete`), `revision_number`, `previous_status`, `new_status`, `actor_type`, `actor_id`, `remarks`, `created_at`.
- **`quotation_acceptances`** (`2026_12_16_110500_create_quotation_acceptances_table.php`): `id`, `quotation_id` (FK `cascadeOnDelete`), `quotation_revision_id` (FK `restrictOnDelete`), `revision_number`, `customer_id` (FK `restrictOnDelete`), `user_id`, `confirmed_configuration` (`boolean`), `confirmed_pricing` (`boolean`), `confirmed_terms` (`boolean`), `accepted_via` (`web | api`), `remarks`, `ip_address`, `user_agent`, `accepted_at`, timestamps.
- **`quotation_deliveries`** (`2026_12_16_110600_create_quotation_deliveries_table.php`): `id`, `quotation_id` (FK `cascadeOnDelete`), `revision_number`, `channel`, `recipient`, `delivery_status`, `portal_url_generated`, `sent_by`, `sent_at`, timestamps.
- **`orders`** (`2026_12_16_110700_create_orders_table.php`): `id`, `order_number` (unique `ORD-YYYY-000001`), `quotation_id` (unique FK `restrictOnDelete`), `quotation_revision_id` (FK `restrictOnDelete`), `customization_request_id` (FK `restrictOnDelete`), `customer_id` (FK `restrictOnDelete`), `user_id` (nullable FK `nullOnDelete`), `boat_model_id` (nullable FK `nullOnDelete`), `boat_model_asset_id` (nullable FK `nullOnDelete`), `model_version`, `schema_version`, `status`, `currency`, `order_date`, `estimated_production_start_date`, `actual_production_start_date`, `estimated_completion_date`, `actual_completion_date`, `delivery_date`, `subtotal`, `discount_type`, `discount_value`, `discount_amount`, `tax_rate`, `tax_amount`, `grand_total`, `configuration` (`json`), `customer_snapshot` (`json`), `boat_snapshot` (`json`), `terms_and_conditions`, `customer_notes`, `cancellation_reason`, `access_token_hash` (indexed), `confirmed_at`, `cancelled_at`, `delivered_at`, `created_by`, timestamps.
- **`order_items`** (`2026_12_16_110800_create_order_items_table.php`): `id`, `order_id` (FK `cascadeOnDelete`), `item_category`, `description`, `quantity` (`decimal(10,2)`), `unit_rate` (`decimal(12,2)`), `amount` (`decimal(12,2)`), `is_free`, `sort_order`, timestamps.
- **`order_status_histories` & `order_notes`** (`2026_12_16_110900_create_order_status_histories_and_notes_tables.php`): milestone timeline (`previous_status`, `new_status`, `customer_visible`, `changed_by`, `remarks`, `created_at`) and private admin notes (`user_id`, `content`, timestamps).

---

## 2. Phase 09 Mobile & Notifications Usage

- No new database tables were added in Phase 09. Notification records continue reusing Laravel's `notifications` table.

---

## 3. Private Yard Operations Schema Extensions (`2026_12_19_100000_extend_tables_for_private_yard_operations.php`)

Non-destructive additive extensions supporting office-based Saved Designs, Logo Library assets, Customer notes, and direct Saved-Design-to-Order creation while preserving all historical Phase 01–09 tables and records:

- **`customers`**: adds nullable `notes` (`text`) after `address`.
- **`boat_customization_drafts`** *(also serves Saved Designs `DES-YYYY-000001`)*:
  - `reference_number` (`string(32)`, nullable unique index, backfilled non-destructively for existing rows as `DES-{year}-{id}`)
  - `status` (`string(24)`, indexed, default `'draft'` — `draft | approved | ordered | archived`)
  - `notes` (`text`, nullable)
  - `preview_image_path` (`string`, nullable — persisted perspective preview path on `local` disk)
  - `created_by` (nullable FK -> `users.id`, `nullOnDelete`)
  - `updated_by` (nullable FK -> `users.id`, `nullOnDelete`)
  - `archived_at` (`timestamp`, nullable, indexed)
- **`customization_request_assets`**:
  - `display_name` (`string(120)`, nullable)
  - `is_library_logo` (`boolean`, indexed, default `false` — reusable Yard Logo Library assets never pruned)
  - `is_active` (`boolean`, indexed, default `true`)
  - `uploaded_by` (nullable FK -> `users.id`, `nullOnDelete`)
- **`orders`**:
  - Relaxes `quotation_id`, `quotation_revision_id`, and `customization_request_id` to `nullable` so manufacturing orders can also be created directly from Approved Saved Designs.
  - `boat_customization_draft_id` (nullable FK -> `boat_customization_drafts.id`, `nullOnDelete`)
  - `design_reference` (`string(32)`, nullable, indexed)
  - `preview_image_path` (`string`, nullable)
  - `advance_payment` (`decimal(12,2)`, default `0.00`)
  - `remaining_balance` (`decimal(12,2)`, default `0.00`)

## Schema Conventions

- Use explicit foreign key constraints (`constrained()`, `cascadeOnDelete()` or `restrictOnDelete()` as domain requires).
- Index foreign keys, filterable columns (`status`, `is_active`, `slug`), and sort columns.
- Monetary values are stored as `decimal(12, 2)` columns and always calculated on the backend via integer minor-unit arithmetic (`App\Support\Money`).
