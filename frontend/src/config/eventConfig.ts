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
  googleCalendarBaseUrl: string;
  weddingMusicPath: string;
  weddingYoutubeId: string;
  youtubeEmbedBaseUrl: string;
  dressCode: string;
  coupleNamesAm: string;
  eventDateDisplayAm: string;
  eventTimeDisplayAm: string;
  venueNameAm: string;
  venueCityAm: string;
  venueAddressAm: string;
  dressCodeAm: string;
}

export interface GalleryItem {
  id: string;
  chapter: 'photoshoot' | 'memories';
  title: string;
  caption: string;
  dateLabel: string;
  titleAm?: string;
  captionAm?: string;
  dateLabelAm?: string;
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

function readEnvText(value: unknown, fallback: string): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeVideoId(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  let clean = '';
  for (const ch of raw.trim()) {
    const isOk =
      (ch >= 'a' && ch <= 'z') ||
      (ch >= 'A' && ch <= 'Z') ||
      (ch >= '0' && ch <= '9') ||
      ch === '-' ||
      ch === '_';
    if (isOk && clean.length < 32) {
      clean += ch;
    }
  }
  return clean;
}

export function getEventConfig(): EventDisplayConfig {
  const env = import.meta.env;
  const coupleNames = readEnvText(env.VITE_COUPLE_NAMES, 'Mike & J');
  const eventDateDisplay = readEnvText(env.VITE_EVENT_DATE_DISPLAY, 'Sunday, Jan 10, 2027');
  const eventTimeDisplay = readEnvText(env.VITE_EVENT_TIME_DISPLAY, '8:30 AM — Afternoon');
  const venueName = readEnvText(env.VITE_VENUE_NAME, 'Gerji Mariam');
  const venueCity = readEnvText(env.VITE_VENUE_CITY, 'Addis Ababa');
  const venueAddress = readEnvText(env.VITE_VENUE_ADDRESS, 'Gerji Mariam, On Road to Gerji Roba');
  const dressCode = readEnvText(env.VITE_DRESS_CODE, 'Church Formal (Orthodox Church)');

  return {
    apiBaseUrl: stripTrailingSlashes(readEnvText(env.VITE_API_BASE_URL, '')),
    requirePasscode: String(env.VITE_REQUIRE_PASSCODE ?? '').toLowerCase() === 'true',
    coupleNames,
    monogram: readEnvText(env.VITE_COUPLE_MONOGRAM, 'M & J'),
    eventDateIso: readEnvText(env.VITE_EVENT_DATE_ISO, '2027-01-10T08:30:00'),
    eventDateDisplay,
    eventTimeDisplay,
    venueName,
    venueCity,
    venueAddress,
    venueMapUrl: readSafeHttpUrl(env.VITE_VENUE_MAP_URL),
    googleCalendarBaseUrl: readSafeHttpUrl(env.VITE_GOOGLE_CALENDAR_BASE_URL),
    weddingMusicPath: readEnvText(env.VITE_WEDDING_MUSIC_PATH, ''),
    weddingYoutubeId: sanitizeVideoId(env.VITE_WEDDING_YOUTUBE_ID),
    youtubeEmbedBaseUrl: readSafeHttpUrl(env.VITE_YOUTUBE_EMBED_BASE_URL),
    dressCode,
    coupleNamesAm: readEnvText(env.VITE_COUPLE_NAMES_AM, coupleNames),
    eventDateDisplayAm: readEnvText(env.VITE_EVENT_DATE_DISPLAY_AM, eventDateDisplay),
    eventTimeDisplayAm: readEnvText(env.VITE_EVENT_TIME_DISPLAY_AM, eventTimeDisplay),
    venueNameAm: readEnvText(env.VITE_VENUE_NAME_AM, venueName),
    venueCityAm: readEnvText(env.VITE_VENUE_CITY_AM, venueCity),
    venueAddressAm: readEnvText(env.VITE_VENUE_ADDRESS_AM, venueAddress),
    dressCodeAm: readEnvText(env.VITE_DRESS_CODE_AM, dressCode),
  };
}

export function readQrLaunchParams(): { source: string; code: string } {
  const params = new URLSearchParams(window.location.search);
  const source = (params.get('source') ?? '').trim().slice(0, 32) || 'web';
  const code = (params.get('code') ?? '').trim().slice(0, 64);
  return { source, code };
}
// #endregion
