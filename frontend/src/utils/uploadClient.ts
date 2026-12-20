// #region Upload API Types
export interface ServerCapabilities {
  passcodeRequired: boolean;
  maxFilesPerSubmission: number;
  maxFileSizeMb: number;
}

export interface PresignedUploadTarget {
  objectKey: string;
  uploadUrl: string;
  contentType: string;
  originalName: string;
  proxyToken?: string;
  proxyExpiresAt?: number;
}

export interface PresignBatchResponse {
  ok: boolean;
  submissionId: string;
  uploads: PresignedUploadTarget[];
  error?: string;
}

export type GuestAttendance = 'attending' | 'afar' | '';

export interface WishSubmitPayload {
  submissionId?: string;
  passcode: string;
  honeypot: string;
  guestName: string;
  wishMessage: string;
  attendance?: GuestAttendance;
  source: string;
  files: Array<{ objectKey: string; originalName: string }>;
}

export interface WishSubmitResponse {
  ok: boolean;
  submissionId?: string;
  uploadedCount?: number;
  error?: string;
}

export interface PublicWishItem {
  submissionId: string;
  guestName: string;
  wishMessage: string;
  attendance?: GuestAttendance;
  createdAt: string;
  photoCount: number;
}

export interface PaginatedWishesResponse {
  wishes: PublicWishItem[];
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
}

export interface RsvpSummaryResponse {
  attendingGuestCount: number;
  attendingPartyResponses: number;
  afarResponses: number;
}

export interface RsvpSubmitPayload {
  rsvpId?: string;
  passcode: string;
  honeypot: string;
  guestName: string;
  attendance: Exclude<GuestAttendance, ''>;
  partySize: number;
  source: string;
}

export interface RsvpSubmitResponse extends RsvpSummaryResponse {
  ok: boolean;
  rsvpId: string;
  attendance: Exclude<GuestAttendance, ''>;
  partySize: number;
  error?: string;
}
// #endregion

// #region API & Presigned R2 Upload Helpers
function buildApiUrl(apiBaseUrl: string, path: string): string {
  return apiBaseUrl ? `${apiBaseUrl}${path}` : path;
}

export function isUploadAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export async function fetchServerCapabilities(apiBaseUrl: string): Promise<ServerCapabilities> {
  const response = await fetch(buildApiUrl(apiBaseUrl, '/api/health'));
  if (!response.ok) {
    throw new Error('Unable to reach server status endpoint.');
  }
  return (await response.json()) as ServerCapabilities;
}

export async function fetchPublicWishes(
  apiBaseUrl: string,
  page = 1,
  limit = 6
): Promise<PaginatedWishesResponse> {
  const path = `/api/wishes?page=${page}&limit=${limit}`;
  const response = await fetch(buildApiUrl(apiBaseUrl, path));
  if (!response.ok) {
    throw new Error('Unable to load guestbook wishes.');
  }
  const data = (await response.json()) as Partial<PaginatedWishesResponse> & { ok: boolean };
  return {
    wishes: Array.isArray(data.wishes) ? data.wishes : [],
    page: typeof data.page === 'number' ? data.page : page,
    limit: typeof data.limit === 'number' ? data.limit : limit,
    totalCount: typeof data.totalCount === 'number' ? data.totalCount : 0,
    totalPages: typeof data.totalPages === 'number' ? data.totalPages : 1,
  };
}

