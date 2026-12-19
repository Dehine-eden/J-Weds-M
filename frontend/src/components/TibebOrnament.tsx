import { useId } from 'react';

// #region Ethiopian Tibeb & Adey Abeba Decorative Components
const PETAL_SLOTS = [
  { id: 'p1', left: '10%', delay: '0s', duration: '11s', size: 14 },
  { id: 'p2', left: '24%', delay: '2.2s', duration: '13s', size: 10 },
  { id: 'p3', left: '42%', delay: '4.5s', duration: '10s', size: 16 },
  { id: 'p4', left: '64%', delay: '1.4s', duration: '12s', size: 12 },
  { id: 'p5', left: '80%', delay: '3.8s', duration: '14s', size: 15 },
  { id: 'p6', left: '92%', delay: '5.5s', duration: '11.5s', size: 11 },
];

/**
 * Geometric woven Tibeb border strip inspired by traditional Habesha textiles
 * in olive-emerald, champagne-gold, and warm burgundy accents.
 */
export function TibebBand({ variant = 'card' }: { variant?: 'card' | 'divider' }) {
  return (
    <div
      className={variant === 'divider' ? 'tibeb-band tibeb-divider' : 'tibeb-band'}
      aria-hidden="true"
    >
      <svg viewBox="0 0 360 18" width="100%" height="18" preserveAspectRatio="none">
        <rect width="360" height="18" fill="#3b2b20" />
        <path
          d="M0 9L15 2L30 9L15 16ZM30 9L45 2L60 9L45 16ZM60 9L75 2L90 9L75 16ZM90 9L105 2L120 9L105 16ZM120 9L135 2L150 9L135 16ZM150 9L165 2L180 9L165 16ZM180 9L195 2L210 9L195 16ZM210 9L225 2L240 9L225 16ZM240 9L255 2L270 9L255 16ZM270 9L285 2L300 9L285 16ZM300 9L315 2L330 9L315 16ZM330 9L345 2L360 9L345 16Z"
          fill="#c6973f"
          fillOpacity="0.9"
        />
        <path
          d="M15 5L22 9L15 13L8 9ZM45 5L52 9L45 13L38 9ZM75 5L82 9L75 13L68 9ZM105 5L112 9L105 13L98 9ZM135 5L142 9L135 13L128 9ZM165 5L172 9L165 13L158 9ZM195 5L202 9L195 13L188 9ZM225 5L232 9L225 13L218 9ZM255 5L262 9L255 13L248 9ZM285 5L292 9L285 13L278 9ZM315 5L322 9L315 13L308 9ZM345 5L352 9L345 13L338 9Z"
          fill="#8c2626"
        />
        <line x1="0" y1="1.5" x2="360" y2="1.5" stroke="#e4c37b" strokeWidth="1.2" />
        <line x1="0" y1="16.5" x2="360" y2="16.5" stroke="#e4c37b" strokeWidth="1.2" />
      </svg>
    </div>
  );
}

/**
 * Ethiopian starburst & olive filigree crest for wedding headers.
 */
export function EthiopianCrest() {
  return (
    <div className="ethiopian-crest" aria-hidden="true">
      <svg viewBox="0 0 80 80" width="54" height="54" fill="none">
        <circle
          cx="40"
          cy="40"
          r="34"
          stroke="#c6973f"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <path
          d="M40 8L46 28L66 22L52 38L72 40L52 42L66 58L46 52L40 72L34 52L14 58L28 42L8 40L28 38L14 22L34 28Z"
          fill="#c6973f"
          fillOpacity="0.18"
          stroke="#b8944f"
          strokeWidth="1.2"
        />
        <circle cx="40" cy="40" r="8" fill="#8c2626" fillOpacity="0.85" />
        <circle cx="40" cy="40" r="4" fill="#f7e6bf" />
      </svg>
    </div>
  );
}

/**
 * Single smooth wavy perimeter mask that feathers the rectangular hero portrait
 * softly into the section background with zero visible border line.
 */
export function HeroOrganicBorder() {
  const uid = useId().split(':').join('');
  const gradId = `hero-blend-grad-${uid}`;
  const blurId = `hero-blend-blur-${uid}`;

  return (
    <svg
      className="hero-organic-border"
      viewBox="0 0 440 330"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--hero-fade-top)" />
          <stop offset="100%" stopColor="var(--hero-fade-mid)" />
        </linearGradient>
        <filter id={blurId} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="6.5" />
        </filter>
      </defs>
      <path
        d="M-30 -30 H470 V360 H-30 Z
           M14 12
           C152 3, 288 20, 426 11
           C434 104, 420 226, 426 318
           C288 326, 152 310, 14 318
           C6 226, 20 104, 14 12 Z"
        fillRule="evenodd"
        fill={`url(#${gradId})`}
        filter={`url(#${blurId})`}
      />
    </svg>
  );
}

/**
 * Subtle floating golden Adey Abeba petal motes for the cover screen.
 */
export function FloatingPetals() {
  return (
    <div className="floating-petals-layer" aria-hidden="true">
      {PETAL_SLOTS.map((petal) => (
        <span
          key={petal.id}
          className="floating-petal"
          style={{
            left: petal.left,
            width: `${petal.size}px`,
            height: `${petal.size}px`,
            animationDelay: petal.delay,
            animationDuration: petal.duration,
          }}
        />
      ))}
    </div>
  );
}
// #endregion
