import crypto from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { fileTypeFromBuffer } from 'file-type';
import type { AppConfig } from './config.js';
import { ALLOWED_IMAGE_MIMES, sanitizeFilename, type GuestAttendance } from './validation.js';

// #region R2 Types
export interface PresignFileRequest {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface PresignedUploadItem {
  objectKey: string;
  uploadUrl: string;
  contentType: string;
  originalName: string;
  proxyToken: string;
  proxyExpiresAt: number;
}

export interface VerifiedR2File {
  objectKey: string;
  originalName: string;
  detectedMime: string;
  sizeBytes: number;
}

export interface WishBackupRecord {
  submissionId: string;
  guestName: string;
  wishMessage: string;
  attendance?: GuestAttendance;
  source: string;
  createdAt: string;
  files: VerifiedR2File[];
}

export interface RsvpBackupRecord {
  rsvpId: string;
  guestName: string;
  attendance: Exclude<GuestAttendance, ''>;
  partySize: number;
  source: string;
  updatedAt: string;
}

export interface AttendingSummary {
  attendingGuestCount: number;
  attendingPartyResponses: number;
  afarResponses: number;
}

export interface PublicWishEntry {
  submissionId: string;
  guestName: string;
  wishMessage: string;
  attendance?: GuestAttendance;
  createdAt: string;
  photoCount: number;
}

export interface PaginatedWishesResult {
  items: PublicWishEntry[];
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
}
// #endregion

// #region R2 Client & Presign Helpers
export function createR2Client(config: AppConfig): S3Client {
  return new S3Client({
    region: config.r2Region,
    endpoint: config.r2Endpoint,
    forcePathStyle: config.r2ForcePathStyle,
    // Prevent AWS SDK v3 from embedding CRC32 checksum query params on presigned browser PUT URLs.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: config.r2AccessKeyId,
      secretAccessKey: config.r2SecretAccessKey,
    },
  });
}

function buildProxyHmacKey(config: AppConfig): string {
  return crypto
    .createHash('sha256')
    .update(`${config.r2SecretAccessKey}:${config.telegramBotToken}`)
    .digest('hex');
}

export function signProxyUploadToken(
  config: AppConfig,
  objectKey: string,
  contentType: string,
  expiresAt: number
): string {
  const payload = `${objectKey}|${contentType}|${expiresAt}`;
  return crypto.createHmac('sha256', buildProxyHmacKey(config)).update(payload).digest('hex');
}

export function verifyProxyUploadToken(
  config: AppConfig,
  objectKey: string,
  contentType: string,
  expiresAt: number,
  providedToken: string
): boolean {
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt || providedToken.length !== 64) {
    return false;
  }
  const expected = signProxyUploadToken(config, objectKey, contentType, expiresAt);
  try {
    return crypto.timingSafeEqual(Buffer.from(providedToken, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

export async function uploadBufferToR2(
  client: S3Client,
  config: AppConfig,
  objectKey: string,
  contentType: string,
  body: Buffer
): Promise<void> {
  await client.send(
    new PutObjectCommand({
      Bucket: config.r2Bucket,
      Key: objectKey,
      ContentType: contentType,
      Body: body,
    })
  );
}

/**
 * Generates short-lived presigned PUT URLs (plus signed backend relay fallback tokens)
 * so guest browsers upload original high-resolution photos straight into storage or via relay.
 */
export async function createPresignedUploadBatch(
  client: S3Client,
  config: AppConfig,
  files: PresignFileRequest[]
): Promise<{ submissionId: string; uploads: PresignedUploadItem[] }> {
  const submissionId = crypto.randomUUID();
  const uploads: PresignedUploadItem[] = [];
  const proxyExpiresAt = Date.now() + config.presignTtlSeconds * 1000;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const safeName = sanitizeFilename(file.fileName);
    const objectKey = `uploads/${submissionId}/${i + 1}-${crypto.randomUUID()}-${safeName}`;
    const command = new PutObjectCommand({
      Bucket: config.r2Bucket,
      Key: objectKey,
      ContentType: file.contentType,
    });
    const uploadUrl = await getSignedUrl(client, command, {
      expiresIn: config.presignTtlSeconds,
    });
    const proxyToken = signProxyUploadToken(config, objectKey, file.contentType, proxyExpiresAt);

    uploads.push({
      objectKey,
      uploadUrl,
      contentType: file.contentType,
      originalName: safeName,
      proxyToken,
      proxyExpiresAt,
    });
  }

  return { submissionId, uploads };
}
// #endregion

// #region R2 Verification, Streaming & Backup
async function readFirstBytes(
  client: S3Client,
  bucket: string,
  objectKey: string
): Promise<Uint8Array> {
  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Range: 'bytes=0-4095',
    })
  );
  if (!response.Body) {
    throw new Error(`Empty object body for ${objectKey}`);
  }
  return response.Body.transformToByteArray();
}

