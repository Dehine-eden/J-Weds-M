import { useEffect, useId, useState, type CSSProperties } from 'react';

// #region Component Props & Constants
interface EnvelopeIntroProps {
  coupleNames: string;
  monogram: string;
  dateDisplay: string;
  venueCity: string;
  isQrArrival: boolean;
  onOpened: () => void;
}

const UNLOCK_THRESHOLD = 90;
// #endregion

// #region Slide-To-Open Subcomponent
function SlideToOpenControl({
  opening,
  onUnlock,
}: {
  opening: boolean;
  onUnlock: () => void;
}) {
  const sliderId = useId();
  const [slideValue, setSlideValue] = useState(0);

  function handleSlideInput(rawValue: string): void {
    if (opening) {
      return;
    }
    const nextValue = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(nextValue)) {
      return;
    }
    if (nextValue >= UNLOCK_THRESHOLD) {
      setSlideValue(100);
      onUnlock();
      return;
    }
    setSlideValue(nextValue);
  }

  function resetIfIncomplete(): void {
    if (!opening && slideValue < UNLOCK_THRESHOLD) {
      setSlideValue(0);
    }
  }

  const sliderVars = {
    '--attr-min': 0,
    '--attr-max': 100,
    '--control-value': opening ? 100 : slideValue,
  } as CSSProperties;

  const promptOpacity = opening ? 0 : Math.max(0.15, 1 - slideValue / 65);

  return (
    <div className="slide-to-open-shell">
      <label htmlFor={sliderId} className="visually-hidden">
        Slide to open wedding invitation
      </label>

      <span className="slide-to-open-label" style={{ opacity: promptOpacity }} aria-hidden="true">
        {opening ? 'Opening Invitation…' : 'Slide to Open →'}
      </span>

      <input
        id={sliderId}
        type="range"
        min={0}
        max={100}
        step={1}
        value={opening ? 100 : slideValue}
        disabled={opening}
        style={sliderVars}
        className="invite-open-slider"
        aria-valuetext={`${opening ? 100 : slideValue}% slid to open invitation`}
        onChange={(event) => handleSlideInput(event.target.value)}
        onPointerUp={resetIfIncomplete}
        onTouchEnd={resetIfIncomplete}
        onBlur={resetIfIncomplete}
      />
    </div>
  );
}
// #endregion

// #region Envelope Intro Component
export function EnvelopeIntro({
  coupleNames,
  monogram,
  dateDisplay,
  venueCity,
  isQrArrival,
  onOpened,
}: EnvelopeIntroProps) {
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!opening) {
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay = reduced ? 80 : 650;
    const timer = window.setTimeout(() => {
      onOpened();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [opening, onOpened]);

  return (
    <section
      className={opening ? 'intro-overlay is-opening' : 'intro-overlay'}
      aria-label="Wedding invitation cover"
    >
      <div className="envelope-stage">
        <div className="envelope-flap" aria-hidden="true" />

        <div className="envelope-card">
          <div className="envelope-inner-frame">
            <div className="envelope-botanical intro-stagger-1" aria-hidden="true">
              <svg viewBox="0 0 180 48" width="180" height="48" fill="none">
                <path
                  d="M18 30C44 30 66 20 90 10C114 20 136 30 162 30"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
                <path
                  d="M48 24C44 15 52 10 58 16C54 21 51 23 48 24ZM132 24C136 15 128 10 122 16C126 21 129 23 132 24Z"
                  fill="currentColor"
                  fillOpacity="0.38"
                />
                <path
                  d="M68 18C66 11 72 7 77 12C74 16 71 17 68 18ZM112 18C114 11 108 7 103 12C106 16 109 17 112 18Z"
                  fill="#b8944f"
                  fillOpacity="0.55"
                />
                <circle cx="90" cy="10" r="3" fill="#b8944f" />
              </svg>
            </div>

            <p className="intro-kicker intro-stagger-1">
              {isQrArrival ? 'Welcome to Our Celebration' : 'Save the Date & Wedding Invitation'}
            </p>

            <h1 className="intro-monogram intro-stagger-2">{monogram}</h1>
            <p className="intro-names intro-stagger-2">{coupleNames}</p>
            <div className="intro-gold-divider intro-stagger-3" aria-hidden="true" />
            <p className="intro-meta intro-stagger-3">
              {dateDisplay} · {venueCity}
            </p>

            <div className="intro-actions intro-stagger-4">
              <SlideToOpenControl opening={opening} onUnlock={() => setOpening(true)} />

              <button type="button" className="ghost-skip-btn" onClick={onOpened}>
                Skip intro
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
// #endregion
