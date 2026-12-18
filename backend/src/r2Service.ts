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
import { ALLOWED_IMAGE_MIMES, sanitizeFilename } from './validation.js';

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
  source: string;
  createdAt: string;
  files: VerifiedR2File[];
}

export interface PublicWishEntry {
  submissionId: string;
  guestName: string;
  wishMessage: string;
  createdAt: string;
  photoCount: number;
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

/**
 * Generates short-lived presigned PUT URLs so guest browsers upload original
 * high-resolution photos straight into Cloudflare R2 without buffering on Node.
 */
export async function createPresignedUploadBatch(
  client: S3Client,
  config: AppConfig,
  files: PresignFileRequest[]
): Promise<{ submissionId: string; uploads: PresignedUploadItem[] }> {
  const submissionId = crypto.randomUUID();
  const uploads: PresignedUploadItem[] = [];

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

    uploads.push({
      objectKey,
      uploadUrl,
      contentType: file.contentType,
      originalName: safeName,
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

let cachedWishes: { expiresAt: number; items: PublicWishEntry[] } | null = null;
const WISH_CACHE_TTL_MS = 15_000;

export function invalidatePublicWishesCache(): void {
  cachedWishes = null;
}

async function readSinglePublicWish(
  client: S3Client,
  bucket: string,
  key: string
): Promise<PublicWishEntry | null> {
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
    return {
      submissionId: parsed.submissionId,
      guestName: parsed.guestName,
      wishMessage: typeof parsed.wishMessage === 'string' ? parsed.wishMessage : '',
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : '',
      photoCount: Array.isArray(parsed.files) ? parsed.files.length : 0,
    };
  } catch {
    return null;
  }
}

/**
 * Lists recent guestbook wishes from S3/B2 JSON records with a short 15s cache
 * to minimize Class B read operations during reception traffic bursts.
 */
export async function listRecentPublicWishes(
  client: S3Client,
  bucket: string,
  limit = 30
): Promise<PublicWishEntry[]> {
  if (cachedWishes && Date.now() < cachedWishes.expiresAt) {
    return cachedWishes.items;
  }

  const listRes = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: 'wishes/',
      MaxKeys: 200,
    })
  );

  const sortedKeys = (listRes.Contents ?? [])
    .filter((obj) => typeof obj.Key === 'string' && obj.Key.endsWith('.json'))
    .sort((a, b) => (b.LastModified?.getTime() ?? 0) - (a.LastModified?.getTime() ?? 0))
    .slice(0, limit)
    .map((obj) => obj.Key as string);

  const loaded = await Promise.all(
    sortedKeys.map((key) => readSinglePublicWish(client, bucket, key))
  );
  const items = loaded.filter((entry): entry is PublicWishEntry => entry !== null);

  cachedWishes = { expiresAt: Date.now() + WISH_CACHE_TTL_MS, items };
  return items;
}
// #endregion
