import type { TranslationBundle } from '../i18n/translations';
import type { ResolvedScheme } from '../utils/themePreference';

// #region Theme Toggle Props & Icons
interface ThemeToggleProps {
  effectiveScheme: ResolvedScheme;
  copy: TranslationBundle['theme'];
  onToggle: () => void;
}

function SunIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}
// #endregion

// #region Theme Toggle Component
export function ThemeToggle({ effectiveScheme, copy, onToggle }: ThemeToggleProps) {
  const isDark = effectiveScheme === 'dark';
  const label = isDark ? copy.switchToLight : copy.switchToDark;
  const shortText = isDark ? copy.lightLabel : copy.darkLabel;

  return (
    <button
      type="button"
      className="theme-toggle-btn"
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      onClick={onToggle}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
      <span className="theme-toggle-label">{shortText}</span>
    </button>
  );
}
// #endregion
