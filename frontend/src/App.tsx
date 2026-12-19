import { useEffect, useMemo, useState } from 'react';
import { EnvelopeIntro } from './components/EnvelopeIntro';
import { GuestbookSection } from './components/GuestbookSection';
import { InvitationCard } from './components/InvitationCard';
import { LanguageToggle } from './components/LanguageToggle';
import { PhotoGallery } from './components/PhotoGallery';
import { ScheduleSection } from './components/ScheduleSection';
import { ThemeToggle } from './components/ThemeToggle';
import { WishUploadForm } from './components/WishUploadForm';
import {
  getEventConfig,
  readQrLaunchParams,
  type GalleryManifest,
} from './config/eventConfig';
import manifestJson from './data/galleryManifest.json';
import {
  resolveInitialLanguage,
  saveLanguagePreference,
  TRANSLATIONS,
  type Language,
} from './i18n/translations';
import {
  loadLocalSubmissions,
  saveLocalSubmission,
  type LocalGuestSubmission,
} from './utils/localSubmissions';
import { useScrollReveal } from './utils/scrollReveal';
import {
  applyColorSchemeMeta,
  getColorSchemeStorageKey,
  getSystemColorScheme,
  readStoredColorScheme,
  resolveEffectiveScheme,
  toggleColorScheme,
  type ColorSchemeOverride,
  type ResolvedScheme,
} from './utils/themePreference';

// #region App Shell Component
const galleryManifest = manifestJson as GalleryManifest;

export function App() {
  const config = useMemo(() => getEventConfig(), []);
  const launchParams = useMemo(() => readQrLaunchParams(), []);
  const isQrArrival = launchParams.source === 'qr';
  const [introOpen, setIntroOpen] = useState(true);
  const [lang, setLang] = useState<Language>(() => resolveInitialLanguage());
  const [schemeOverride, setSchemeOverride] = useState<ColorSchemeOverride>(() =>
    readStoredColorScheme()
  );
  const [systemScheme, setSystemScheme] = useState<ResolvedScheme>(() =>
    getSystemColorScheme()
  );
  const [mySubmissions, setMySubmissions] = useState<LocalGuestSubmission[]>(() =>
    loadLocalSubmissions()
  );
  const [guestbookRefreshTick, setGuestbookRefreshTick] = useState(0);

  useScrollReveal(!introOpen);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Synchronize <meta name="color-scheme">, OS scheme listener, and cross-tab storage sync.
  useEffect(() => {
    applyColorSchemeMeta(schemeOverride);
  }, [schemeOverride]);

  useEffect(() => {
    if (!window.matchMedia) {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (event: MediaQueryListEvent) => {
      setSystemScheme(event.matches ? 'dark' : 'light');
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === getColorSchemeStorageKey()) {
        setSchemeOverride(readStoredColorScheme());
      }
    };
    mediaQuery.addEventListener('change', handleMediaChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const effectiveScheme = resolveEffectiveScheme(schemeOverride, systemScheme);

  function handleLanguageChange(nextLang: Language): void {
    setLang(nextLang);
    saveLanguagePreference(nextLang);
  }

  function handleThemeToggle(): void {
    setSchemeOverride((current) => toggleColorScheme(current, systemScheme));
  }

  function handleWishSubmitted(entry: LocalGuestSubmission): void {
    setMySubmissions(saveLocalSubmission(entry));
    setGuestbookRefreshTick((tick) => tick + 1);
  }

  const copy = TRANSLATIONS[lang];
  const coupleNames = lang === 'am' ? config.coupleNamesAm : config.coupleNames;
  const dateDisplay = lang === 'am' ? config.eventDateDisplayAm : config.eventDateDisplay;
  const venueCity = lang === 'am' ? config.venueCityAm : config.venueCity;

  if (introOpen) {
    return (
      <EnvelopeIntro
        coupleNames={coupleNames}
        monogram={config.monogram}
        dateDisplay={dateDisplay}
        venueCity={venueCity}
        isQrArrival={isQrArrival}
        lang={lang}
        copy={copy.intro}
        themeCopy={copy.theme}
        effectiveScheme={effectiveScheme}
        onChangeLang={handleLanguageChange}
        onToggleTheme={handleThemeToggle}
        onOpened={() => setIntroOpen(false)}
      />
    );
  }

  return (
    <div className="page-shell page-reveal-enter">
      <header className="sticky-nav" aria-label="Quick navigation">
        <span className="nav-monogram">{config.monogram}</span>
        <nav className="nav-links">
          <a href="#invitation">{copy.nav.invitation}</a>
          <a href="#schedule">{copy.nav.schedule}</a>
          <a href="#gallery">{copy.nav.gallery}</a>
          <a href="#guestbook">{copy.nav.guestbook}</a>
          <a href="#wishes" className="nav-cta">
            {copy.nav.sendWishes}
          </a>
        </nav>
        <div className="header-controls">
          <ThemeToggle
            effectiveScheme={effectiveScheme}
            copy={copy.theme}
            onToggle={handleThemeToggle}
          />
          <LanguageToggle lang={lang} onChange={handleLanguageChange} />
        </div>
      </header>

      <main className="main-stack">
        <InvitationCard
          config={config}
          hero={galleryManifest.hero}
          isQrArrival={isQrArrival}
          lang={lang}
          copy={copy.invitation}
        />
        <ScheduleSection config={config} lang={lang} copy={copy.schedule} />
        <PhotoGallery items={galleryManifest.items} copy={copy.gallery} />
        <WishUploadForm
          apiBaseUrl={config.apiBaseUrl}
          defaultPasscodeRequired={config.requirePasscode}
          initialPasscode={launchParams.code}
          source={launchParams.source}
          copy={copy.wishForm}
          galleryCopy={copy.gallery}
          onWishSubmitted={handleWishSubmitted}
        />
        <GuestbookSection
          apiBaseUrl={config.apiBaseUrl}
          mySubmissions={mySubmissions}
          refreshTick={guestbookRefreshTick}
          lang={lang}
          copy={copy.guestbook}
          galleryCopy={copy.gallery}
        />
      </main>

      <footer className="site-footer">
        <p>
          {coupleNames} · {dateDisplay}
        </p>
        <p className="footer-sub">{copy.footer.sub}</p>
      </footer>
    </div>
  );
}

export default App;
// #endregion
