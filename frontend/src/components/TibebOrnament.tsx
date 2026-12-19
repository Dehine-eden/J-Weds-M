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
 * Casual, organic layered wave border framing the top hero portrait in warm
 * ivory, champagne gold, toasted umber, and subtle burgundy accents.
 */
export function HeroOrganicBorder() {
  return (
    <svg
      className="hero-organic-border"
      viewBox="0 0 380 506"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {/* Top-left layered waves & pebble droplets */}
      <path
        d="M-4 -4 L168 -4 C144 28 118 20 100 44 C82 68 92 98 62 118 C32 138 18 168 -4 196 Z"
        fill="var(--bg-ivory)"
        fillOpacity="0.92"
      />
      <path
        d="M-4 -4 L128 -4 C106 24 84 26 70 50 C54 78 58 104 34 126 C18 140 8 158 -4 172 Z"
        fill="var(--olive-soft)"
        fillOpacity="0.72"
      />
      <path
        d="M-4 -4 L76 -4 C68 22 44 26 32 50 C20 74 26 98 -4 118 Z"
        fill="var(--gold-champagne)"
        fillOpacity="0.34"
      />
      <path
        d="M-2 14 C32 10 46 32 72 26 C96 20 112 6 142 12"
        fill="none"
        stroke="var(--olive-deep)"
        strokeOpacity="0.38"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <ellipse cx="44" cy="146" rx="7" ry="12" transform="rotate(-24 44 146)" fill="var(--olive-soft)" fillOpacity="0.75" />
      <circle cx="64" cy="128" r="4" fill="var(--gold-champagne)" fillOpacity="0.55" />

      {/* Top-right layered organic contours & delicate highlight */}
      <path
        d="M384 -4 L244 -4 C240 28 266 56 268 88 C270 124 252 152 276 184 C300 216 346 218 384 256 Z"
        fill="var(--bg-ivory)"
        fillOpacity="0.92"
      />
      <path
        d="M384 18 L296 12 C282 48 308 76 298 112 C288 148 268 170 296 196 C322 220 356 226 384 250 Z"
        fill="var(--olive-soft)"
        fillOpacity="0.68"
      />
      <path
        d="M384 52 C346 46 322 68 318 98 C314 128 338 154 328 182 C320 202 350 220 384 234 Z"
        fill="var(--gold-champagne)"
        fillOpacity="0.3"
      />
      <path
        d="M276 82 C264 114 282 142 298 168 C312 190 342 198 368 214"
        fill="none"
        stroke="var(--bg-ivory)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
      <path
        d="M312 22 C332 10 354 24 344 40 C334 54 302 34 312 22 Z"
        fill="var(--olive-sage)"
        fillOpacity="0.32"
      />
      <ellipse cx="322" cy="242" rx="6" ry="13" transform="rotate(28 322 242)" fill="var(--gold-champagne)" fillOpacity="0.4" />

      {/* Bottom-left layered soft waves */}
      <path
        d="M-4 510 L-4 322 C18 354 14 388 38 416 C64 446 82 464 118 510 Z"
        fill="var(--bg-ivory)"
        fillOpacity="0.92"
      />
      <path
        d="M-4 510 L-4 368 C14 392 12 420 34 446 C56 472 72 486 92 510 Z"
        fill="var(--olive-soft)"
        fillOpacity="0.72"
      />
      <path
        d="M-4 510 L-4 416 C12 436 28 452 46 476 C58 492 66 502 74 510 Z"
        fill="var(--accent-crimson)"
        fillOpacity="0.2"
      />
      <path
        d="M12 374 C28 402 22 428 44 452 C62 472 80 484 102 504"
        fill="none"
        stroke="var(--gold-champagne)"
        strokeWidth="1.4"
        strokeOpacity="0.6"
        strokeLinecap="round"
      />

      {/* Bottom-right subtle airy blobs */}
      <path
        d="M384 510 L292 510 C316 486 332 472 346 446 C360 420 364 392 384 374 Z"
        fill="var(--bg-ivory)"
        fillOpacity="0.9"
      />
      <path
        d="M384 510 L328 510 C342 492 356 474 366 450 C374 432 378 414 384 404 Z"
        fill="var(--olive-soft)"
        fillOpacity="0.65"
      />
      <ellipse cx="322" cy="468" rx="5" ry="9" transform="rotate(36 322 468)" fill="var(--gold-champagne)" fillOpacity="0.42" />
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