/**
 * Verifies object size and magic bytes directly from R2 before forwarding to Telegram.
 * Deletes rejected objects from R2 immediately so invalid files are never retained.
 */
export async function verifyR2UploadedFile(
  client: S3Client,
  config: AppConfig,
  objectKey: string,
  originalName: string
): Promise<VerifiedR2File> {
  const head = await client.send(
    new HeadObjectCommand({
      Bucket: config.r2Bucket,
      Key: objectKey,
    })
  );

  const sizeBytes = head.ContentLength ?? 0;
  if (sizeBytes <= 0 || sizeBytes > config.maxFileSizeBytes) {
    await deleteR2ObjectQuietly(client, config.r2Bucket, objectKey);
    throw new Error(`File ${originalName} exceeds allowed size bounds.`);
  }

  const headerBytes = await readFirstBytes(client, config.r2Bucket, objectKey);
  const detected = await fileTypeFromBuffer(headerBytes);
  if (!detected || !ALLOWED_IMAGE_MIMES.has(detected.mime)) {
    await deleteR2ObjectQuietly(client, config.r2Bucket, objectKey);
    throw new Error(`File ${originalName} is not a supported image format.`);
  }

  return {
    objectKey,
    originalName: sanitizeFilename(originalName),
    detectedMime: detected.mime,
    sizeBytes,
  };
}

async function deleteR2ObjectQuietly(
  client: S3Client,
  bucket: string,
  objectKey: string
): Promise<void> {
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey }));
  } catch {
    // Best-effort cleanup for rejected uploads
  }
}

export async function downloadR2ObjectBuffer(
  client: S3Client,
  bucket: string,
  objectKey: string
): Promise<Uint8Array> {
  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: objectKey,
    })
  );
  if (!response.Body) {
    throw new Error(`Missing R2 body for ${objectKey}`);
  }
  return response.Body.transformToByteArray();
}

/**
 * Persists a durable JSON record of the guest wish + file metadata in R2.
 */
export async function saveWishBackupJson(
  client: S3Client,
  bucket: string,
  record: WishBackupRecord
): Promise<void> {
  const key = `wishes/${record.submissionId}.json`;
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: JSON.stringify(record, null, 2),
      ContentType: 'application/json',
    })
  );
  invalidatePublicWishesCache();
}

let cachedWishKeys: { expiresAt: number; keys: string[] } | null = null;
const wishEntryCache = new Map<string, PublicWishEntry>();
const WISH_CACHE_TTL_MS = 15_000;
const MAX_ENTRY_CACHE_SIZE = 300;

export function invalidatePublicWishesCache(): void {
  cachedWishKeys = null;
}

