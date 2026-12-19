import { useEffect, useRef, useState } from 'react';
import type { Language, TranslationBundle } from '../i18n/translations';
import type { LocalGuestSubmission } from '../utils/localSubmissions';
import { fetchPublicWishes, type PublicWishItem } from '../utils/uploadClient';
import { TibebBand } from './TibebOrnament';

// #region Guestbook Types & Helpers
type SlideDirection = 'next' | 'prev';

interface GuestbookSectionProps {
  apiBaseUrl: string;
  mySubmissions: LocalGuestSubmission[];
  refreshTick: number;
  lang: Language;
  copy: TranslationBundle['guestbook'];
}

const WISHES_PER_PAGE = 1;

function formatWishDate(iso: string, lang: Language, justNowText: string): string {
  if (!iso) {
    return justNowText;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return justNowText;
  }
  const locale = lang === 'am' ? 'am-ET' : undefined;
  return date.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

function formatPhotoBadge(count: number, copy: TranslationBundle['guestbook']): string {
  if (count <= 0) {
    return '';
  }
  return count === 1 ? copy.onePhoto : `${count} ${copy.manyPhotosTail}`;
}

function resolveWishSwipe(startX: number | null, endX: number | undefined): number {
  if (startX === null || typeof endX !== 'number') {
    return 0;
  }
  const deltaX = endX - startX;
  if (deltaX <= -45) {
    return 1;
  }
  return deltaX >= 45 ? -1 : 0;
}

function wrapPageNumber(current: number, delta: number, total: number): number {
  if (total <= 1) {
    return 1;
  }
  return ((current - 1 + delta + total) % total) + 1;
}

function buildGuestbookSubtitle(
  totalCount: number,
  copy: TranslationBundle['guestbook']
): string {
  return totalCount > 0
    ? `${totalCount} ${copy.guestbookSubtitleCountTail}`
    : copy.guestbookSubtitleEmpty;
}
// #endregion

// #region Personal Sent Wishes & Photos (One At A Time)
function MySentHistory({
  submissions,
  lang,
  copy,
}: {
  submissions: LocalGuestSubmission[];
  lang: Language;
  copy: TranslationBundle['guestbook'];
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<SlideDirection>('next');
  const touchStartXRef = useRef<number | null>(null);

  if (submissions.length === 0) {
    return null;
  }

  const safeIndex = Math.min(index, submissions.length - 1);
  const current = submissions[safeIndex];
  const animClass =
    direction === 'prev' ? 'album-frame-motion is-prev' : 'album-frame-motion is-next';

  function stepMine(delta: number): void {
    setDirection(delta < 0 ? 'prev' : 'next');
    setIndex((prev) => (prev + delta + submissions.length) % submissions.length);
  }

  return (
    <section className="section-card" data-reveal="" aria-labelledby="my-sent-heading">
      <div className="section-header">
        <TibebBand variant="divider" />
        <p className="eyebrow-label">{copy.mySentEyebrow}</p>
        <h2 id="my-sent-heading" className="section-title">
          {copy.mySentTitle}
        </h2>
        <p className="section-subtitle">{copy.mySentSubtitle}</p>
      </div>

      <div
        className="wish-showcase-stage"
        onTouchStart={(event) => {
          touchStartXRef.current = event.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const delta = resolveWishSwipe(touchStartXRef.current, event.changedTouches[0]?.clientX);
          touchStartXRef.current = null;
          if (delta !== 0) {
            stepMine(delta);
          }
        }}
      >
        <div className="album-stack-backing" aria-hidden="true" />
        <article key={`${direction}-${current.id}`} className={`wish-showcase-card ${animClass}`}>
          <header className="guestbook-card-head">
            <strong>{current.guestName}</strong>
            <span>
              {formatWishDate(current.createdAt, lang, copy.justNow)} · {safeIndex + 1} /{' '}
              {submissions.length}
            </span>
          </header>

          {current.wishMessage && <p className="wish-showcase-quote">{current.wishMessage}</p>}

          {current.photos.length > 0 && (
            <div className="my-sent-photos-grid">
              {current.photos.map((photo, idx) =>
                photo.dataUrl ? (
                  <img
                    key={`${current.id}-${idx}`}
                    src={photo.dataUrl}
                    alt={photo.name}
                    className="my-sent-thumb"
                  />
                ) : (
                  <span key={`${current.id}-${idx}`} className="my-sent-file-pill">
                    {photo.name}
                  </span>
                )
              )}
            </div>
          )}
        </article>
      </div>

      {submissions.length > 1 && (
        <div className="album-controls-bar">
          <button
            type="button"
            className="page-btn"
            onClick={() => stepMine(-1)}
            aria-label="Previous sent wish"
          >
            {copy.prev}
          </button>
          <span className="lightbox-counter">
            {safeIndex + 1} {copy.ofWord} {submissions.length}
          </span>
          <button
            type="button"
            className="page-btn"
            onClick={() => stepMine(1)}
            aria-label="Next sent wish"
          >
            {copy.next}
          </button>
        </div>
      )}
    </section>
  );
}
// #endregion

// #region Public Guestbook Single-Card Stage & Controls
function GuestbookWishStage({
  loading,
  wish,
  page,
  totalCount,
  direction,
  lang,
  copy,
  onStep,
}: {
  loading: boolean;
  wish: PublicWishItem | null;
  page: number;
  totalCount: number;
  direction: SlideDirection;
  lang: Language;
  copy: TranslationBundle['guestbook'];
  onStep: (delta: number) => void;
}) {
  const touchStartXRef = useRef<number | null>(null);

  if (loading && !wish) {
    return <p className="guestbook-empty">{copy.loading}</p>;
  }
  if (!wish) {
    return <p className="guestbook-empty">{copy.empty}</p>;
  }

  const photoBadge = formatPhotoBadge(wish.photoCount, copy);
  const animClass =
    direction === 'prev' ? 'album-frame-motion is-prev' : 'album-frame-motion is-next';

  return (
    <div
      className="wish-showcase-stage"
      onTouchStart={(event) => {
        touchStartXRef.current = event.changedTouches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const delta = resolveWishSwipe(touchStartXRef.current, event.changedTouches[0]?.clientX);
        touchStartXRef.current = null;
        if (delta !== 0) {
          onStep(delta);
        }
      }}
    >
      <div className="album-stack-backing" aria-hidden="true" />
      <article key={`${direction}-${wish.submissionId}`} className={`wish-showcase-card ${animClass}`}>
        <span className="wish-quote-mark" aria-hidden="true">
          &ldquo;
        </span>
        <p className="wish-showcase-quote">{wish.wishMessage || copy.photoFallback}</p>

        <footer className="wish-showcase-footer">
          <div className="wish-showcase-author">
            <strong>— {wish.guestName}</strong>
            <span>
              {formatWishDate(wish.createdAt, lang, copy.justNow)} · {page} /{' '}
              {Math.max(1, totalCount)}
            </span>
          </div>
          {photoBadge && <span className="guestbook-photo-badge">{photoBadge}</span>}
        </footer>
      </article>
    </div>
  );
}

function GuestbookControls({
  page,
  totalPages,
  isPlaying,
  copy,
  onStep,
  onTogglePlay,
}: {
  page: number;
  totalPages: number;
  isPlaying: boolean;
  copy: TranslationBundle['guestbook'];
  onStep: (delta: number) => void;
  onTogglePlay: () => void;
}) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <div className="album-controls-bar" role="group" aria-label="Guestbook navigation">
      <button
        type="button"
        className="page-btn"
        onClick={() => onStep(-1)}
        aria-label="Previous guest wish"
      >
        {copy.prev}
      </button>

      <button type="button" className="album-play-btn" onClick={onTogglePlay}>
        {isPlaying ? copy.pauseWishes : copy.playWishes}
      </button>

      <span className="lightbox-counter">
        {page} / {totalPages}
      </span>

      <button
        type="button"
        className="page-btn"
        onClick={() => onStep(1)}
        aria-label="Next guest wish"
      >
        {copy.next}
      </button>
    </div>
  );
}
// #endregion

