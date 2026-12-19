import { useEffect, useMemo, useRef, useState } from 'react';
import type { GalleryItem } from '../config/eventConfig';
import type { Language, TranslationBundle } from '../i18n/translations';
import type { LocalGuestSubmission } from '../utils/localSubmissions';
import { fetchPublicWishes, type GuestAttendance, type PublicWishItem } from '../utils/uploadClient';
import { LightboxDialog } from './LightboxDialog';
import { TibebBand } from './TibebOrnament';

// #region Guestbook Types & Helpers
type SlideDirection = 'next' | 'prev';
type GalleryPreviewCopy = Pick<
  TranslationBundle['gallery'],
  'tapToEnlarge' | 'close' | 'prevPhoto' | 'nextPhoto' | 'downloadPhoto'
>;

interface GuestbookSectionProps {
  apiBaseUrl: string;
  mySubmissions: LocalGuestSubmission[];
  refreshTick: number;
  lang: Language;
  copy: TranslationBundle['guestbook'];
  galleryCopy: GalleryPreviewCopy;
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

function formatRsvpBadge(
  attendance: GuestAttendance | undefined,
  copy: TranslationBundle['guestbook']
): string {
  if (attendance === 'attending') {
    return copy.attendanceYesBadge;
  }
  if (attendance === 'afar') {
    return copy.attendanceAfarBadge;
  }
  return '';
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

/**
 * Displays wish copy clamped to 6 visual rows with a localized See more / Show less toggle
 * whenever rendered text overflows 6 lines on the current viewport.
 */
function ExpandableWishText({
  text,
  seeMoreLabel,
  seeLessLabel,
}: {
  text: string;
  seeMoreLabel: string;
  seeLessLabel: string;
}) {
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);

  useEffect(() => {
    const el = paragraphRef.current;
    if (!el || expanded) {
      return;
    }

    const measureOverflow = () => {
      setHasOverflow(el.scrollHeight > el.clientHeight + 2);
    };

    measureOverflow();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measureOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div className="wish-quote-block">
      <p
        ref={paragraphRef}
        className={expanded ? 'wish-showcase-quote' : 'wish-showcase-quote is-clamped'}
      >
        {text}
      </p>
      {(hasOverflow || expanded) && (
        <button
          type="button"
          className="wish-expand-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? seeLessLabel : seeMoreLabel}
        </button>
      )}
    </div>
  );
}
function buildSentPreviewItems(
  submission: LocalGuestSubmission,
  dateLabel: string
): GalleryItem[] {
  return submission.photos
    .filter((photo) => Boolean(photo.dataUrl))
    .map((photo, idx) => ({
      id: `${submission.id}-photo-${idx}`,
      chapter: 'memories',
      title: photo.name || submission.guestName,
      caption: submission.wishMessage || submission.guestName,
      dateLabel,
      thumbPath: photo.dataUrl,
      fullPath: photo.dataUrl,
      width: 960,
      height: 720,
    }));
}
// #endregion

// #region Personal Sent Wishes & Photos Album Stage
function MySentPhotoAlbum({
  items,
  fallbackNames,
  galleryCopy,
  onOpenLightbox,
}: {
  items: GalleryItem[];
  fallbackNames: string[];
  galleryCopy: GalleryPreviewCopy;
  onOpenLightbox: (index: number) => void;
}) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [photoDir, setPhotoDir] = useState<SlideDirection>('next');

  if (items.length === 0 && fallbackNames.length === 0) {
    return null;
  }

  const safeIdx = Math.min(photoIdx, Math.max(0, items.length - 1));
  const activeItem = items[safeIdx] ?? null;
  const motionClass =
    photoDir === 'prev' ? 'album-frame-motion is-prev' : 'album-frame-motion is-next';

  function stepPhoto(delta: number): void {
    if (items.length <= 1) {
      return;
    }
    setPhotoDir(delta < 0 ? 'prev' : 'next');
    setPhotoIdx((prev) => (prev + delta + items.length) % items.length);
  }

  return (
    <div className="my-sent-album-shell">
      {activeItem && (
        <div key={`${photoDir}-${activeItem.id}`} className={`my-sent-album-frame ${motionClass}`}>
          <button
            type="button"
            className="album-photo-trigger"
            onClick={() => onOpenLightbox(safeIdx)}
            aria-label={`Preview ${activeItem.title} in full screen`}
          >
            <img
              src={activeItem.fullPath}
              alt={activeItem.title}
              loading="eager"
              decoding="async"
              className="album-hero-img"
            />
            <span className="album-expand-pill" aria-hidden="true">
              {galleryCopy.tapToEnlarge}
            </span>
          </button>
        </div>
      )}

      {items.length > 1 && (
        <>
          <div className="my-sent-photo-nav">
            <button
              type="button"
              className="page-btn"
              onClick={() => stepPhoto(-1)}
              aria-label={galleryCopy.prevPhoto}
            >
              {galleryCopy.prevPhoto}
            </button>
            <span className="lightbox-counter">
              {safeIdx + 1} / {items.length}
            </span>
            <button
              type="button"
              className="page-btn"
              onClick={() => stepPhoto(1)}
              aria-label={galleryCopy.nextPhoto}
            >
              {galleryCopy.nextPhoto}
            </button>
          </div>

          <div className="album-filmstrip" role="listbox" aria-label="Uploaded photo previews">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === safeIdx}
                className={idx === safeIdx ? 'filmstrip-thumb-btn is-active' : 'filmstrip-thumb-btn'}
                onClick={() => {
                  setPhotoDir(idx < safeIdx ? 'prev' : 'next');
                  setPhotoIdx(idx);
                }}
                aria-label={`Preview ${item.title}`}
              >
                <img src={item.thumbPath} alt="" width={84} height={64} decoding="async" />
              </button>
            ))}
          </div>
        </>
      )}

      {fallbackNames.length > 0 && (
        <div className="my-sent-fallback-list">
          {fallbackNames.map((name, idx) => (
            <span key={`${name}-${idx}`} className="my-sent-file-pill">
              {name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function MySentHistory({
  submissions,
  lang,
  copy,
  galleryCopy,
}: {
  submissions: LocalGuestSubmission[];
  lang: Language;
  copy: TranslationBundle['guestbook'];
  galleryCopy: GalleryPreviewCopy;
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<SlideDirection>('next');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const safeIndex = Math.min(index, Math.max(0, submissions.length - 1));
  const current = submissions[safeIndex] ?? null;

  const previewItems = useMemo(() => {
    if (!current) {
      return [];
    }
    return buildSentPreviewItems(
      current,
      formatWishDate(current.createdAt, lang, copy.justNow)
    );
  }, [current, lang, copy.justNow]);

  if (!current) {
    return null;
  }

  const fallbackNames = current.photos
    .filter((photo) => !photo.dataUrl)
    .map((photo) => photo.name);
  const animClass =
    direction === 'prev' ? 'album-frame-motion is-prev' : 'album-frame-motion is-next';

  function stepMine(delta: number): void {
    setDirection(delta < 0 ? 'prev' : 'next');
    setLightboxIdx(null);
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

          {current.wishMessage && (
            <ExpandableWishText
              key={`my-wish-${current.id}`}
              text={current.wishMessage}
              seeMoreLabel={copy.seeMore}
              seeLessLabel={copy.seeLess}
            />
          )}

          <MySentPhotoAlbum
            key={current.id}
            items={previewItems}
            fallbackNames={fallbackNames}
            galleryCopy={galleryCopy}
            onOpenLightbox={(photoIndex) => setLightboxIdx(photoIndex)}
          />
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

      <LightboxDialog
        items={previewItems}
        activeIndex={lightboxIdx}
        copy={galleryCopy}
        onClose={() => setLightboxIdx(null)}
        onNavigate={setLightboxIdx}
      />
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
  const rsvpBadge = formatRsvpBadge(wish.attendance, copy);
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
        <ExpandableWishText
          key={`public-wish-${wish.submissionId}`}
          text={wish.wishMessage || copy.photoFallback}
          seeMoreLabel={copy.seeMore}
          seeLessLabel={copy.seeLess}
        />

        <footer className="wish-showcase-footer">
          <div className="wish-showcase-author">
            <strong>— {wish.guestName}</strong>
            <span>
              {formatWishDate(wish.createdAt, lang, copy.justNow)} · {page} /{' '}
              {Math.max(1, totalCount)}
            </span>
          </div>
          {(rsvpBadge || photoBadge) && (
            <div className="wish-badges-group">
              {rsvpBadge && <span className="guestbook-rsvp-badge">{rsvpBadge}</span>}
              {photoBadge && <span className="guestbook-photo-badge">{photoBadge}</span>}
            </div>
          )}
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
  galleryCopy,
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
      <MySentHistory
        submissions={mySubmissions}
        lang={lang}
        copy={copy}
        galleryCopy={galleryCopy}
      />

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
