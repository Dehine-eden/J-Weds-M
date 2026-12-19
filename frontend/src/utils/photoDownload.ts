// #region Photo Download & JPEG Conversion Helpers
function resolveDownloadExtension(src: string): string {
  if (src.startsWith('data:image/jpeg')) {
    return '.jpg';
  }
  if (src.startsWith('data:image/png')) {
    return '.png';
  }
  if (src.startsWith('data:image/webp')) {
    return '.webp';
  }
  const cleanUrl = src.split('?')[0].split('#')[0];
  const lastDot = cleanUrl.lastIndexOf('.');
  if (lastDot > cleanUrl.lastIndexOf('/')) {
    return cleanUrl.slice(lastDot).toLowerCase();
  }
  return '.webp';
}

function sanitizeBaseName(raw: string): string {
  let slug = '';
  for (const ch of raw.trim().toLowerCase()) {
    const isAlphaNum = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9');
    if (isAlphaNum) {
      slug += ch;
    } else if ((ch === ' ' || ch === '-' || ch === '_') && !slug.endsWith('-')) {
      slug += '-';
    }
  }
  while (slug.endsWith('-')) {
    slug = slug.slice(0, -1);
  }
  return slug;
}

/**
 * Generates a clean, filesystem-safe download filename preserving source extension.
 */
export function buildPhotoDownloadName(title: string, fallbackId: string, src: string): string {
  const base = sanitizeBaseName(title) || sanitizeBaseName(fallbackId) || 'wedding-photo';
  const ext = resolveDownloadExtension(src);
  return base.endsWith(ext) ? base : `${base}${ext}`;
}

function buildJpegDownloadName(title: string, fallbackId: string): string {
  const base = sanitizeBaseName(title) || sanitizeBaseName(fallbackId) || 'wedding-photo';
  const trimmed = base.endsWith('.jpg') || base.endsWith('.jpeg') ? base : `${base}.jpg`;
  return trimmed;
}

const BLOB_REVOKE_DELAY_MS = 60_000;
const MAX_CANVAS_EDGE = 4096;

function isAppleMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent;
  if (ua.includes('iPhone') || ua.includes('iPad') || ua.includes('iPod')) {
    return true;
  }
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function triggerAnchorDownload(href: string, fileName: string): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

async function tryIosPhotoShare(blob: Blob, fileName: string, title: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!isAppleMobileBrowser() || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return 'unsupported';
  }
  const shareFile = new File([blob], fileName, { type: 'image/jpeg' });
  if (!navigator.canShare({ files: [shareFile] })) {
    return 'unsupported';
  }
  try {
    await navigator.share({ files: [shareFile], title });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

function loadImageForCanvas(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    try {
      const targetOrigin = new URL(src, window.location.origin).origin;
      if (targetOrigin !== window.location.origin && !src.startsWith('data:') && !src.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
    } catch {
      // Leave default CORS handling for relative/opaque paths
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for JPEG conversion.'));
    img.src = src;
  });
}

function renderImageToJpegBlob(img: HTMLImageElement): Promise<Blob | null> {
  const safeW = Math.max(1, img.naturalWidth);
  const safeH = Math.max(1, img.naturalHeight);
  const maxEdge = Math.max(safeW, safeH);
  const scale = maxEdge > MAX_CANVAS_EDGE ? MAX_CANVAS_EDGE / maxEdge : 1;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(safeW * scale));
  canvas.height = Math.max(1, Math.round(safeH * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return Promise.resolve(null);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.94);
  });
}

async function decodeDataUrlToBlob(dataUrl: string): Promise<Blob | null> {
  try {
    const response = await fetch(dataUrl);
    return await response.blob();
  } catch {
    return null;
  }
}

async function deliverJpegBlob(blob: Blob, jpgName: string, title: string): Promise<void> {
  const shareOutcome = await tryIosPhotoShare(blob, jpgName, title);
  if (shareOutcome === 'shared' || shareOutcome === 'cancelled') {
    return;
  }
  const blobUrl = URL.createObjectURL(blob);
  triggerAnchorDownload(blobUrl, jpgName);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), BLOB_REVOKE_DELAY_MS);
}

/**
 * Converts a WebP/PNG gallery asset into a real JPEG file in-memory on download click.
 * Uses Apple's native Share Sheet ("Save Image" to Camera Roll) on iOS when available,
 * falling back to standard .jpg file downloads with an iOS-safe object URL lifetime.
 */
export async function downloadPhotoAsJpg(
  src: string,
  title: string,
  fallbackId: string
): Promise<void> {
  const jpgName = buildJpegDownloadName(title, fallbackId);
  if (src.startsWith('data:image/jpeg')) {
    const dataBlob = await decodeDataUrlToBlob(src);
    if (dataBlob) {
      await deliverJpegBlob(dataBlob, jpgName, title);
      return;
    }
    triggerAnchorDownload(src, jpgName);
    return;
  }

  try {
    const img = await loadImageForCanvas(src);
    const jpegBlob = await renderImageToJpegBlob(img);
    if (!jpegBlob) {
      triggerAnchorDownload(src, buildPhotoDownloadName(title, fallbackId, src));
      return;
    }
    await deliverJpegBlob(jpegBlob, jpgName, title);
  } catch {
    triggerAnchorDownload(src, buildPhotoDownloadName(title, fallbackId, src));
  }
}
// #endregion
