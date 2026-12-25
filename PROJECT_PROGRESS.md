# Project Progress — Serendib Connect

| Feature Area | Status | Notes |
| --- | --- | --- |
| Neon PostgreSQL connection & idempotent schema | TESTED | Connected; preserved existing legacy tables; applied snake_case schema cleanly |
| Sri Lankan geography seed (9 provinces, 25 districts EN/SI/TA) | TESTED | Seeded 9 provinces, 25 districts, 8 public chatrooms, 0 fake users |
| Trilingual UI (English, Sinhala, Tamil) | IMPLEMENTED | Translation dictionaries and Noto Sans Sinhala/Tamil loaded |
| Auth (register 18+, login, logout, password change, deactivate, delete) | IMPLEMENTED | Scrypt password hashing + PostgreSQL hashed bearer sessions |
| Profile management & local photo upload | IMPLEMENTED | Magic-byte check, JPEG EXIF stripping, authorized `/api/photos/:id` |
| Discovery, filters, likes, mutual matches, unmatch, block | IMPLEMENTED | Normalized match pairs, rule-based shared signals |
| Private messaging (cursor polling, typing, delete, report) | IMPLEMENTED | Pauses polling when tab hidden; strict membership/block checks |
| Public chatrooms & interest-based groups | IMPLEMENTED | Slow mode, moderation, private group join approval |
| Random Chat (atomic PostgreSQL queue) | IMPLEMENTED | Uses `FOR UPDATE SKIP LOCKED`; honest waiting state |
| Admin console, reports, settings, audit logs | IMPLEMENTED | Includes one-time first-run claim form when no admin exists |
| Automated unit/E2E Playwright suite | NOT STARTED | Documented for isolated `TEST_DATABASE_URL` branch |
| Cloud object storage, email/SMS OTP, WebSockets, MFA | NOT STARTED | Explicitly deferred per specification |
