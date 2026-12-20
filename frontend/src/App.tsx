import { useEffect, useMemo, useState } from 'react';
import {
  BackgroundMusicPlayer,
  MusicToggleButton,
  useWeddingMusicState,
} from './components/BackgroundMusicPlayer';
import { EnvelopeIntro } from './components/EnvelopeIntro';
import { GuestbookSection } from './components/GuestbookSection';
import { InvitationCard } from './components/InvitationCard';
import { LanguageToggle } from './components/LanguageToggle';
import { PhotoGallery } from './components/PhotoGallery';
import { RsvpSection } from './components/RsvpSection';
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
  type TranslationBundle,
} from './i18n/translations';
import {
  loadLocalSubmissions,
  saveLocalSubmission,
  type LocalGuestSubmission,
} from './utils/localSubmissions';
import { useActiveNavSection, useScrollReveal } from './utils/scrollReveal';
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

function StickyHeaderNav({
  monogram,
  activeSection,
  navCopy,
}: {
  monogram: string;
  activeSection: string;
  navCopy: TranslationBundle['nav'];
}) {
  const links = [
    { id: 'invitation', label: navCopy.invitation, isCta: false },
    { id: 'rsvp', label: navCopy.rsvp, isCta: false },
    { id: 'schedule', label: navCopy.schedule, isCta: false },
    { id: 'gallery', label: navCopy.gallery, isCta: false },
    { id: 'guestbook', label: navCopy.guestbook, isCta: false },
    { id: 'wishes', label: navCopy.sendWishes, isCta: true },
  ];

  return (
    <nav className="nav-links" aria-label={monogram}>
      {links.map((item) => {
        const isActive = activeSection === item.id;
        const linkClass = [item.isCta ? 'nav-cta' : '', isActive ? 'is-active' : '']
          .filter(Boolean)
          .join(' ');
        return (
          <a key={item.id} href={`#${item.id}`} className={linkClass || undefined}>
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}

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
  const music = useWeddingMusicState(config);

  useScrollReveal(!introOpen);
  const activeSection = useActiveNavSection(!introOpen, [
    'invitation',
    'rsvp',
    'schedule',
    'gallery',
    'wishes',
    'guestbook',
  ]);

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

  return (
    <>
      <BackgroundMusicPlayer
        musicPath={config.weddingMusicPath}
        youtubeId={config.weddingYoutubeId}
        youtubeEmbedBaseUrl={config.youtubeEmbedBaseUrl}
        started={music.started}
        playing={music.playing}
        onPauseForVisibility={music.pause}
      />

      {introOpen ? (
        <EnvelopeIntro
          coupleNames={coupleNames}
          monogram={config.monogram}
          dateDisplay={dateDisplay}
          venueCity={venueCity}
          isQrArrival={isQrArrival}
          lang={lang}
          copy={copy.intro}
          themeCopy={copy.theme}
          musicCopy={copy.music}
          effectiveScheme={effectiveScheme}
          hasMusic={music.hasMusic}
          musicPlaying={music.playing}
          onChangeLang={handleLanguageChange}
          onToggleTheme={handleThemeToggle}
          onToggleMusic={music.toggle}
          onStartMusic={music.start}
          onOpened={() => setIntroOpen(false)}
        />
      ) : (
        <div className="page-shell page-reveal-enter">
          <header className="sticky-nav" aria-label="Quick navigation">
            <span className="nav-monogram">{config.monogram}</span>
            <StickyHeaderNav
              monogram={config.monogram}
              activeSection={activeSection}
              navCopy={copy.nav}
            />
            <div className="header-controls">
              <MusicToggleButton
                hasMusic={music.hasMusic}
                playing={music.playing}
                copy={copy.music}
                onToggle={music.toggle}
              />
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
            <RsvpSection
              apiBaseUrl={config.apiBaseUrl}
              defaultPasscodeRequired={config.requirePasscode}
              initialPasscode={launchParams.code}
              source={launchParams.source}
              copy={copy.rsvp}
            />
            <ScheduleSection config={config} lang={lang} copy={copy.schedule} />
            <PhotoGallery items={galleryManifest.items} lang={lang} copy={copy.gallery} />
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
      )}
    </>
  );
}

export default App;
// #endregion
