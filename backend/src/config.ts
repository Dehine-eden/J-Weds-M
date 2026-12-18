import dotenv from 'dotenv';

dotenv.config();

// #region Configuration Types
export interface AppConfig {
  port: number;
  host: string;
  allowedOrigin: string;
  telegramApiBaseUrl: string;
  telegramBotToken: string;
  telegramChatId: string;
  eventPasscode: string;
  r2Endpoint: string;
  r2Region: string;
  r2Bucket: string;
  r2ForcePathStyle: boolean;
  r2AccessKeyId: string;
  r2SecretAccessKey: string;
  maxFileSizeBytes: number;
  maxFilesPerSubmission: number;
  presignTtlSeconds: number;
}
// #endregion

// #region Configuration Helpers
function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim() ?? '';
  if (value.length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function stripTrailingSlashes(value: string): string {
  let result = value;
  while (result.endsWith('/')) {
    result = result.slice(0, -1);
  }
  return result;
}

function validateUrlEnv(name: string): string {
  const raw = readRequiredEnv(name);
  const parsed = new URL(raw);
  return stripTrailingSlashes(parsed.toString());
}

function parseForcePathStyle(raw: string | undefined, endpoint: string): boolean {
  const normalized = raw?.trim().toLowerCase() ?? '';
  if (normalized === 'true') {
    return true;
  }
  if (normalized === 'false') {
    return false;
  }
  return endpoint.toLowerCase().includes('.backblazeb2.com');
}

/**
 * Loads and validates all runtime configuration from environment variables.
 * Fails fast on boot if Telegram or S3-compatible storage credentials are missing.
 */
export function loadConfig(): AppConfig {
  const maxMb = parsePositiveInt(process.env.MAX_FILE_SIZE_MB, 45);
  const clampedMaxMb = Math.min(maxMb, 48);
  const r2Endpoint = validateUrlEnv('R2_ENDPOINT');

  return {
    port: parsePositiveInt(process.env.PORT, 8080),
    host: process.env.HOST?.trim() || '0.0.0.0',
    allowedOrigin: process.env.ALLOWED_ORIGIN?.trim() || '',
    telegramApiBaseUrl: validateUrlEnv('TELEGRAM_API_BASE_URL'),
    telegramBotToken: readRequiredEnv('TELEGRAM_BOT_TOKEN'),
    telegramChatId: readRequiredEnv('TELEGRAM_CHAT_ID'),
    eventPasscode: process.env.EVENT_PASSCODE?.trim() || '',
    r2Endpoint,
    r2Region: process.env.R2_REGION?.trim() || 'auto',
    r2Bucket: readRequiredEnv('R2_BUCKET'),
    r2ForcePathStyle: parseForcePathStyle(process.env.R2_FORCE_PATH_STYLE, r2Endpoint),
    r2AccessKeyId: readRequiredEnv('R2_ACCESS_KEY_ID'),
    r2SecretAccessKey: readRequiredEnv('R2_SECRET_ACCESS_KEY'),
    maxFileSizeBytes: clampedMaxMb * 1024 * 1024,
    maxFilesPerSubmission: Math.min(parsePositiveInt(process.env.MAX_FILES_PER_SUBMISSION, 10), 10),
    presignTtlSeconds: parsePositiveInt(process.env.PRESIGN_TTL_SECONDS, 600),
  };
}
// #endregion
