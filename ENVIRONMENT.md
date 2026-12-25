# Environment Setup — Serendib Connect

Never commit `.env.local` or paste live database credentials into source files or documentation.

## Required Variables
Configure these in `.env.local` (for local development) or your hosting platform secrets manager:

- `DATABASE_URL` — Neon pooled PostgreSQL connection string.
- `DIRECT_URL` — Neon direct PostgreSQL connection string (used for migrations).

## Optional Variables
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — Seed an initial `SUPER_ADMIN` automatically on boot/seed (minimum 10 characters with letters and numbers). If omitted, an inline first-run admin claim form is shown at **Admin** until claimed.
- `SESSION_SECRET` — Optional future signing key.
- `PORT` — Server port (defaults to `3000`).

## Common Commands
```bash
npm run db:migrate   # Apply idempotent schema.sql
npm run db:seed      # Seed Sri Lankan provinces, districts, chatrooms & settings
npm run dev          # Start Express + Vite dev server on port 3000
npm run lint         # TypeScript check
npm run build        # Production frontend bundle
```

## Storage Notice
Local filesystem profile photo uploads (`uploads/profile-photos/`) are intended for local development and are not persistent across ephemeral serverless deployments or multiple app instances. Swap `server/routes/profiles.ts` storage calls for object storage (e.g., S3/R2) before scaling horizontally.

## Deferred Services (Not Required in MVP)
No SMS OTP, email OTP, Redis, WebRTC calling, payment gateways, or paid AI APIs are required to run this application.
