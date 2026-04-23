# Birrietopia

Birrietopia is an offline-first finance and business operations app for Ethiopian small businesses. It supports local-only operation for reliability in low-connectivity environments and can be upgraded to a Pro mode that adds Supabase-backed sync and cloud backup.

## Product Modes

### FREE Mode

- Storage: IndexedDB only
- Auth: not required
- Sync: disabled
- Primary provider: `LocalDataProvider`
- Best for: single-device, fully offline use

### PRO Mode

- Storage: IndexedDB local cache plus Supabase-backed remote persistence
- Auth: Supabase Auth
- Sync: queue-based background sync plus manual cloud backup
- Primary provider: `SupabaseDataProvider`
- Best for: cloud backup, account-based access, and multi-device expansion

## Architecture Overview

Birrietopia is organized around an offline-first data flow:

1. UI pages call `AppContext`
2. `AppContext` validates business rules and access rules
3. A `DataProvider` implementation persists data
4. IndexedDB remains the local source of truth for runtime UX
5. In Pro mode, the sync queue mirrors records to Supabase

Key files:

- `src/context/AppContext.tsx`: app state, mutations, totals, formatting, and runtime coordination
- `src/providers/DataProvider.ts`: provider contract
- `src/providers/createDataProvider.ts`: provider selection
- `src/providers/LocalDataProvider.ts`: free/offline implementation
- `src/providers/SupabaseDataProvider.ts`: pro/cloud implementation
- `src/sync/syncQueue.ts`: queued sync writes
- `src/services/cloudBackupService.ts`: manual backup snapshot export/upload

## DataProvider Abstraction

The provider abstraction keeps UI code simple and lets Birrietopia switch storage backends without changing page logic.

Current provider responsibilities:

- initialize seeded data
- save and soft-delete entities
- store app settings
- expose mode state
- run sync when applicable
- handle upgrade-to-pro and auth helpers

This design keeps the app lightweight while still leaving room for future SaaS growth.

## Supabase Data Model

The current logical business entities are:

- `profiles`
- `workspaces`
- `transactions`
- `wallets`
- `invoices`
- `inventory`
- `backups`

The current physical table mapping in `supabase/schema.sql` is:

| Logical entity | Current table |
| --- | --- |
| profiles | `profiles` |
| workspaces | `workspaces` |
| subscriptions | `subscriptions` |
| transactions | `orders` |
| wallets | `wallets` |
| invoices | `invoices` |
| inventory | `items` |
| customers / debtors | `customers` |
| debts | `debts` |
| budgets | `budgets` |
| goals | `goals` |
| backups | `backups` |
| sync events / reports | `sync_events` |

Common fields used across remote tables:

- `id`: primary key
- `workspace_id`: tenant isolation key
- `created_at`: creation timestamp
- `updated_at`: last update timestamp
- `deleted_at`: soft-delete timestamp for most business tables
- `payload`: JSON document used for entity data on generic tables

### Required Core Tables

#### `workspaces`

- Purpose: tenant root record
- Fields: `id`, `owner_id`, `name`, `created_at`, `updated_at`, `deleted_at`

#### `profiles`

- Purpose: authenticated user profile joined to a workspace
- Fields: `id`, `workspace_id`, `email`, `full_name`, `created_at`, `updated_at`, `deleted_at`

#### `wallets`

- Purpose: cash containers and balances
- Fields: `id`, `workspace_id`, `payload`, `created_at`, `updated_at`, `deleted_at`

#### `transactions`

- Current table: `orders`
- Purpose: income, expense, and transfer records
- Fields: `id`, `workspace_id`, `payload`, `created_at`, `updated_at`, `deleted_at`

#### `invoices`

- Purpose: invoice records and payment state
- Fields: `id`, `workspace_id`, `payload`, `created_at`, `updated_at`, `deleted_at`

#### `inventory`

- Current table: `items`
- Purpose: stock records and pricing data
- Fields: `id`, `workspace_id`, `name`, `payload`, `created_at`, `updated_at`, `deleted_at`

#### `backups`

