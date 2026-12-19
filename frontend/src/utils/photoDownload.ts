// #region Photo Download Helper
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
// #endregion
