import type { EventDisplayConfig } from '../config/eventConfig';

// #region Calendar ICS Helpers
function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

function formatUtcIcsDate(date: Date): string {
  return [
    date.getUTCFullYear(),
    padTwo(date.getUTCMonth() + 1),
    padTwo(date.getUTCDate()),
    'T',
    padTwo(date.getUTCHours()),
    padTwo(date.getUTCMinutes()),
    padTwo(date.getUTCSeconds()),
    'Z',
  ].join('');
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;')
    .replaceAll('\n', '\\n');
}

/**
 * Builds a Google Calendar event creation URL pre-populated with wedding event details
 * using the deployment-configured calendar base origin.
 */
export function buildGoogleCalendarUrl(config: EventDisplayConfig): string {
  if (!config.googleCalendarBaseUrl) {
    return '';
  }
  const start = new Date(config.eventDateIso);
  if (Number.isNaN(start.getTime())) {
    return '';
  }
  const end = new Date(start.getTime() + 6 * 60 * 60 * 1000);
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${config.coupleNames} Wedding Celebration`,
    dates: `${formatUtcIcsDate(start)}/${formatUtcIcsDate(end)}`,
    location: `${config.venueName}, ${config.venueAddress}`,
    details: `Dress code: ${config.dressCode}`,
  });
  const separator = config.googleCalendarBaseUrl.includes('?') ? '&' : '?';
  return `${config.googleCalendarBaseUrl}${separator}${query.toString()}`;
}

/**
 * Generates and downloads an offline-compatible .ics calendar invite
 * when no Google Calendar base URL is configured.
 */
export function downloadWeddingIcs(config: EventDisplayConfig): void {
  const start = new Date(config.eventDateIso);
  if (Number.isNaN(start.getTime())) {
    return;
  }
  const end = new Date(start.getTime() + 6 * 60 * 60 * 1000);
  const uid = `${crypto.randomUUID()}@wedding-invite.local`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wedding Invitation//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatUtcIcsDate(new Date())}`,
    `DTSTART:${formatUtcIcsDate(start)}`,
    `DTEND:${formatUtcIcsDate(end)}`,
    `SUMMARY:${escapeIcsText(`${config.coupleNames} Wedding Celebration`)}`,
    `LOCATION:${escapeIcsText(`${config.venueName}, ${config.venueAddress}`)}`,
    `DESCRIPTION:${escapeIcsText(`Dress code: ${config.dressCode}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = 'wedding-invitation.ics';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
// #endregion
