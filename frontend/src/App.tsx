import { useEffect, useMemo, useState } from 'react';
import { EnvelopeIntro } from './components/EnvelopeIntro';
import { GuestbookSection } from './components/GuestbookSection';
import { InvitationCard } from './components/InvitationCard';
import { LanguageToggle } from './components/LanguageToggle';
import { PhotoGallery } from './components/PhotoGallery';
import { ScheduleSection } from './components/ScheduleSection';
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

// #region App Shell Component
const galleryManifest = manifestJson as GalleryManifest;

export function App() {
  const config = useMemo(() => getEventConfig(), []);
  const launchParams = useMemo(() => readQrLaunchParams(), []);
  const isQrArrival = launchParams.source === 'qr';
  const [introOpen, setIntroOpen] = useState(true);
  const [lang, setLang] = useState<Language>(() => resolveInitialLanguage());
  const [mySubmissions, setMySubmissions] = useState<LocalGuestSubmission[]>(() =>
    loadLocalSubmissions()
  );
  const [guestbookRefreshTick, setGuestbookRefreshTick] = useState(0);

  useScrollReveal(!introOpen);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  function handleLanguageChange(nextLang: Language): void {
    setLang(nextLang);
    saveLanguagePreference(nextLang);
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
        onChangeLang={handleLanguageChange}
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
        <LanguageToggle lang={lang} onChange={handleLanguageChange} />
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
          onWishSubmitted={handleWishSubmitted}
        />
        <GuestbookSection
          apiBaseUrl={config.apiBaseUrl}
          mySubmissions={mySubmissions}
          refreshTick={guestbookRefreshTick}
          lang={lang}
          copy={copy.guestbook}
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
