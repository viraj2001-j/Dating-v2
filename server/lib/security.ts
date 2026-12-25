import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads', 'profile-photos');

export function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_ROOT)) {
    fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  }
}

/**
 * Memory-hard password hashing using Node built-in crypto.scrypt
 * Format: scrypt$<saltHex>$<derivedHex>
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;
  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length, {
      N: 16384,
      r: 8,
      p: 1,
      maxmem: 64 * 1024 * 1024,
    });
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function createSessionToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function normalizeUserPair(idA: string, idB: string): [string, string] {
  return idA < idB ? [idA, idB] : [idB, idA];
}

export function calculateAge(dateOfBirth: string | Date): number {
  const dob = typeof dateOfBirth === 'string' ? new Date(dateOfBirth) : dateOfBirth;
  if (Number.isNaN(dob.getTime())) return 0;
  const today = new Date();
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const m = today.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < dob.getUTCDate())) {
    age--;
  }
  return age;
}

export function isAdult(dateOfBirth: string | Date): boolean {
  const age = calculateAge(dateOfBirth);
  return age >= 18 && age <= 115;
}

export function computeProfileCompletion(profile: {
  display_name?: string;
  gender?: string;
  bio?: string;
  relationship_intention?: string;
  languages?: string[];
  interests?: string[];
  country_code?: string;
  province_id?: number | null;
  district_id?: number | null;
  photo_count?: number;
}): { score: number; completed: boolean } {
  let score = 0;
  if (profile.display_name && profile.display_name.trim().length >= 2) score += 15;
  if (profile.gender && profile.gender.trim().length > 0) score += 10;
  if (profile.bio && profile.bio.trim().length >= 15) score += 15;
  if (profile.relationship_intention) score += 15;
  if (Array.isArray(profile.languages) && profile.languages.length > 0) score += 10;
  if (Array.isArray(profile.interests) && profile.interests.length >= 2) score += 15;
  if (profile.country_code && (profile.country_code !== 'LK' || profile.district_id || profile.province_id)) {
    score += 10;
  }
  if ((profile.photo_count ?? 0) > 0) score += 10;
  const completed =
    Boolean(profile.display_name && profile.display_name.trim().length >= 2) &&
    Boolean(profile.relationship_intention) &&
    Array.isArray(profile.languages) &&
    profile.languages.length > 0;
  return { score: Math.min(100, score), completed };
}

/**
 * Explainable, rule-based compatibility signals derived strictly from real profile data.
 * Never fabricates AI scores.
 */
export function buildSharedSignals(
  me: {
    languages: string[];
    interests: string[];
    relationship_intention: string;
    province_id: number | null;
    district_id: number | null;
    country_code: string;
  },
  other: {
    languages: string[];
    interests: string[];
    relationship_intention: string;
    province_id: number | null;
    district_id: number | null;
    country_code: string;
  }
): {
  sharedLanguages: string[];
  sharedInterests: string[];
  sameIntention: boolean;
  sameDistrict: boolean;
  sameProvince: boolean;
  sameCountry: boolean;
} {
  const myLangs = new Set((me.languages || []).map((x) => x.toLowerCase()));
  const sharedLanguages = (other.languages || []).filter((x) => myLangs.has(x.toLowerCase()));
  const myInterests = new Set((me.interests || []).map((x) => x.toLowerCase()));
  const sharedInterests = (other.interests || []).filter((x) => myInterests.has(x.toLowerCase()));
  return {
    sharedLanguages,
    sharedInterests,
    sameIntention:
      Boolean(me.relationship_intention) &&
      me.relationship_intention === other.relationship_intention,
    sameDistrict: Boolean(me.district_id && other.district_id && me.district_id === other.district_id),
    sameProvince: Boolean(me.province_id && other.province_id && me.province_id === other.province_id),
    sameCountry: Boolean(me.country_code && other.country_code && me.country_code === other.country_code),
  };
}

/**
 * Validate image magic bytes (never trust client MIME type or filename).
 */
export function detectImageType(buffer: Buffer): { mime: 'image/jpeg' | 'image/png' | 'image/webp'; ext: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

/**
 * Strip EXIF/APP1-APP15 metadata segments from JPEG buffers to protect member privacy (removes GPS/camera tags).
 */
export function stripJpegMetadata(input: Buffer): Buffer {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) return input;
  const chunks: Buffer[] = [input.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= input.length) {
    if (input[offset] !== 0xff) break;
    const marker = input[offset + 1];
    // Start of scan (image data) — keep the rest intact
    if (marker === 0xda) {
      chunks.push(input.subarray(offset));
      return Buffer.concat(chunks);
    }
    if (marker === 0xd9) {
      chunks.push(input.subarray(offset, offset + 2));
      return Buffer.concat(chunks);
    }
    const segLen = input.readUInt16BE(offset + 2);
    if (segLen < 2 || offset + 2 + segLen > input.length) break;
    // Drop APP1..APP15 (0xE1..0xEF, includes EXIF/XMP/IPTC) and COM (0xFE)
    const shouldStrip = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!shouldStrip) {
      chunks.push(input.subarray(offset, offset + 2 + segLen));
    }
    offset += 2 + segLen;
  }
  return input;
}

export function resolveSafeUploadPath(storageKey: string): string | null {
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(storageKey)) return null;
  ensureUploadsDir();
  const resolved = path.resolve(UPLOADS_ROOT, storageKey);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) return null;
  return resolved;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

// Lightweight sliding-window in-memory rate limiter
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  // Occasional cleanup
  if (rateBuckets.size > 5000) {
    for (const [k, list] of rateBuckets.entries()) {
      const fresh = list.filter((ts) => now - ts < 15 * 60_000);
      if (fresh.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, fresh);
    }
  }
  return true;
}

export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
