# Security, Privacy & Testing Summary

## Implemented Safeguards
- **Password Hashing**: Memory-hard Node `crypto.scryptSync` with 16-byte random salt and `crypto.timingSafeEqual` verification.
- **Sessions**: Opaque 256-bit bearer tokens stored hashed (SHA-256) in PostgreSQL `user_sessions`, held in JS memory only (never `localStorage` or `sessionStorage`).
- **Account & Role Enforcement**: Every protected route verifies active status (`SUSPENDED`, `BANNED`, `DEACTIVATED`, `DELETED` blocked server-side) and RBAC role permissions.
- **Adult Eligibility**: Server-side 18+ age verification on registration; exact date of birth never exposed in discovery or member profiles.
- **Photo Safety**: Magic-byte validation (`JPEG`/`PNG`/`WebP`), 5 MB size cap, JPEG EXIF/APP1 metadata stripping, UUID filenames, `path.resolve` confinement, and authorized streaming via `GET /api/photos/:id`.
- **SQL Safety**: Parameterized `$1, $2` queries everywhere via `pg`.
- **Rate Limiting**: Sliding-window limits on auth, messaging, group creation, and random chat matchmaking.
- **Audit Logging**: All sensitive admin actions record actor, target, action, and timestamp in `admin_audit_logs`.
- **Credential Rotation Reminder**: Rotate any Neon PostgreSQL password previously shared in chat before deploying publicly.

## Privacy & Sri Lankan Legal Review
- No caste collection; approximate province/district discovery only.
- Obtain qualified Sri Lankan legal review of the Privacy Policy, Terms of Service, and Community Guidelines against the Personal Data Protection Act (PDPA) and applicable online-safety legislation before public launch.
