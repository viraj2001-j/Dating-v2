# Database Design — Serendib Connect

## Primary Database
Neon PostgreSQL (single source of truth). Existing legacy PascalCase tables (`User`, `Profile`, `ChatRoom`, etc.) detected during inspection were preserved untouched without dropping or resetting any data.

## Core Snake-Case Schema (`server/db/schema.sql`)
- **Geography**: `provinces` (9 Sri Lankan provinces, EN/SI/TA), `districts` (25 Sri Lankan districts, EN/SI/TA).
- **Identity & Sessions**: `users`, `user_sessions` (stores SHA-256 token hashes only), `user_presence`.
- **Profiles & Privacy**: `user_profiles` (no caste, no exact GPS, private DOB on `users`), `user_preferences`, `user_photos`.
- **Safety & Matching**: `user_blocks` (unique pair), `user_swipes` (unique swiper/target), `matches` (normalized `(user_low_id, user_high_id)` with `CHECK (user_low_id < user_high_id)` to prevent duplicate matches).
- **Messaging**: `conversations`, `conversation_participants`, `messages` (indexed by `(conversation_id, created_at, id)` for cursor polling).
- **Communities**: `chat_rooms`, `chat_room_members`, `chat_room_messages`, `groups`, `group_members`, `group_posts`.
- **Random Chat**: `random_chat_sessions`, `random_chat_queue` (partial unique index ensuring at most one `WAITING` row per user).
- **Admin & Moderation**: `notifications`, `user_reports`, `moderation_actions`, `admin_audit_logs`, `platform_settings`.

## Atomic Random Chat Matchmaking
`POST /api/random/join` uses:
```sql
SELECT q.id, q.user_id, q.preferred_language
FROM random_chat_queue q ...
ORDER BY q.created_at ASC
LIMIT 1
FOR UPDATE OF q SKIP LOCKED
```
This guarantees concurrent matchmaking requests can never pair the same waiting member with multiple people.

## Migration & Seed Commands
- Apply schema safely: `npm run db:migrate`
- Seed geography, rooms & settings: `npm run db:seed`
