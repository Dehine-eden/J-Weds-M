import { useMemo, useState } from 'react';
import { EnvelopeIntro } from './components/EnvelopeIntro';
import { InvitationCard } from './components/InvitationCard';
import { PhotoGallery } from './components/PhotoGallery';
import { ScheduleSection } from './components/ScheduleSection';
import { WishUploadForm } from './components/WishUploadForm';
import {
  getEventConfig,
  readQrLaunchParams,
  type GalleryManifest,
} from './config/eventConfig';
import manifestJson from './data/galleryManifest.json';

// #region App Shell Component
const galleryManifest = manifestJson as GalleryManifest;

export function App() {
  const config = useMemo(() => getEventConfig(), []);
  const launchParams = useMemo(() => readQrLaunchParams(), []);
  const isQrArrival = launchParams.source === 'qr';
  const [introOpen, setIntroOpen] = useState(true);

  if (introOpen) {
    return (
      <EnvelopeIntro
        coupleNames={config.coupleNames}
        monogram={config.monogram}
        dateDisplay={config.eventDateDisplay}
        venueCity={config.venueCity}
        isQrArrival={isQrArrival}
        onOpened={() => setIntroOpen(false)}
      />
    );
  }

  return (
    <div className="page-shell page-reveal-enter">
      <header className="sticky-nav" aria-label="Quick navigation">
        <span className="nav-monogram">{config.monogram}</span>
        <nav className="nav-links">
          <a href="#invitation">Invitation</a>
          <a href="#schedule">Schedule</a>
          <a href="#gallery">Photos</a>
          <a href="#wishes" className="nav-cta">
            Send Wishes
          </a>
        </nav>
      </header>

      <main className="main-stack">
        <InvitationCard config={config} hero={galleryManifest.hero} isQrArrival={isQrArrival} />
        <ScheduleSection config={config} />
        <PhotoGallery items={galleryManifest.items} />
        <WishUploadForm
          apiBaseUrl={config.apiBaseUrl}
          defaultPasscodeRequired={config.requirePasscode}
          initialPasscode={launchParams.code}
          source={launchParams.source}
        />
      </main>

      <footer className="site-footer">
        <p>
          {config.coupleNames} · {config.eventDateDisplay}
        </p>
        <p className="footer-sub">Crafted by Dehine for our celebration · Original photos archived safely</p>
      </footer>
    </div>
  );
}

export default App;
// #endregion
