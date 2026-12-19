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

function triggerAnchorDownload(href: string, fileName: string): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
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
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, img.naturalWidth);
  canvas.height = Math.max(1, img.naturalHeight);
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

/**
 * Converts a WebP/PNG gallery asset into a real JPEG file in-memory on download click,
 * keeping fast WebP delivery on the page while giving guests universal .jpg saves.
 */
export async function downloadPhotoAsJpg(
  src: string,
  title: string,
  fallbackId: string
): Promise<void> {
  const jpgName = buildJpegDownloadName(title, fallbackId);
  if (src.startsWith('data:image/jpeg')) {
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
    const blobUrl = URL.createObjectURL(jpegBlob);
    triggerAnchorDownload(blobUrl, jpgName);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  } catch {
    triggerAnchorDownload(src, buildPhotoDownloadName(title, fallbackId, src));
  }
}
// #endregion