async function readSinglePublicWish(
  client: S3Client,
  bucket: string,
  key: string
): Promise<PublicWishEntry | null> {
  const cached = wishEntryCache.get(key);
  if (cached) {
    return cached;
  }

  try {
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!res.Body) {
      return null;
    }
    const text = await res.Body.transformToString();
    const parsed = JSON.parse(text) as Partial<WishBackupRecord>;
    if (!parsed.submissionId || !parsed.guestName) {
      return null;
    }
    const entry: PublicWishEntry = {
      submissionId: parsed.submissionId,
      guestName: parsed.guestName,
      wishMessage: typeof parsed.wishMessage === 'string' ? parsed.wishMessage : '',
      attendance: parsed.attendance === 'attending' || parsed.attendance === 'afar' ? parsed.attendance : '',
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : '',
      photoCount: Array.isArray(parsed.files) ? parsed.files.length : 0,
    };
    if (wishEntryCache.size >= MAX_ENTRY_CACHE_SIZE) {
      wishEntryCache.clear();
    }
    wishEntryCache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

async function getSortedWishKeys(client: S3Client, bucket: string): Promise<string[]> {
  if (cachedWishKeys && Date.now() < cachedWishKeys.expiresAt) {
    return cachedWishKeys.keys;
  }

  const listRes = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: 'wishes/',
      MaxKeys: 1000,
    })
  );

  const keys = (listRes.Contents ?? [])
    .filter((obj) => typeof obj.Key === 'string' && obj.Key.endsWith('.json'))
    .sort((a, b) => (b.LastModified?.getTime() ?? 0) - (a.LastModified?.getTime() ?? 0))
    .map((obj) => obj.Key as string);

  cachedWishKeys = { expiresAt: Date.now() + WISH_CACHE_TTL_MS, keys };
  return keys;
}

/**
 * Returns server-side paginated guestbook wishes from S3/B2 JSON records,
 * reading only the requested page slice and caching immutable entries.
 */
export async function listPaginatedPublicWishes(
  client: S3Client,
  bucket: string,
  requestedPage: number,
  requestedLimit: number
): Promise<PaginatedWishesResult> {
  const limit = Math.min(20, Math.max(1, requestedLimit));
  const sortedKeys = await getSortedWishKeys(client, bucket);
  const totalCount = sortedKeys.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const start = (page - 1) * limit;
  const pageKeys = sortedKeys.slice(start, start + limit);

  const loaded = await Promise.all(
    pageKeys.map((key) => readSinglePublicWish(client, bucket, key))
  );
  const items = loaded.filter((entry): entry is PublicWishEntry => entry !== null);

  return { items, page, limit, totalCount, totalPages };
}

let cachedRsvpKeys: { expiresAt: number; keys: string[] } | null = null;
const rsvpEntryCache = new Map<string, RsvpBackupRecord>();

async function readSingleRsvp(
  client: S3Client,
  bucket: string,
  key: string
): Promise<RsvpBackupRecord | null> {
  const cached = rsvpEntryCache.get(key);
  if (cached) {
    return cached;
  }
  try {
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!res.Body) {
      return null;
    }
    const parsed = JSON.parse(await res.Body.transformToString()) as Partial<RsvpBackupRecord>;
    if (!parsed.rsvpId || !parsed.guestName || (parsed.attendance !== 'attending' && parsed.attendance !== 'afar')) {
      return null;
    }
    const record: RsvpBackupRecord = {
      rsvpId: parsed.rsvpId,
      guestName: parsed.guestName,
      attendance: parsed.attendance,
      partySize: parsed.attendance === 'attending' ? Math.max(1, Math.min(10, Number(parsed.partySize) || 1)) : 0,
      source: typeof parsed.source === 'string' ? parsed.source : 'web',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
    if (rsvpEntryCache.size >= MAX_ENTRY_CACHE_SIZE) {
      rsvpEntryCache.clear();
    }
    rsvpEntryCache.set(key, record);
    return record;
  } catch {
    return null;
  }
}

