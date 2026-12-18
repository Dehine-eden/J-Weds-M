import { useEffect, useState } from 'react';
import type { EventDisplayConfig, GalleryManifest } from '../config/eventConfig';
import { downloadWeddingIcs } from '../utils/calendar';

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
}
// #endregion

// #region Invitation Card Component
export function InvitationCard({ config, hero, isQrArrival }: InvitationCardProps) {
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    computeCountdown(config.eventDateIso)
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(computeCountdown(config.eventDateIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [config.eventDateIso]);

  return (
    <section id="invitation" className="section-card invitation-hero" aria-labelledby="invite-heading">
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
          <span className="hero-monogram-badge" aria-hidden="true">
            {config.monogram}
          </span>
        </div>

        <div className="invitation-copy">
          {isQrArrival && (
            <p className="qr-welcome-pill">Scanned at the Celebration · Welcome</p>
          )}
          <div className="invite-crest-ornament" aria-hidden="true">
            <svg viewBox="0 0 140 24" width="140" height="24" fill="none">
              <path d="M8 12H54M86 12H132" stroke="#b8944f" strokeWidth="1" strokeOpacity="0.7" />
              <path
                d="M70 4L76 12L70 20L64 12Z"
                fill="#b8944f"
                fillOpacity="0.25"
                stroke="#b8944f"
                strokeWidth="1"
              />
            </svg>
          </div>
          <p className="eyebrow-label">Together With Their Families</p>
          <h1 id="invite-heading" className="couple-headline">
            {config.coupleNames}
          </h1>
          <p className="invite-verse">
            Joyfully invite you to share in their love, laughter, and timeless memories as they
            begin their next chapter together with God.
          </p>

          <dl className="invite-details-list">
            <div>
              <dt>Date &amp; Time</dt>
              <dd>
                {config.eventDateDisplay} · {config.eventTimeDisplay}
              </dd>
            </div>
            <div>
              <dt>Venue</dt>
              <dd>
                {config.venueName} — {config.venueAddress}
              </dd>
            </div>
            <div>
              <dt>Dress Code</dt>
              <dd>{config.dressCode}</dd>
            </div>
          </dl>

          {!countdown.isLiveOrPast && (
            <div className="countdown-row" aria-label="Countdown to the wedding">
              <div className="countdown-cell">
                <strong>{countdown.days}</strong>
                <span>Days</span>
              </div>
              <div className="countdown-cell">
                <strong>{countdown.hours}</strong>
                <span>Hours</span>
              </div>
              <div className="countdown-cell">
                <strong>{countdown.minutes}</strong>
                <span>Min</span>
              </div>
              <div className="countdown-cell">
                <strong>{countdown.seconds}</strong>
                <span>Sec</span>
              </div>
            </div>
          )}

          <div className="invite-cta-row">
            <button
              type="button"
              className="btn-primary"
              onClick={() => downloadWeddingIcs(config)}
            >
              Add to Calendar
            </button>
            {config.venueMapUrl && (
              <a
                href={config.venueMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                Open Venue Map
              </a>
            )}
            <a href="#wishes" className="btn-accent">
              Share Photos &amp; Wishes
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
// #endregion
