// #region Event & Gallery Configuration Types
export interface EventDisplayConfig {
  apiBaseUrl: string;
  requirePasscode: boolean;
  coupleNames: string;
  monogram: string;
  eventDateIso: string;
  eventDateDisplay: string;
  eventTimeDisplay: string;
  venueName: string;
  venueCity: string;
  venueAddress: string;
  venueMapUrl: string;
  dressCode: string;
}

export interface GalleryItem {
  id: string;
  chapter: 'photoshoot' | 'memories';
  title: string;
  caption: string;
  dateLabel: string;
  thumbPath: string;
  fullPath: string;
  width: number;
  height: number;
}

export interface GalleryManifest {
  hero: {
    thumbPath: string;
    fullPath: string;
    width: number;
    height: number;
  };
  items: GalleryItem[];
}
// #endregion

// #region Config Helpers
function stripTrailingSlashes(value: string): string {
  let out = value.trim();
  while (out.endsWith('/')) {
    out = out.slice(0, -1);
  }
  return out;
}

function readSafeHttpUrl(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? '';
  if (trimmed.length === 0) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    const isHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    return isHttp ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function getEventConfig(): EventDisplayConfig {
  const env = import.meta.env;
  return {
    apiBaseUrl: stripTrailingSlashes(env.VITE_API_BASE_URL ?? ''),
    requirePasscode: String(env.VITE_REQUIRE_PASSCODE ?? '').toLowerCase() === 'true',
    coupleNames: env.VITE_COUPLE_NAMES?.trim() || 'Elena & Mateo',
    monogram: env.VITE_COUPLE_MONOGRAM?.trim() || 'E & M',
    eventDateIso: env.VITE_EVENT_DATE_ISO?.trim() || '2027-06-19T16:30:00',
    eventDateDisplay: env.VITE_EVENT_DATE_DISPLAY?.trim() || 'Saturday, June 19, 2027',
    eventTimeDisplay: env.VITE_EVENT_TIME_DISPLAY?.trim() || '4:30 PM — Midnight',
    venueName: env.VITE_VENUE_NAME?.trim() || 'Villa Oliveto Courtyard',
    venueCity: env.VITE_VENUE_CITY?.trim() || 'Tuscany Foothills',
    venueAddress: env.VITE_VENUE_ADDRESS?.trim() || 'Via degli Ulivi 14, Olive Grove Estate',
    venueMapUrl: readSafeHttpUrl(env.VITE_VENUE_MAP_URL),
    dressCode: env.VITE_DRESS_CODE?.trim() || 'Garden Formal (Sage, Ivory & Warm Neutrals)',
  };
}

export function readQrLaunchParams(): { source: string; code: string } {
  const params = new URLSearchParams(window.location.search);
  const source = (params.get('source') ?? '').trim().slice(0, 32) || 'web';
  const code = (params.get('code') ?? '').trim().slice(0, 64);
  return { source, code };
}
// #endregion
