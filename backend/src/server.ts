import crypto from 'node:crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { loadConfig, type AppConfig } from './config.js';
import {
  countAttendingInPerson,
  createPresignedUploadBatch,
  createR2Client,
  findExistingRsvpByGuestName,
  getAttendingSummary,
  listPaginatedPublicWishes,
  readRsvpById,
  saveRsvpRecord,
  saveWishBackupJson,
  uploadBufferToR2,
  verifyProxyUploadToken,
  verifyR2UploadedFile,
  type PresignFileRequest,
  type VerifiedR2File,
} from './r2Service.js';
import {
  dispatchRsvpToTelegram,
  dispatchWishToTelegram,
  TelegramDispatchQueue,
} from './telegramService.js';
import {
  ALLOWED_IMAGE_MIMES,
  isValidSubmissionObjectKey,
  isValidUuid,
  sanitizeAttendance,
  sanitizePartySize,
  sanitizeText,
  verifyPasscode,
} from './validation.js';

// #region Request Body & Context Types
interface PresignRequestBody {
  passcode?: string;
  honeypot?: string;
  files?: Array<{
    fileName?: unknown;
    contentType?: unknown;
    sizeBytes?: unknown;
  }>;
}

interface CreateWishBody {
  submissionId?: unknown;
  passcode?: string;
  honeypot?: string;
  guestName?: unknown;
  wishMessage?: unknown;
  attendance?: unknown;
  source?: unknown;
  files?: Array<{
    objectKey?: unknown;
    originalName?: unknown;
  }>;
}

interface WishesQuery {
  page?: string;
  limit?: string;
}

interface CreateRsvpBody {
  rsvpId?: unknown;
  passcode?: string;
  honeypot?: string;
  guestName?: unknown;
  attendance?: unknown;
  partySize?: unknown;
  source?: unknown;
}

interface ProxyUploadQuery {
  key?: string;
  type?: string;
  expires?: string;
  token?: string;
}

interface RouteContext {
  config: AppConfig;
  r2Client: S3Client;
  telegramQueue: TelegramDispatchQueue;
}
// #endregion

// #region Validation & Verification Helpers
function validatePresignFiles(
  rawFiles: PresignRequestBody['files'],
  config: AppConfig
): PresignFileRequest[] {
  if (!Array.isArray(rawFiles) || rawFiles.length === 0) {
    throw new Error('At least one photo must be provided for upload.');
  }
  if (rawFiles.length > config.maxFilesPerSubmission) {
    throw new Error(`Maximum ${config.maxFilesPerSubmission} photos allowed per submission.`);
  }

  return rawFiles.map((item) => {
    const fileName = sanitizeText(item.fileName, 120, false);
    const contentType = sanitizeText(item.contentType, 80, false).toLowerCase();
    const sizeBytes = typeof item.sizeBytes === 'number' ? item.sizeBytes : 0;

    if (!fileName || !ALLOWED_IMAGE_MIMES.has(contentType)) {
      throw new Error(`Unsupported file type for ${fileName || 'selected file'}.`);
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > config.maxFileSizeBytes) {
      throw new Error(`File ${fileName} exceeds maximum allowed size.`);
    }
    return { fileName, contentType, sizeBytes };
  });
}

function rejectIfUnauthorized(
  body: { passcode?: string; honeypot?: string },
  config: AppConfig,
  reply: FastifyReply
): boolean {
  if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
    void reply.code(400).send({ ok: false, error: 'Invalid submission.' });
    return true;
  }
  if (!verifyPasscode(body.passcode ?? '', config.eventPasscode)) {
    void reply.code(403).send({ ok: false, error: 'Invalid wedding passcode.' });
    return true;
  }
  return false;
}

