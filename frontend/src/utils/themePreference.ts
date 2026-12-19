// #region Theme Preference Types & Constants
export type ColorSchemeOverride = 'light' | 'dark' | null;
export type ResolvedScheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';
// #endregion

// #region Color Scheme Persistence & Toggle Helpers
/**
 * Reads the persisted color-scheme override from localStorage.
 * Returns null when the user has not chosen dark mode (defaults to light theme).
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
 * Returns the default initial color scheme (light theme unless guest chooses dark).
 */
export function getSystemColorScheme(): ResolvedScheme {
  return 'light';
}

/**
 * Resolves the effective appearance, defaulting cleanly to light theme.
 */
export function resolveEffectiveScheme(
  override: ColorSchemeOverride,
  _systemScheme?: ResolvedScheme,
): ResolvedScheme {
  return override ?? 'light';
}

/**
 * Synchronizes <meta name="color-scheme"> cleanly (defaults to light).
 */
export function applyColorSchemeMeta(override: ColorSchemeOverride): void {
  if (typeof document === 'undefined') {
    return;
  }
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', override ?? 'light');
  }
}

/**
 * Toggles cleanly between light (default) and dark mode, persisting guest preference.
 */
export function toggleColorScheme(
  currentOverride: ColorSchemeOverride,
  _systemScheme?: ResolvedScheme,
): ColorSchemeOverride {
  const effective = resolveEffectiveScheme(currentOverride);
  const nextTarget: ResolvedScheme = effective === 'dark' ? 'light' : 'dark';

  try {
    window.localStorage.setItem(STORAGE_KEY, nextTarget);
  } catch {
    // Ignore storage quota or private-browsing write restrictions.
  }

  applyColorSchemeMeta(nextTarget);
  return nextTarget;
}

export function getColorSchemeStorageKey(): string {
  return STORAGE_KEY;
}
// #endregion
