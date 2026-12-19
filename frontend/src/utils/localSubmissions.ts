// #region Local Submission Types & Constants
export interface LocalSavedPhoto {
  name: string;
  dataUrl: string;
}

export interface LocalGuestSubmission {
  id: string;
  guestName: string;
  wishMessage: string;
  createdAt: string;
  photos: LocalSavedPhoto[];
}

const STORAGE_KEY = 'wedding_my_submissions_v1';
const MAX_SAVED_SUBMISSIONS = 8;
const MAX_PREVIEW_WIDTH = 960;
// #endregion

// #region Thumbnail & Local Storage Helpers
function drawScaledPreview(img: HTMLImageElement): string {
  const scale = img.naturalWidth > MAX_PREVIEW_WIDTH ? MAX_PREVIEW_WIDTH / img.naturalWidth : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.78);
}

/**
 * Creates a lightweight local JPEG preview data URL for the guest's own
 * submission history without storing multi-megabyte originals in localStorage.
 */
export function createMiniPreviewDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        resolve(drawScaledPreview(img));
      } catch {
        resolve('');
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve('');
    };
    img.src = objectUrl;
  });
}

export function loadLocalSubmissions(): LocalGuestSubmission[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalGuestSubmission[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalSubmission(entry: LocalGuestSubmission): LocalGuestSubmission[] {
  const existing = loadLocalSubmissions().filter((item) => item.id !== entry.id);
  const updated = [entry, ...existing].slice(0, MAX_SAVED_SUBMISSIONS);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Fallback without photo dataUrls if storage quota is tight
    const compact = updated.map((item) => ({ ...item, photos: [] }));
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage failures in private browsing mode
    }
  }
  return updated;
}
// #endregion
