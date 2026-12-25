import type { NextFunction, Request, Response } from 'express';
import { query } from '../db/pool.ts';
import { hashSessionToken } from './security.ts';

export type UserRole =
  | 'USER'
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'MODERATOR'
  | 'SUPPORT'
  | 'VERIFICATION_REVIEWER';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  status: string;
  preferred_locale: 'en' | 'si' | 'ta';
  date_of_birth: string;
  display_name: string;
  session_id: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

const STAFF_ROLES: UserRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'MODERATOR',
  'SUPPORT',
  'VERIFICATION_REVIEWER',
];

export function isStaffRole(role: string): boolean {
  return STAFF_ROLES.includes(role as UserRole);
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies?.sc_session;
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}

export async function resolveSessionUser(req: Request): Promise<AuthUser | null> {
  const rawToken = extractToken(req);
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const result = await query<{
    session_id: string;
    user_id: string;
    email: string;
    role: UserRole;
    status: string;
    preferred_locale: 'en' | 'si' | 'ta';
    date_of_birth: string;
    display_name: string;
    suspended_until: string | null;
  }>(
    `SELECT
       s.id AS session_id,
       u.id AS user_id,
       u.email,
       u.role,
       u.status,
       u.preferred_locale,
       u.date_of_birth::text,
       u.suspended_until::text,
       COALESCE(p.display_name, '') AS display_name
     FROM user_sessions s
     INNER JOIN users u ON u.id = s.user_id
     LEFT JOIN user_profiles p ON p.user_id = u.id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );

  const row = result.rows[0];
  if (!row) return null;

  // Auto-lift expired temporary suspension
  let effectiveStatus = row.status;
  if (row.status === 'SUSPENDED' && row.suspended_until && new Date(row.suspended_until) <= new Date()) {
    await query(
      `UPDATE users SET status = 'ACTIVE', suspended_until = NULL, updated_at = NOW() WHERE id = $1`,
      [row.user_id]
    );
    effectiveStatus = 'ACTIVE';
  }

  return {
    id: row.user_id,
    email: row.email,
    role: row.role,
    status: effectiveStatus,
    preferred_locale: row.preferred_locale,
    date_of_birth: row.date_of_birth,
    display_name: row.display_name,
    session_id: row.session_id,
  };
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await resolveSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.status === 'BANNED') {
      res.status(403).json({ error: 'This account has been permanently banned.' });
      return;
    }
    if (user.status === 'SUSPENDED') {
      res.status(403).json({ error: 'This account is temporarily suspended.' });
      return;
    }
    if (user.status === 'DEACTIVATED' || user.status === 'DELETED') {
      res.status(403).json({ error: 'This account is no longer active.' });
      return;
    }
    req.user = user;

    // Best-effort heartbeat update (do not block response)
    query(
      `INSERT INTO user_presence (user_id, last_heartbeat_at, updated_at)
       VALUES ($1, NOW(), NOW())
       ON CONFLICT (user_id) DO UPDATE SET last_heartbeat_at = NOW(), updated_at = NOW()`,
      [user.id]
    ).catch(() => {});

    next();
  } catch (err) {
    console.error('[auth] Session check error:', (err as Error).message);
    res.status(500).json({ error: 'Unable to verify session.' });
  }
}

export function requireRoles(allowed: UserRole[]) {
  return async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
    await requireAuth(req, res, () => {
      if (!req.user || !allowed.includes(req.user.role)) {
        res.status(403).json({ error: 'Insufficient permissions.' });
        return;
      }
      next();
    });
  };
}