async function getAllRsvpKeys(client: S3Client, bucket: string): Promise<string[]> {
  if (cachedRsvpKeys && Date.now() < cachedRsvpKeys.expiresAt) {
    return cachedRsvpKeys.keys;
  }
  const listRes = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: 'rsvps/',
      MaxKeys: 1000,
    })
  );
  const keys = (listRes.Contents ?? [])
    .filter((obj) => typeof obj.Key === 'string' && obj.Key.endsWith('.json'))
    .map((obj) => obj.Key as string);
  cachedRsvpKeys = { expiresAt: Date.now() + WISH_CACHE_TTL_MS, keys };
  return keys;
}

export function normalizeGuestRsvpKey(name: string): string {
  return name.trim().toLowerCase().split(' ').filter(Boolean).join(' ');
}

/**
 * Looks up an existing RSVP record by UUID so repeated edits update in place.
 */
export async function readRsvpById(
  client: S3Client,
  bucket: string,
  rsvpId: string
): Promise<RsvpBackupRecord | null> {
  return readSingleRsvp(client, bucket, `rsvps/${rsvpId}.json`);
}

/**
 * Finds an existing RSVP matching a normalized guest or family name to prevent duplicates.
 */
export async function findExistingRsvpByGuestName(
  client: S3Client,
  bucket: string,
  guestName: string
): Promise<RsvpBackupRecord | null> {
  const targetKey = normalizeGuestRsvpKey(guestName);
  if (!targetKey) {
    return null;
  }
  const rsvpKeys = await getAllRsvpKeys(client, bucket);
  const records = await Promise.all(
    rsvpKeys.map((key) => readSingleRsvp(client, bucket, key))
  );
  return records.find((item) => item && normalizeGuestRsvpKey(item.guestName) === targetKey) ?? null;
}

/**
 * Persists or updates a standalone RSVP record in B2 without adding entries to the wish guestbook.
 */
export async function saveRsvpRecord(
  client: S3Client,
  bucket: string,
  record: RsvpBackupRecord
): Promise<void> {
  const key = `rsvps/${record.rsvpId}.json`;
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: JSON.stringify(record, null, 2),
      ContentType: 'application/json',
    })
  );
  rsvpEntryCache.set(key, record);
  cachedRsvpKeys = null;
}

/**
 * Summarizes live wedding headcount across standalone RSVP records (weighted by partySize)
 * plus any legacy wish records that carried an attendance selection.
 */
export async function getAttendingSummary(
  client: S3Client,
  bucket: string
): Promise<AttendingSummary> {
  const [rsvpKeys, wishKeys] = await Promise.all([
    getAllRsvpKeys(client, bucket),
    getSortedWishKeys(client, bucket),
  ]);
  const [rsvps, wishes] = await Promise.all([
    Promise.all(rsvpKeys.map((key) => readSingleRsvp(client, bucket, key))),
    Promise.all(wishKeys.map((key) => readSinglePublicWish(client, bucket, key))),
  ]);

  let attendingGuestCount = 0;
  let attendingPartyResponses = 0;
  let afarResponses = 0;

  for (const rsvp of rsvps) {
    if (!rsvp) {
      continue;
    }
    if (rsvp.attendance === 'attending') {
      attendingGuestCount += rsvp.partySize;
      attendingPartyResponses += 1;
    } else if (rsvp.attendance === 'afar') {
      afarResponses += 1;
    }
  }

  for (const wish of wishes) {
    if (wish?.attendance === 'attending') {
      attendingGuestCount += 1;
      attendingPartyResponses += 1;
    } else if (wish?.attendance === 'afar') {
      afarResponses += 1;
    }
  }

  return { attendingGuestCount, attendingPartyResponses, afarResponses };
}

/**
 * Returns the combined attending-in-person headcount across RSVPs and legacy wishes.
 */
export async function countAttendingInPerson(client: S3Client, bucket: string): Promise<number> {
  const summary = await getAttendingSummary(client, bucket);
  return summary.attendingGuestCount;
}
// #endregion
