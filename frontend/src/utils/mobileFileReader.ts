// #region Mobile File Materialization Helpers
function readViaFileReader(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('FileReader did not produce an ArrayBuffer.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed.'));
    reader.readAsArrayBuffer(file);
  });
}

const MAX_CANVAS_EDGE = 4096;

function computeSafeCanvasSize(naturalWidth: number, naturalHeight: number): { width: number; height: number } {
  const safeW = Math.max(1, naturalWidth);
  const safeH = Math.max(1, naturalHeight);
  const maxEdge = Math.max(safeW, safeH);
  if (maxEdge <= MAX_CANVAS_EDGE) {
    return { width: safeW, height: safeH };
  }
  const scale = MAX_CANVAS_EDGE / maxEdge;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

function readViaImageCanvas(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const { width, height } = computeSafeCanvasSize(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Canvas context unavailable.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(objectUrl);
          if (!blob) {
            reject(new Error('Canvas blob export returned null.'));
            return;
          }
          resolve(
            new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: file.lastModified,
            })
          );
        },
        'image/jpeg',
        0.95
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image element could not decode device file.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Materializes a mobile <input type="file"> handle into an in-memory File immediately
 * so expiring Android content:// Photo Picker grants cannot trigger NotReadableError later.
 * Falls through arrayBuffer -> FileReader -> full-resolution Image decode before failing.
 */
export async function materializeMobilePhotoFile(
  rawFile: File,
  resolvedMime: string
): Promise<File> {
  try {
    const buffer = await rawFile.arrayBuffer();
    return new File([buffer], rawFile.name, {
      type: resolvedMime,
      lastModified: rawFile.lastModified,
    });
  } catch {
    // Fall back to FileReader / Image decode below when Android Photo Picker rejects arrayBuffer().
  }

  try {
    const buffer = await readViaFileReader(rawFile);
    return new File([buffer], rawFile.name, {
      type: resolvedMime,
      lastModified: rawFile.lastModified,
    });
  } catch {
    // Fall back to Skia/Image decoding below for virtual MediaProvider picker items.
  }

  try {
    return await readViaImageCanvas(rawFile);
  } catch {
    throw new Error(
      `Could not read "${rawFile.name}" from your device storage. If this photo is stored in Google Photos / OneDrive cloud, tap Download on it first or share from your local Camera folder.`
    );
  }
}
// #endregion