async function verifyUploadedBatch(
  ctx: RouteContext,
  rawFiles: NonNullable<CreateWishBody['files']>,
  submissionId: string
): Promise<VerifiedR2File[]> {
  const verifiedFiles: VerifiedR2File[] = [];

  for (const item of rawFiles) {
    if (!isValidSubmissionObjectKey(item.objectKey, submissionId)) {
      throw new Error('Invalid uploaded object reference.');
    }
    const originalName = sanitizeText(item.originalName, 120, false) || 'photo.jpg';
    const verified = await verifyR2UploadedFile(
      ctx.r2Client,
      ctx.config,
      item.objectKey,
      originalName
    );
    verifiedFiles.push(verified);
  }
  return verifiedFiles;
}
// #endregion

// #region Route Handlers
async function handlePresignRoute(
  ctx: RouteContext,
  request: FastifyRequest<{ Body: PresignRequestBody }>,
  reply: FastifyReply
) {
  const body = request.body ?? {};
  if (rejectIfUnauthorized(body, ctx.config, reply)) {
    return;
  }
  try {
    const files = validatePresignFiles(body.files, ctx.config);
    const batch = await createPresignedUploadBatch(ctx.r2Client, ctx.config, files);
    return reply.code(200).send({ ok: true, ...batch });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to prepare upload.';
    return reply.code(400).send({ ok: false, error: message });
  }
}

function parseWishInput(body: CreateWishBody, maxFiles: number) {
  const guestName = sanitizeText(body.guestName, 80, false);
  const wishMessage = sanitizeText(body.wishMessage, 2000, true);
  const attendance = sanitizeAttendance(body.attendance);
  const source = sanitizeText(body.source, 32, false) || 'web';
  const rawFiles = Array.isArray(body.files) ? body.files : [];

  if (guestName.length === 0) {
    throw new Error('Please enter your name.');
  }
  if (wishMessage.length === 0 && rawFiles.length === 0) {
    throw new Error('Please write a wish or attach a photo.');
  }
  if (rawFiles.length > maxFiles) {
    throw new Error('Too many files in submission.');
  }

  const submissionId = isValidUuid(body.submissionId) ? body.submissionId : crypto.randomUUID();
  return { guestName, wishMessage, attendance, source, rawFiles, submissionId };
}

