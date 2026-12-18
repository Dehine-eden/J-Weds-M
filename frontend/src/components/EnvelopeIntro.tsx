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
      <div className="envelope-card">
        <div className="envelope-botanical" aria-hidden="true">
          <svg viewBox="0 0 120 40" width="120" height="40" fill="none">
            <path
              d="M12 24C28 24 42 18 60 10C78 18 92 24 108 24"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M36 19C34 12 39 8 44 12C40 16 38 18 36 19ZM84 19C86 12 81 8 76 12C80 16 82 18 84 19Z"
              fill="currentColor"
              fillOpacity="0.35"
            />
          </svg>
        </div>

        <p className="intro-kicker">
          {isQrArrival ? 'Welcome to Our Celebration' : 'Save the Date & Wedding Invitation'}
        </p>

        <h1 className="intro-monogram">{monogram}</h1>
        <p className="intro-names">{coupleNames}</p>
        <p className="intro-meta">
          {dateDisplay} · {venueCity}
        </p>

        <div className="intro-actions">
          <SlideToOpenControl opening={opening} onUnlock={() => setOpening(true)} />

          <button type="button" className="ghost-skip-btn" onClick={onOpened}>
            Skip intro
          </button>
        </div>
      </div>
    </section>
  );
}
// #endregion
