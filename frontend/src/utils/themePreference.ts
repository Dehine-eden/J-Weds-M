// #region Theme Preference Types & Constants
export type ColorSchemeOverride = 'light' | 'dark' | null;
export type ResolvedScheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';
// #endregion

// #region Color Scheme Persistence & Toggle Helpers
/**
 * Reads the persisted color-scheme override from localStorage.
 * Returns null when the user has not pinned light or dark (follow OS).
 */
export function readStoredColorScheme(): ColorSchemeOverride {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Queries the active operating system color-scheme preference.
 */
export function getSystemColorScheme(): ResolvedScheme {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Computes the effective light/dark appearance from an optional user override and OS setting.
 */
export function resolveEffectiveScheme(
  override: ColorSchemeOverride,
  systemScheme: ResolvedScheme,
): ResolvedScheme {
  return override ?? systemScheme;
}

/**
 * Synchronizes the document <meta name="color-scheme"> element so CSS light-dark()
 * responds immediately without animating unrelated layout properties.
 */
export function applyColorSchemeMeta(override: ColorSchemeOverride): void {
  if (typeof document === 'undefined') {
    return;
  }
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', override ?? 'light dark');
  }
}

/**
 * Two-state smart toggle: switches to the opposite of the currently displayed scheme.
 * When the toggled target matches the OS preference, removes any stored override so the
 * site returns to following OS changes automatically.
 */
export function toggleColorScheme(
  currentOverride: ColorSchemeOverride,
  systemScheme: ResolvedScheme,
): ColorSchemeOverride {
  const effective = resolveEffectiveScheme(currentOverride, systemScheme);
  const nextTarget: ResolvedScheme = effective === 'dark' ? 'light' : 'dark';
  const nextOverride: ColorSchemeOverride = nextTarget === systemScheme ? null : nextTarget;

  try {
    if (nextOverride === null) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, nextOverride);
    }
  } catch {
    // Ignore storage quota or private-browsing write restrictions.
  }

  applyColorSchemeMeta(nextOverride);
  return nextOverride;
}

export function getColorSchemeStorageKey(): string {
  return STORAGE_KEY;
}
// #endregion
