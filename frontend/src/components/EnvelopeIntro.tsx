import { useEffect, useId, useState, type CSSProperties } from 'react';
import type { Language, TranslationBundle } from '../i18n/translations';
import type { ResolvedScheme } from '../utils/themePreference';
import { MusicToggleButton } from './BackgroundMusicPlayer';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle } from './ThemeToggle';
import { EthiopianCrest, FloatingPetals, TibebBand } from './TibebOrnament';

// #region Component Props & Constants
interface EnvelopeIntroProps {
  coupleNames: string;
  monogram: string;
  dateDisplay: string;
  venueCity: string;
  isQrArrival: boolean;
  lang: Language;
  copy: TranslationBundle['intro'];
  themeCopy: TranslationBundle['theme'];
  musicCopy: TranslationBundle['music'];
  effectiveScheme: ResolvedScheme;
  hasMusic: boolean;
  musicPlaying: boolean;
  onChangeLang: (nextLang: Language) => void;
  onToggleTheme: () => void;
  onToggleMusic: () => void;
  onStartMusic: () => void;
  onOpened: () => void;
}

const UNLOCK_THRESHOLD = 90;
// #endregion

// #region Slide-To-Open Subcomponent
function SlideToOpenControl({
  opening,
  slidePrompt,
  openingPrompt,
  onUnlock,
}: {
  opening: boolean;
  slidePrompt: string;
  openingPrompt: string;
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
        {opening ? openingPrompt : slidePrompt}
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
  lang,
  copy,
  themeCopy,
  musicCopy,
  effectiveScheme,
  hasMusic,
  musicPlaying,
  onChangeLang,
  onToggleTheme,
  onToggleMusic,
  onStartMusic,
  onOpened,
}: EnvelopeIntroProps) {
  const [unfolded, setUnfolded] = useState(false);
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

  const stageClass = [
    'envelope-stage',
    unfolded ? 'is-unfolded' : 'is-folded',
    opening ? 'is-exiting' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      className={opening ? 'intro-overlay is-opening' : 'intro-overlay'}
      aria-label="Wedding invitation cover"
    >
      <FloatingPetals />

      <div className="intro-top-controls">
        <div className="header-controls">
          <MusicToggleButton
            hasMusic={hasMusic}
            playing={musicPlaying}
            copy={musicCopy}
            onToggle={onToggleMusic}
          />
          <ThemeToggle
            effectiveScheme={effectiveScheme}
            copy={themeCopy}
            onToggle={onToggleTheme}
          />
          <LanguageToggle lang={lang} onChange={onChangeLang} />
        </div>
      </div>

      <div className={stageClass}>
        <div className="envelope-pocket-back" aria-hidden="true" />

        {/* Wedding letter/card pulled out slightly tilted horizontally once unfolded */}
        <div className="envelope-card envelope-letter-card" aria-hidden={!unfolded}>
          <TibebBand variant="card" />

          <div className="envelope-inner-frame">
            <div className="intro-stagger-1">
              <EthiopianCrest />
            </div>

            <p className="intro-amharic intro-stagger-1" lang="am">
              {isQrArrival ? copy.amharicQr : copy.amharicDefault}
            </p>

            <p className="intro-kicker intro-stagger-1">
              {isQrArrival ? copy.welcomeQr : copy.saveTheDate}
            </p>

            <h1 className="intro-monogram intro-stagger-2">{monogram}</h1>
            <p className="intro-names intro-stagger-2">{coupleNames}</p>
            <div className="intro-gold-divider intro-stagger-3" aria-hidden="true" />
            <p className="intro-meta intro-stagger-3">
              {dateDisplay} · {venueCity}
            </p>

            <div className="intro-actions intro-stagger-4">
              <SlideToOpenControl
                opening={opening}
                slidePrompt={copy.slidePrompt}
                openingPrompt={copy.opening}
                onUnlock={() => {
                  onStartMusic();
                  setOpening(true);
                }}
              />

              <button
                type="button"
                className="ghost-skip-btn"
                onClick={() => {
                  onStartMusic();
                  onOpened();
                }}
              >
                {copy.skipIntro}
              </button>
            </div>
          </div>

          <TibebBand variant="card" />
        </div>

        {/* Folded outer post pocket */}
        <div className="envelope-pocket-front">
          <div className="envelope-pocket-seams" aria-hidden="true" />
          <div className="folded-post-face">
            <span className="folded-post-crest" aria-hidden="true">
              <EthiopianCrest />
            </span>
            <p className="folded-post-label">{copy.postLabel}</p>
            {!unfolded && <p className="folded-post-hint">{copy.tapFlapHint}</p>}
          </div>
          <TibebBand variant="card" />
        </div>

        {/* Clickable upper triangular fold that opens the post */}
        <button
          type="button"
          className="envelope-flap-trigger"
          aria-label={copy.flapAriaLabel}
          aria-expanded={unfolded}
          disabled={unfolded}
          onClick={() => {
            setUnfolded(true);
            onStartMusic();
          }}
        >
          <span className="envelope-flap-triangle" aria-hidden="true" />
          <span className="envelope-wax-seal" aria-hidden="true">
            {monogram}
          </span>
        </button>
      </div>
    </section>
  );
}
// #endregion