- Purpose: manual full-device snapshots
- Fields: `id`, `workspace_id`, `device_id`, `snapshot`, `created_at`, `updated_at`

### Row Level Security

`supabase/schema.sql` enables RLS and workspace-membership policies. A user can only read and write rows for their own `workspace_id`.

## Environment Variables

Create a local `.env` file before running Pro mode:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_APP_MODE=FREE_MODE
VITE_ENABLE_SYNC=false
```

Variable purpose:

- `VITE_SUPABASE_URL`: Supabase project URL used by the client SDK
- `VITE_SUPABASE_ANON_KEY`: public client key used for auth and table access through RLS
- `VITE_APP_MODE`: deployment-level default mode hint. Recommended values are `FREE_MODE` or `PRO_MODE`
- `VITE_ENABLE_SYNC`: deployment-level sync toggle for controlled rollouts

Important note:

- Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are currently read directly by the codebase
- `VITE_APP_MODE` and `VITE_ENABLE_SYNC` should be treated as deployment conventions for now unless you wire them into runtime config
- Runtime mode is currently persisted client-side via `src/providers/modeConfig.ts`

## Manual Backup And Restore

### Backup Flow

1. Export a full IndexedDB snapshot from the device
2. If Pro mode is enabled and the user is signed in, upload the snapshot to Supabase `backups`
3. Keep the backup ID and timestamp for support or recovery

Current implementation references:

- `src/services/cloudBackupService.ts`
- `src/pages/Settings.tsx`

### Restore Flow

Restore is currently an operational procedure rather than a one-click UI flow.

Recommended restore procedure:

1. Download the snapshot JSON from Supabase `backups`
2. Clear or archive the current IndexedDB data for the target device
3. Reinsert snapshot collections into IndexedDB tables:
   - settings
   - wallets
   - transactions
   - diftarPeople
   - debts
   - goals
   - invoices
   - inventory
   - budgets
   - zReports
4. Rebuild the local cache by restarting the app
5. In Pro mode, run sync to push any restored local state upstream if needed

Operational guidance:

- Restore onto a clean browser profile when possible
- Do not merge partial snapshots into live data without reconciliation
- Verify wallet balances and invoice/debt status after restore

## Local Development

Install dependencies:

```bash
npm install
```

Start the local dev server:

```bash
npm run dev
```

Run checks:

```bash
npm run test
npm run lint
npm run build
```

## Deployment Steps

### 1. Prepare Environment

- set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for Pro deployments
- decide whether the deployment is Free-first or Pro-enabled
- keep the app HTTPS-only in production because it is a PWA

### 2. Configure Supabase

- create a Supabase project
- apply `supabase/schema.sql`
- verify RLS policies
- enable email/password and magic-link auth if Pro login is required
- verify `profiles`, `workspaces`, and `subscriptions` can be created during first sign-in

### 3. Build The App

```bash
npm run build
```

Output is generated in `dist/`.

### 4. Deploy Static Assets

Birrietopia can be deployed to any static host that supports SPA routing and PWA assets, for example:

- Vercel
- Netlify
- Cloudflare Pages
- Nginx or Apache static hosting

Deployment requirements:

- serve `dist/`
- route unknown paths to `index.html`
- preserve `manifest.webmanifest` and service worker files

### 5. PWA Checklist

- verify `manifest.webmanifest` is served correctly
- verify `sw.js` and Workbox assets are reachable
- test installability on Android Chrome and desktop Chrome
- test offline launch after first successful load

## Production Safety Notes

- Deletes are soft deletes in the data layer where supported, but they should still be treated as destructive
- Wallet, transaction, invoice, inventory, and debtor/customer deletions should always be confirmed in the UI
- Invoice deletion does not refund any wallet cash automatically
- Keep manual backups enabled before any maintenance, migration, or bulk cleanup

## Maintenance Checklist

- run `npm run test`, `npm run lint`, and `npm run build` before each release
- verify Supabase RLS after schema changes
- verify backup upload before enabling Pro for real users
- review chunk sizes when adding large reporting or export dependencies
- keep recovery steps documented for support staff
