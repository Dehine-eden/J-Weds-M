import { useEffect, useState } from 'react';
import type { EventDisplayConfig, GalleryManifest } from '../config/eventConfig';
import type { Language, TranslationBundle } from '../i18n/translations';
import { buildGoogleCalendarUrl, downloadWeddingIcs } from '../utils/calendar';
import { EthiopianCrest, HeroOrganicBorder, TibebBand } from './TibebOrnament';

// #region Countdown Helpers
interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLiveOrPast: boolean;
}

function computeCountdown(targetIso: string): CountdownParts {
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isLiveOrPast: true };
  }
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isLiveOrPast: true };
  }
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, isLiveOrPast: false };
}
// #endregion

// #region Component Props
interface InvitationCardProps {
  config: EventDisplayConfig;
  hero: GalleryManifest['hero'];
  isQrArrival: boolean;
  lang: Language;
  copy: TranslationBundle['invitation'];
}
// #endregion

// #region Venue Map Embed Subcomponent
function VenueMapEmbed({
  embedUrl,
  mapUrl,
  openMapLabel,
  venueName,
  venueAddress,
}: {
  embedUrl: string;
  mapUrl: string;
  openMapLabel: string;
  venueName: string;
  venueAddress: string;
}) {
  if (!embedUrl) {
    return null;
  }
  return (
    <div className="venue-map-embed-wrap">
      <iframe
        src={embedUrl}
        title={`${venueName} — ${venueAddress}`}
        className="venue-map-embed-frame"
        loading="lazy"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
      {mapUrl && (
        <a
          href={mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="venue-map-overlay-btn"
        >
          {openMapLabel}
          <span aria-hidden="true">↗</span>
        </a>
      )}
    </div>
  );
}
// #endregion

// #region Invitation Card Component
export function InvitationCard({
  config,
  hero,
  isQrArrival,
  lang,
  copy,
}: InvitationCardProps) {
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    computeCountdown(config.eventDateIso)
  );

  const coupleNames = lang === 'am' ? config.coupleNamesAm : config.coupleNames;
  const dateDisplay = lang === 'am' ? config.eventDateDisplayAm : config.eventDateDisplay;
  const timeDisplay = lang === 'am' ? config.eventTimeDisplayAm : config.eventTimeDisplay;
  const venueName = lang === 'am' ? config.venueNameAm : config.venueName;
  const venueAddress = lang === 'am' ? config.venueAddressAm : config.venueAddress;
  const dressCode = lang === 'am' ? config.dressCodeAm : config.dressCode;
  const googleCalendarUrl = buildGoogleCalendarUrl(config);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(computeCountdown(config.eventDateIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [config.eventDateIso]);

  return (
    <section id="invitation" className="section-card invitation-hero" aria-labelledby="invite-heading">
      <TibebBand variant="card" />
      <div className="invitation-grid">
        <div className="hero-portrait-frame">
          <img
            src={hero.fullPath}
            alt={`${config.coupleNames} engagement photoshoot portrait`}
            width={hero.width}
            height={hero.height}
            fetchPriority="high"
            loading="eager"
            decoding="sync"
            className="hero-portrait-img"
          />
          <HeroOrganicBorder />
          <span className="hero-monogram-badge" aria-hidden="true">
            {config.monogram}
          </span>
        </div>

        <div className="invitation-copy">
          {isQrArrival && <p className="qr-welcome-pill">{copy.qrPill}</p>}
          <div className="invite-crest-ornament" aria-hidden="true">
            <EthiopianCrest />
          </div>
          <p className="invite-amharic-blessing" lang={lang}>
            {copy.amharicBlessing}
          </p>
          <p className="eyebrow-label">{copy.eyebrow}</p>
          <h1 id="invite-heading" className="couple-headline">
            {coupleNames}
          </h1>
          <p className="invite-verse">{copy.verse}</p>

          <dl className="invite-details-list">
            <div>
              <dt>{copy.dateTimeLabel}</dt>
              <dd>
                {dateDisplay} · {timeDisplay}
              </dd>
            </div>
            <div>
              <dt>{copy.venueLabel}</dt>
              <dd>
                {venueName} — {venueAddress}
              </dd>
            </div>
            <div>
              <dt>{copy.dressCodeLabel}</dt>
              <dd>{dressCode}</dd>
            </div>
          </dl>

          {countdown.isLiveOrPast ? (
            <div className="celebration-live-banner" role="status">
              {copy.liveTodayBanner}
            </div>
          ) : (
            <div className="countdown-row" aria-label="Countdown to the wedding">
              <div className="countdown-cell">
                <strong>{countdown.days}</strong>
                <span>{copy.days}</span>
              </div>
              <div className="countdown-cell">
                <strong>{countdown.hours}</strong>
                <span>{copy.hours}</span>
              </div>
              <div className="countdown-cell">
                <strong>{countdown.minutes}</strong>
                <span>{copy.minutes}</span>
              </div>
              <div className="countdown-cell">
                <strong>{countdown.seconds}</strong>
                <span>{copy.seconds}</span>
              </div>
            </div>
          )}

          <div className="invite-cta-row">
            {googleCalendarUrl ? (
              <a
                href={googleCalendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary"
              >
                {copy.addToCalendar}
              </a>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => downloadWeddingIcs(config)}
              >
                {copy.addToCalendar}
              </button>
            )}
            {!config.venueMapEmbedUrl && config.venueMapUrl && (
              <a
                href={config.venueMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                {copy.openMap}
              </a>
            )}
            <a href="#wishes" className="btn-accent">
              {copy.sharePhotosWishes}
            </a>
          </div>
        </div>
      </div>

      <VenueMapEmbed
        embedUrl={config.venueMapEmbedUrl}
        mapUrl={config.venueMapUrl}
        openMapLabel={copy.openMap}
        venueName={venueName}
        venueAddress={venueAddress}
      />
    </section>
  );
}
// #endregion
