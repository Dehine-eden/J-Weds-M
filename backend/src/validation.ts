import crypto from 'node:crypto';

// #region Allowed Image Constants
export const ALLOWED_IMAGE_MIMES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const SAFE_FILENAME_CHARS = new Set<string>(
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-'.split('')
);
// #endregion

// #region Validation & Security Helpers
/**
 * Constant-time comparison of the guest passcode against the configured secret.
 * Hashes both values with SHA-256 first so length differences cannot leak timing.
 */
export function verifyPasscode(provided: string, expected: string): boolean {
  if (expected.length === 0) {
    return true;
  }
  const normalizedProvided = provided.trim();
  if (normalizedProvided.length === 0) {
    return false;
  }
  const providedDigest = crypto.createHash('sha256').update(normalizedProvided).digest();
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

function isAllowedTextChar(code: number, allowNewlines: boolean): boolean {
  if (code >= 32 && code !== 127) {
    return true;
  }
  return allowNewlines && (code === 10 || code === 13 || code === 9);
}

/**
 * Strips ASCII control characters (except newline/tab when multiline is enabled)
 * without relying on regular expressions.
 */
export function sanitizeText(raw: unknown, maxLength: number, allowNewlines: boolean): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  const chars: string[] = [];

  for (let i = 0; i < trimmed.length && chars.length < maxLength; i += 1) {
    if (isAllowedTextChar(trimmed.charCodeAt(i), allowNewlines)) {
      chars.push(trimmed[i]);
    }
  }
  return chars.join('').trim();
}

export type GuestAttendance = 'attending' | 'afar' | '';

/**
 * Normalizes optional guest attendance RSVP values against a strict allowlist.
 */
export function sanitizeAttendance(raw: unknown): GuestAttendance {
  if (typeof raw !== 'string') {
    return '';
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'attending' || normalized === 'afar') {
    return normalized;
  }
  return '';
}

/**
 * Clamps RSVP party size to 1..10 when attending in person, or 0 otherwise.
 */
export function sanitizePartySize(raw: unknown, attendance: GuestAttendance): number {
  if (attendance !== 'attending') {
    return 0;
  }
  const parsed = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return Math.min(10, Math.floor(parsed));
}

/**
 * Escapes HTML special characters for Telegram HTML parse_mode without regex.
 */
export function escapeTelegramHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * Produces a safe ASCII filename without regex or path traversal sequences.
 */
export function sanitizeFilename(rawName: string): string {
  const trimmed = rawName.trim();
  const out: string[] = [];

  for (let i = 0; i < trimmed.length && out.length < 64; i += 1) {
    const ch = trimmed[i];
    out.push(SAFE_FILENAME_CHARS.has(ch) ? ch : '_');
  }

  const cleaned = out.join('');
  if (cleaned.length === 0 || cleaned === '.' || cleaned === '..') {
    return `photo-${crypto.randomUUID()}.bin`;
  }
  return cleaned;
}

/**
 * Validates that an R2 object key belongs strictly to the submission prefix
 * and contains no directory traversal segments.
 */
export function isValidSubmissionObjectKey(key: unknown, submissionId: string): key is string {
  if (typeof key !== 'string' || key.length === 0 || key.length > 256) {
    return false;
  }
  const expectedPrefix = `uploads/${submissionId}/`;
  if (!key.startsWith(expectedPrefix)) {
    return false;
  }
  if (key.includes('..') || key.includes('\\')) {
    return false;
  }
  return true;
}

/**
 * Validates UUID v4 format length/characters without regex.
 */
export function isValidUuid(value: unknown): value is string {
  if (typeof value !== 'string' || value.length !== 36) {
    return false;
  }
  const hexChars = new Set('0123456789abcdefABCDEF'.split(''));
  const hyphenPositions = new Set([8, 13, 18, 23]);

  for (let i = 0; i < value.length; i += 1) {
    if (hyphenPositions.has(i)) {
      if (value[i] !== '-') return false;
    } else if (!hexChars.has(value[i])) {
      return false;
    }
  }
  return true;
}
// #endregion
