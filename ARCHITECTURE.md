# Architecture — Serendib Connect

## Runtime Architecture
Because this workspace runs Vite + Express on port 3000, Serendib Connect is implemented as a full-stack TypeScript application:
- **Frontend**: React 19, Vite, Tailwind CSS v4, React Hook Form, Zod, Lucide icons (`src/`).
- **Backend**: Express server (`server.ts`) mounting Vite middleware in development and serving compiled `dist/` assets in production, with modular REST routers under `server/routes/`.
- **Database**: Neon PostgreSQL (`server/db/pool.ts`) using parameterized SQL queries via `pg` Pool, transactions, and idempotent schema migrations (`server/db/schema.sql`).

## Feature Boundaries
- `server/routes/auth.ts`: Registration (18+ server check), login, session management, password change, account deactivation/deletion, geography metadata.
- `server/routes/profiles.ts`: Profile editing, preferences, local photo uploads with magic-byte verification & JPEG EXIF stripping, authorized image serving.
- `server/routes/discovery.ts`: Filtered SQL discovery, transactional Like/Pass, normalized-pair mutual match creation, unmatch, and blocking.
- `server/routes/messaging.ts`: Private match conversations with cursor-based polling, read receipts, typing timestamps, soft delete.
- `server/routes/communities.ts`: Public chatrooms (slow mode, mute/ban/mod removal) and public/private interest groups with join approval.
- `server/routes/randomChat.ts`: Atomic PostgreSQL matchmaking queue using `SELECT ... FOR UPDATE SKIP LOCKED`.
- `server/routes/adminAndSafety.ts`: Notifications, reports, one-time first-run admin setup claim, RBAC overview, member moderation, settings, and audit logs.

## Real-Time Strategy (MVP)
No WebSockets, Redis, or external push providers are used in this phase:
- Private messaging and public chatrooms use controlled cursor-based HTTP polling (`?after=<timestamp>`) that pauses when `document.hidden` is true.
- Presence uses PostgreSQL heartbeat timestamps updated on authenticated requests (3-minute active threshold).
- Random Chat matchmaking runs directly inside PostgreSQL transactions.