async function handleCreateWishRoute(
  ctx: RouteContext,
  request: FastifyRequest<{ Body: CreateWishBody }>,
  reply: FastifyReply
) {
  const body = request.body ?? {};
  if (rejectIfUnauthorized(body, ctx.config, reply)) {
    return;
  }

  let parsed: ReturnType<typeof parseWishInput>;
  try {
    parsed = parseWishInput(body, ctx.config.maxFilesPerSubmission);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid wish submission.';
    return reply.code(400).send({ ok: false, error: msg });
  }

  try {
    const verifiedFiles = await verifyUploadedBatch(ctx, parsed.rawFiles, parsed.submissionId);
    await saveWishBackupJson(ctx.r2Client, ctx.config.r2Bucket, {
      submissionId: parsed.submissionId,
      guestName: parsed.guestName,
      wishMessage: parsed.wishMessage,
      attendance: parsed.attendance,
      source: parsed.source,
      createdAt: new Date().toISOString(),
      files: verifiedFiles,
    });

    const attendingTotalCount = await countAttendingInPerson(ctx.r2Client, ctx.config.r2Bucket);

    await ctx.telegramQueue.enqueue(() =>
      dispatchWishToTelegram(ctx.config, ctx.r2Client, {
        submissionId: parsed.submissionId,
        guestName: parsed.guestName,
        wishMessage: parsed.wishMessage,
        attendance: parsed.attendance,
        attendingTotalCount,
        source: parsed.source,
        files: verifiedFiles,
      })
    );

    return reply.code(201).send({
      ok: true,
      submissionId: parsed.submissionId,
      uploadedCount: verifiedFiles.length,
    });
  } catch (err) {
    request.log.error(err);
    const message = err instanceof Error ? err.message : 'Unable to process submission.';
    return reply.code(502).send({ ok: false, error: message });
  }
}
function parsePositiveQueryInt(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function parseAllowedOrigins(rawOrigin: string): string[] | true {
  const list = rawOrigin
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return list.length > 0 ? list : true;
}

async function handleProxyUploadRoute(
  ctx: RouteContext,
  request: FastifyRequest<{ Querystring: ProxyUploadQuery; Body: Buffer }>,
  reply: FastifyReply
) {
  const objectKey = typeof request.query?.key === 'string' ? request.query.key.trim() : '';
  const contentType =
    typeof request.query?.type === 'string' ? request.query.type.trim().toLowerCase() : '';
  const expiresAt = Number.parseInt(String(request.query?.expires ?? ''), 10);
  const token = typeof request.query?.token === 'string' ? request.query.token.trim() : '';

  if (
    !objectKey.startsWith('uploads/') ||
    objectKey.includes('..') ||
    !ALLOWED_IMAGE_MIMES.has(contentType) ||
    !verifyProxyUploadToken(ctx.config, objectKey, contentType, expiresAt, token)
  ) {
    return reply.code(403).send({ ok: false, error: 'Invalid or expired upload authorization.' });
  }

  const bodyBuffer = request.body;
  if (!Buffer.isBuffer(bodyBuffer) || bodyBuffer.length === 0 || bodyBuffer.length > ctx.config.maxFileSizeBytes) {
    return reply.code(400).send({ ok: false, error: 'Uploaded photo is empty or exceeds size limit.' });
  }

  try {
    await uploadBufferToR2(ctx.r2Client, ctx.config, objectKey, contentType, bodyBuffer);
    return reply.code(200).send({ ok: true, objectKey });
  } catch (err) {
    request.log.error(err);
    return reply.code(502).send({ ok: false, error: 'Storage relay failed. Please retry.' });
  }
}

async function resolveTargetRsvpRecord(
  ctx: RouteContext,
  requestedRsvpId: unknown,
  guestName: string
): Promise<{ rsvpId: string; isUpdate: boolean }> {
  if (isValidUuid(requestedRsvpId)) {
    const existingById = await readRsvpById(ctx.r2Client, ctx.config.r2Bucket, requestedRsvpId);
    if (existingById) {
      return { rsvpId: existingById.rsvpId, isUpdate: true };
    }
  }
  const existingByName = await findExistingRsvpByGuestName(
    ctx.r2Client,
    ctx.config.r2Bucket,
    guestName
  );
  if (existingByName) {
    return { rsvpId: existingByName.rsvpId, isUpdate: true };
  }
  return { rsvpId: crypto.randomUUID(), isUpdate: false };
}

async function handleCreateRsvpRoute(
  ctx: RouteContext,
  request: FastifyRequest<{ Body: CreateRsvpBody }>,
  reply: FastifyReply
) {
  const body = request.body ?? {};
  if (rejectIfUnauthorized(body, ctx.config, reply)) {
    return;
  }

  const guestName = sanitizeText(body.guestName, 80, false);
  const attendance = sanitizeAttendance(body.attendance);
  if (guestName.length === 0) {
    return reply.code(400).send({ ok: false, error: 'Please enter your name for RSVP.' });
  }
  if (attendance !== 'attending' && attendance !== 'afar') {
    return reply.code(400).send({ ok: false, error: 'Please choose whether you are attending.' });
  }

  const partySize = sanitizePartySize(body.partySize, attendance);
  const source = sanitizeText(body.source, 32, false) || 'web';

  try {
    const { rsvpId, isUpdate } = await resolveTargetRsvpRecord(ctx, body.rsvpId, guestName);
    await saveRsvpRecord(ctx.r2Client, ctx.config.r2Bucket, {
      rsvpId,
      guestName,
      attendance,
      partySize,
      source,
      updatedAt: new Date().toISOString(),
    });
    const summary = await getAttendingSummary(ctx.r2Client, ctx.config.r2Bucket);
    await ctx.telegramQueue.enqueue(() =>
      dispatchRsvpToTelegram(ctx.config, {
        rsvpId,
        guestName,
        attendance,
        partySize,
        attendingTotalCount: summary.attendingGuestCount,
        source,
        isUpdate,
      })
    );
    return reply
      .code(200)
      .send({ ok: true, rsvpId, attendance, partySize, alreadyConfirmed: isUpdate });
  } catch (err) {
    request.log.error(err);
    return reply.code(502).send({ ok: false, error: 'Unable to save RSVP. Please retry.' });
  }
}

async function handleListWishesRoute(
  ctx: RouteContext,
  request: FastifyRequest<{ Querystring: WishesQuery }>,
  reply: FastifyReply
) {
  const page = parsePositiveQueryInt(request.query?.page, 1);
  const limit = parsePositiveQueryInt(request.query?.limit, 6);
  try {
    const result = await listPaginatedPublicWishes(ctx.r2Client, ctx.config.r2Bucket, page, limit);
    return reply.code(200).send({
      ok: true,
      wishes: result.items,
      page: result.page,
      limit: result.limit,
      totalCount: result.totalCount,
      totalPages: result.totalPages,
    });
  } catch (err) {
    request.log.error(err);
    return reply.code(502).send({ ok: false, error: 'Unable to load guestbook wishes.' });
  }
}
// #endregion

// #region Server Bootstrap
async function buildServer() {
  const config = loadConfig();
  const ctx: RouteContext = {
    config,
    r2Client: createR2Client(config),
    telegramQueue: new TelegramDispatchQueue(),
  };

  const app = Fastify({ logger: true, bodyLimit: config.maxFileSizeBytes + 1024 * 1024 });
  app.addContentTypeParser(
    'application/octet-stream',
    { parseAs: 'buffer', bodyLimit: config.maxFileSizeBytes },
    (_req, body, done) => {
      done(null, body);
    }
  );
  await app.register(helmet);
  await app.register(cors, {
    origin: parseAllowedOrigins(config.allowedOrigin),
    methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
  });
  await app.register(rateLimit, { max: 120, timeWindow: '15 minutes' });

  app.get('/api/health', async () => ({
    status: 'ok',
    passcodeRequired: config.eventPasscode.length > 0,
    maxFilesPerSubmission: config.maxFilesPerSubmission,
    maxFileSizeMb: Math.floor(config.maxFileSizeBytes / (1024 * 1024)),
  }));

  app.post(
    '/api/rsvp',
    { config: { rateLimit: { max: 25, timeWindow: '15 minutes' } } },
    (req: FastifyRequest<{ Body: CreateRsvpBody }>, reply) => handleCreateRsvpRoute(ctx, req, reply)
  );
  app.get('/api/wishes', (req: FastifyRequest<{ Querystring: WishesQuery }>, reply) =>
    handleListWishesRoute(ctx, req, reply)
  );

  app.post(
    '/api/uploads/presign',
    { config: { rateLimit: { max: 25, timeWindow: '15 minutes' } } },
    (req: FastifyRequest<{ Body: PresignRequestBody }>, reply) => handlePresignRoute(ctx, req, reply)
  );
  app.post(
    '/api/uploads/proxy',
    { config: { rateLimit: { max: 50, timeWindow: '15 minutes' } } },
    (req: FastifyRequest<{ Querystring: ProxyUploadQuery; Body: Buffer }>, reply) =>
      handleProxyUploadRoute(ctx, req, reply)
  );
  app.post(
    '/api/wishes',
    { config: { rateLimit: { max: 25, timeWindow: '15 minutes' } } },
    (req: FastifyRequest<{ Body: CreateWishBody }>, reply) =>
      handleCreateWishRoute(ctx, req, reply)
  );

  return { app, config };
}

buildServer()
  .then(({ app, config }) => app.listen({ port: config.port, host: config.host }))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
// #endregion