// #region Main Guestbook Section Component
export function GuestbookSection({
  apiBaseUrl,
  mySubmissions,
  refreshTick,
  lang,
  copy,
}: GuestbookSectionProps) {
  const [currentWish, setCurrentWish] = useState<PublicWishItem | null>(null);
  const [page, setPage] = useState(1);
  const [direction, setDirection] = useState<SlideDirection>('next');
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (refreshTick > 0) {
      setDirection('next');
      setPage(1);
    }
  }, [refreshTick]);

  useEffect(() => {
    if (!isPlaying || totalPages <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setDirection('next');
      setPage((prev) => wrapPageNumber(prev, 1, totalPages));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isPlaying, totalPages]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetchPublicWishes(apiBaseUrl, page, WISHES_PER_PAGE)
      .then((res) => {
        if (cancelled) {
          return;
        }
        setCurrentWish(res.wishes[0] ?? null);
        setTotalPages(res.totalPages);
        setTotalCount(res.totalCount);
      })
      .catch(() => {
        // Keep current displayed wish gracefully when offline
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, page, refreshTick]);

  function handleStep(delta: number): void {
    setDirection(delta < 0 ? 'prev' : 'next');
    setPage((prev) => wrapPageNumber(prev, delta, totalPages));
  }

  return (
    <>
      <MySentHistory submissions={mySubmissions} lang={lang} copy={copy} />

      <section
        id="guestbook"
        className="section-card"
        data-reveal=""
        aria-labelledby="guestbook-heading"
      >
        <div className="section-header">
          <TibebBand variant="divider" />
          <p className="eyebrow-label">{copy.guestbookEyebrow}</p>
          <h2 id="guestbook-heading" className="section-title">
            {copy.guestbookTitle}
          </h2>
          <p className="section-subtitle">{buildGuestbookSubtitle(totalCount, copy)}</p>
        </div>

        <GuestbookWishStage
          loading={loading}
          wish={currentWish}
          page={page}
          totalCount={totalCount}
          direction={direction}
          lang={lang}
          copy={copy}
          onStep={handleStep}
        />

        <GuestbookControls
          page={page}
          totalPages={totalPages}
          isPlaying={isPlaying}
          copy={copy}
          onStep={handleStep}
          onTogglePlay={() => setIsPlaying((playing) => !playing)}
        />
      </section>
    </>
  );
}
// #endregion
