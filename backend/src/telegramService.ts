import type { S3Client } from '@aws-sdk/client-s3';
import type { AppConfig } from './config.js';
import { downloadR2ObjectBuffer, type VerifiedR2File } from './r2Service.js';
import { escapeTelegramHtml, type GuestAttendance } from './validation.js';

// #region Telegram Types & Constants
export interface TelegramSubmissionPayload {
  submissionId: string;
  guestName: string;
  wishMessage: string;
  attendance?: GuestAttendance;
  attendingTotalCount?: number;
  source: string;
  files: VerifiedR2File[];
}

export interface TelegramRsvpPayload {
  rsvpId: string;
  guestName: string;
  attendance: Exclude<GuestAttendance, ''>;
  partySize: number;
  attendingTotalCount: number;
  source: string;
  isUpdate: boolean;
}

// Keep combined media group HTTP bodies safely below Telegram's 50 MB request cap.
const MAX_MEDIA_GROUP_BYTES = 40 * 1024 * 1024;
const MAX_MEDIA_GROUP_ITEMS = 10;
const MAX_RETRIES = 4;
// #endregion

// #region Rate-Aware Burst Queue
/**
 * Serializes Telegram Bot API dispatches so reception QR bursts do not
 * collide concurrently against Telegram's per-chat rate limit.
 */
export class TelegramDispatchQueue {
  private tail: Promise<void> = Promise.resolve();

  enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.tail.then(task, task);
    this.tail = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }
}
// #endregion

// #region Telegram HTTP & Retry Helpers
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function buildTelegramMethodUrl(config: AppConfig, method: string): string {
  return `${config.telegramApiBaseUrl}/bot${config.telegramBotToken}/${method}`;
}

async function parseRetryDelayMs(response: Response, attempt: number): Promise<number> {
  try {
    const body = (await response.json()) as { parameters?: { retry_after?: number } };
    const retryAfter = body.parameters?.retry_after;
    if (typeof retryAfter === 'number' && retryAfter > 0) {
      return (retryAfter + 1) * 1000;
    }
  } catch {
    // Fall back to exponential backoff when response is non-JSON
  }
  return Math.min(15000, 1000 * 2 ** attempt);
}

async function postTelegramWithRetry(url: string, init: RequestInit): Promise<void> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const response = await fetch(url, init);
    if (response.ok) {
      return;
    }
    const isRetryable = response.status === 429 || response.status >= 500;
    if (!isRetryable || attempt === MAX_RETRIES) {
      const errorText = await response.text();
      throw new Error(`Telegram API error (${response.status}): ${errorText}`);
    }
    const delayMs = await parseRetryDelayMs(response, attempt);
    await sleep(delayMs);
  }
}
// #endregion

// #region Message & Original-Document Dispatch
function formatAttendanceLabel(attendance?: GuestAttendance): string {
  if (attendance === 'attending') {
    return 'Attending in Person';
  }
  if (attendance === 'afar') {
    return 'Celebrating from Afar';
  }
  return '';
}

function formatWishHtml(payload: TelegramSubmissionPayload): string {
  const safeName = escapeTelegramHtml(payload.guestName);
  const safeWish = escapeTelegramHtml(payload.wishMessage);
  const safeSource = escapeTelegramHtml(payload.source || 'web');
  const rsvpLabel = formatAttendanceLabel(payload.attendance);
  const photoLine =
    payload.files.length > 0
      ? `\n\n<i>Attached original photos: ${payload.files.length}</i>`
      : '';

  const wishLine = safeWish
    ? `<b>Wished:</b> ${safeWish}`
    : '<i>(Only Memory picture/s shared)</i>';

  const headerLines = [
    `<b>New Wedding Wish</b>`,
    `<b>From:</b> ${safeName}`,
    ...(rsvpLabel ? [`<b>RSVP:</b> ${rsvpLabel}`] : []),
    ...(typeof payload.attendingTotalCount === 'number'
      ? [`<b>Total Attending in Person:</b> ${payload.attendingTotalCount}`]
      : []),
    `<b>Source via:</b> ${safeSource}`,
    ``,
    wishLine,
  ];

  return headerLines
    .join('\n')
    .slice(0, 3900)
    .concat(photoLine);
}

/**
 * Groups verified files so each Telegram sendMediaGroup call stays under both
 * Telegram's 10-item limit and 40 MB combined payload threshold.
 */