export async function requestPresignedUploads(
  apiBaseUrl: string,
  payload: {
    passcode: string;
    honeypot: string;
    files: Array<{ fileName: string; contentType: string; sizeBytes: number }>;
  },
  signal?: AbortSignal
): Promise<PresignBatchResponse> {
  const response = await fetch(buildApiUrl(apiBaseUrl, '/api/uploads/presign'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  const data = (await response.json()) as PresignBatchResponse;
  if (!response.ok || !data.ok) {
    throw new Error(data.error || 'Could not authorize photo upload.');
  }
  return data;
}

function sendXhrBinaryUpload(params: {
  method: 'PUT' | 'POST';
  url: string;
  body: File | ArrayBuffer;
  contentType: string;
  fileName: string;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    if (params.signal?.aborted) {
      reject(new DOMException('Upload cancelled by guest.', 'AbortError'));
      return;
    }

    const xhr = new XMLHttpRequest();
    const handleAbortSignal = () => {
      xhr.abort();
    };
    const cleanupSignal = () => {
      params.signal?.removeEventListener('abort', handleAbortSignal);
    };
    params.signal?.addEventListener('abort', handleAbortSignal, { once: true });

    xhr.open(params.method, params.url);
    xhr.setRequestHeader('Content-Type', params.contentType);

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) {
        params.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.addEventListener('load', () => {
      cleanupSignal();
      if (xhr.status >= 200 && xhr.status < 300) {
        params.onProgress(100);
        resolve();
      } else {
        reject(new Error(`Storage upload failed (${xhr.status}) for ${params.fileName}.`));
      }
    });

    xhr.addEventListener('abort', () => {
      cleanupSignal();
      reject(new DOMException('Upload cancelled by guest.', 'AbortError'));
    });

    xhr.addEventListener('error', () => {
      cleanupSignal();
      reject(new Error(`Network error while uploading ${params.fileName}. Please retry.`));
    });

    xhr.send(params.body);
  });
}

function buildBackendProxyUploadPath(target: PresignedUploadTarget): string {
  const query = new URLSearchParams({
    key: target.objectKey,
    type: target.contentType,
    expires: String(target.proxyExpiresAt ?? 0),
    token: target.proxyToken ?? '',
  });
  return `/api/uploads/proxy?${query.toString()}`;
}

/**
 * Streams an original-resolution photo directly to R2/B2, falling back automatically
 * through the authenticated backend relay whenever mobile CORS or virtual file handles fail.
 */
export async function uploadFileWithProxyFallback(
  apiBaseUrl: string,
  target: PresignedUploadTarget,
  file: File,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
): Promise<void> {
  try {
    await sendXhrBinaryUpload({
      method: 'PUT',
      url: target.uploadUrl,
      body: file,
      contentType: target.contentType,
      fileName: file.name,
      onProgress,
      signal,
    });
  } catch (directErr) {
    if (isUploadAbortError(directErr) || !target.proxyToken || !target.proxyExpiresAt) {
      throw directErr;
    }
    onProgress(0);
    const bytes = await file.arrayBuffer();
    await sendXhrBinaryUpload({
      method: 'POST',
      url: buildApiUrl(apiBaseUrl, buildBackendProxyUploadPath(target)),
      body: bytes,
      contentType: 'application/octet-stream',
      fileName: file.name,
      onProgress,
      signal,
    });
  }
}

export async function submitWishRecord(
  apiBaseUrl: string,
  payload: WishSubmitPayload,
  signal?: AbortSignal
): Promise<WishSubmitResponse> {
  const response = await fetch(buildApiUrl(apiBaseUrl, '/api/wishes'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  const data = (await response.json()) as WishSubmitResponse;
  if (!response.ok || !data.ok) {
    throw new Error(data.error || 'Failed to deliver wish.');
  }
  return data;
}

export async function fetchRsvpSummary(apiBaseUrl: string): Promise<RsvpSummaryResponse> {
  const response = await fetch(buildApiUrl(apiBaseUrl, '/api/rsvp/summary'));
  if (!response.ok) {
    throw new Error('Unable to load RSVP count.');
  }
  const data = (await response.json()) as Partial<RsvpSummaryResponse> & { ok: boolean };
  return {
    attendingGuestCount: typeof data.attendingGuestCount === 'number' ? data.attendingGuestCount : 0,
    attendingPartyResponses:
      typeof data.attendingPartyResponses === 'number' ? data.attendingPartyResponses : 0,
    afarResponses: typeof data.afarResponses === 'number' ? data.afarResponses : 0,
  };
}

export async function submitGuestRsvp(
  apiBaseUrl: string,
  payload: RsvpSubmitPayload
): Promise<RsvpSubmitResponse> {
  const response = await fetch(buildApiUrl(apiBaseUrl, '/api/rsvp'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as RsvpSubmitResponse;
  if (!response.ok || !data.ok) {
    throw new Error(data.error || 'Unable to confirm RSVP.');
  }
  return data;
}
// #endregion
