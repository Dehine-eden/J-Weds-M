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
}

export interface PresignBatchResponse {
  ok: boolean;
  submissionId: string;
  uploads: PresignedUploadTarget[];
  error?: string;
}

export interface WishSubmitPayload {
  submissionId?: string;
  passcode: string;
  honeypot: string;
  guestName: string;
  wishMessage: string;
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

/**
 * Streams an original-resolution file directly to Cloudflare R2 via XMLHttpRequest
 * so mobile guests get real-time byte-level upload progress feedback.
 */
export function uploadFileToR2WithProgress(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Upload cancelled by guest.', 'AbortError'));
      return;
    }

    const xhr = new XMLHttpRequest();
    const handleAbortSignal = () => {
      xhr.abort();
    };
    const cleanupSignal = () => {
      signal?.removeEventListener('abort', handleAbortSignal);
    };
    signal?.addEventListener('abort', handleAbortSignal, { once: true });

    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.addEventListener('load', () => {
      cleanupSignal();
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Storage upload failed (${xhr.status}) for ${file.name}.`));
      }
    });

    xhr.addEventListener('abort', () => {
      cleanupSignal();
      reject(new DOMException('Upload cancelled by guest.', 'AbortError'));
    });

    xhr.addEventListener('error', () => {
      cleanupSignal();
      reject(new Error(`Network error while uploading ${file.name}. Please retry.`));
    });

    xhr.send(file);
  });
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
// #endregion