function partitionFilesForMediaGroups(files: VerifiedR2File[]): VerifiedR2File[][] {
  const batches: VerifiedR2File[][] = [];
  let currentBatch: VerifiedR2File[] = [];
  let currentBytes = 0;

  for (const file of files) {
    const wouldExceedCount = currentBatch.length >= MAX_MEDIA_GROUP_ITEMS;
    const wouldExceedBytes = currentBatch.length > 0 && currentBytes + file.sizeBytes > MAX_MEDIA_GROUP_BYTES;

    if (wouldExceedCount || wouldExceedBytes) {
      batches.push(currentBatch);
      currentBatch = [];
      currentBytes = 0;
    }
    currentBatch.push(file);
    currentBytes += file.sizeBytes;
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }
  return batches;
}

async function sendSingleOriginalDocument(
  config: AppConfig,
  r2Client: S3Client,
  file: VerifiedR2File,
  caption: string
): Promise<void> {
  const bytes = await downloadR2ObjectBuffer(r2Client, config.r2Bucket, file.objectKey);
  const form = new FormData();
  form.append('chat_id', config.telegramChatId);
  form.append('caption', caption.slice(0, 1024));
  form.append('parse_mode', 'HTML');
  form.append(
    'document',
    new Blob([new Uint8Array(bytes)], { type: file.detectedMime }),
    file.originalName
  );

  await postTelegramWithRetry(buildTelegramMethodUrl(config, 'sendDocument'), {
    method: 'POST',
    body: form,
  });
}

async function sendOriginalMediaGroup(
  config: AppConfig,
  r2Client: S3Client,
  batch: VerifiedR2File[],
  caption: string
): Promise<void> {
  const form = new FormData();
  form.append('chat_id', config.telegramChatId);

  const mediaDescriptors = batch.map((file, idx) => ({
    type: 'document',
    media: `attach://file_${idx}`,
    ...(idx === 0 && caption ? { caption: caption.slice(0, 1024), parse_mode: 'HTML' } : {}),
  }));
  form.append('media', JSON.stringify(mediaDescriptors));

  for (let i = 0; i < batch.length; i += 1) {
    const item = batch[i];
    const bytes = await downloadR2ObjectBuffer(r2Client, config.r2Bucket, item.objectKey);
    form.append(
      `file_${i}`,
      new Blob([new Uint8Array(bytes)], { type: item.detectedMime }),
      item.originalName
    );
  }

  await postTelegramWithRetry(buildTelegramMethodUrl(config, 'sendMediaGroup'), {
    method: 'POST',
    body: form,
  });
}

/**
 * Sends the formatted wedding wish and original uncompressed photo documents to Telegram.
 */
export async function dispatchWishToTelegram(
  config: AppConfig,
  r2Client: S3Client,
  payload: TelegramSubmissionPayload
): Promise<void> {
  await postTelegramWithRetry(buildTelegramMethodUrl(config, 'sendMessage'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.telegramChatId,
      text: formatWishHtml(payload),
      parse_mode: 'HTML',
    }),
  });

  if (payload.files.length === 0) {
    return;
  }

  const safeName = escapeTelegramHtml(payload.guestName);
  const batches = partitionFilesForMediaGroups(payload.files);

  for (let i = 0; i < batches.length; i += 1) {
    const batch = batches[i];
    const caption = `Original photos from <b>${safeName}</b> (${i + 1}/${batches.length})`;
    if (batch.length === 1) {
      await sendSingleOriginalDocument(config, r2Client, batch[0], caption);
    } else {
      await sendOriginalMediaGroup(config, r2Client, batch, caption);
    }
  }
}

/**
 * Posts a dedicated RSVP update to Telegram along with the live total attending headcount.
 */
export async function dispatchRsvpToTelegram(
  config: AppConfig,
  payload: TelegramRsvpPayload
): Promise<void> {
  const safeName = escapeTelegramHtml(payload.guestName);
  const safeSource = escapeTelegramHtml(payload.source || 'web');
  const titleLine = payload.isUpdate ? '<b>Updated Wedding RSVP</b>' : '<b>New Wedding RSVP</b>';
  const statusLine =
    payload.attendance === 'attending'
      ? `Attending in Person (${payload.partySize} guest${payload.partySize === 1 ? '' : 's'})`
      : 'Celebrating from Afar';

  const html = [
    titleLine,
    `<b>From:</b> ${safeName}`,
    `<b>Status:</b> ${statusLine}`,
    `<b>Total Attending in Person:</b> ${payload.attendingTotalCount}`,
    `<b>Source via:</b> ${safeSource}`,
  ].join('\n');

  await postTelegramWithRetry(buildTelegramMethodUrl(config, 'sendMessage'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.telegramChatId,
      text: html,
      parse_mode: 'HTML',
    }),
  });
}
// #endregion
