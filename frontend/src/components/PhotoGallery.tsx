import { useEffect, useMemo, useRef, useState } from 'react';
import type { GalleryItem } from '../config/eventConfig';
import { LightboxDialog } from './LightboxDialog';
import { TibebBand } from './TibebOrnament';

// #region Album Types & Helpers
type ChapterFilter = 'all' | 'photoshoot' | 'memories';
type SlideDirection = 'next' | 'prev';

interface PhotoGalleryProps {
  items: GalleryItem[];
}

function stepAlbumIndex(current: number, delta: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return (current + delta + total) % total;
}

function resolveAlbumSwipe(startX: number | null, endX: number | undefined): number {
  if (startX === null || typeof endX !== 'number') {
    return 0;
  }
  const deltaX = endX - startX;
  if (deltaX <= -45) {
    return 1;
  }
  return deltaX >= 45 ? -1 : 0;
}
// #endregion

// #region Single-Album Stage Subcomponent
function AlbumStage({
  item,
  index,
  total,
  chapter,
  direction,
  onStep,
  onOpenLightbox,
}: {
  item: GalleryItem;
  index: number;
  total: number;
  chapter: ChapterFilter;
  direction: SlideDirection;
  onStep: (delta: number) => void;
  onOpenLightbox: () => void;
}) {
  const touchStartXRef = useRef<number | null>(null);
  const animClass =
    direction === 'prev' ? 'album-frame-motion is-prev' : 'album-frame-motion is-next';

  return (
    <div
      className="album-stage-wrap"
      onTouchStart={(event) => {
        touchStartXRef.current = event.changedTouches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const delta = resolveAlbumSwipe(touchStartXRef.current, event.changedTouches[0]?.clientX);
        touchStartXRef.current = null;
        if (delta !== 0) {
          onStep(delta);
        }
      }}
    >
      <div className="album-stack-backing" aria-hidden="true" />

      <div key={`${chapter}-${item.id}`} className={`album-active-card ${animClass}`}>
        <button
          type="button"
          className="album-photo-trigger"
          onClick={onOpenLightbox}
          aria-label={`Open ${item.title} in full screen`}
        >
          <img
            src={item.fullPath}
            alt={item.title}
            width={item.width}
            height={item.height}
            loading="eager"
            decoding="async"
            className="album-hero-img"
          />
          <span className="album-expand-pill" aria-hidden="true">
            Tap to enlarge
          </span>
        </button>

        <div className="album-caption-bar">
          <div className="album-caption-text">
            <span className="gallery-date-tag">
              {item.dateLabel} · {index + 1} / {total}
            </span>
            <h3 className="album-photo-title">{item.title}</h3>
            <p className="album-photo-subtitle">{item.caption}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
// #endregion

// #region Filmstrip Selector Subcomponent
function AlbumFilmstrip({
  items,
  activeIndex,
  onSelect,
}: {
  items: GalleryItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="album-filmstrip" role="listbox" aria-label="Choose album photograph">
      {items.map((item, idx) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={idx === activeIndex}
          className={idx === activeIndex ? 'filmstrip-thumb-btn is-active' : 'filmstrip-thumb-btn'}
          onClick={() => onSelect(idx)}
          aria-label={`View ${item.title}`}
        >
          <img
            src={item.thumbPath}
            alt=""
            width={84}
            height={64}
            loading="lazy"
            decoding="async"
          />
        </button>
      ))}
    </div>
  );
}
// #endregion

// #region Main Single-Album Gallery Component
export function PhotoGallery({ items }: PhotoGalleryProps) {
  const [chapter, setChapter] = useState<ChapterFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<SlideDirection>('next');
  const [isPlaying, setIsPlaying] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filteredItems = useMemo(() => {
    if (chapter === 'all') {
      return items;
    }
    return items.filter((item) => item.chapter === chapter);
  }, [items, chapter]);

  const safeIndex = Math.min(activeIndex, Math.max(0, filteredItems.length - 1));
  const currentItem = filteredItems[safeIndex] ?? null;

  useEffect(() => {
    if (!isPlaying || lightboxIndex !== null || filteredItems.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setDirection('next');
      setActiveIndex((prev) => stepAlbumIndex(prev, 1, filteredItems.length));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPlaying, lightboxIndex, filteredItems.length]);

  function selectChapter(next: ChapterFilter): void {
    setChapter(next);
    setDirection('next');
    setActiveIndex(0);
    setIsPlaying(false);
    setLightboxIndex(null);
  }

  function stepAlbum(delta: number): void {
    setDirection(delta < 0 ? 'prev' : 'next');
    setActiveIndex((prev) => stepAlbumIndex(prev, delta, filteredItems.length));
  }

  function jumpToIndex(nextIndex: number): void {
    setDirection(nextIndex < safeIndex ? 'prev' : 'next');
    setActiveIndex(nextIndex);
  }

  return (
    <section
      id="gallery"
      className="section-card section-wash-album"
      data-reveal=""
      aria-labelledby="gallery-heading"
    >
      <div className="section-header">
        <TibebBand variant="divider" />
        <p className="eyebrow-label">Our Journey in Frames</p>
        <h2 id="gallery-heading" className="section-title">
          Photoshoot &amp; Memorable Moments
        </h2>
        <p className="section-subtitle">
          Flip through our wedding album one frame at a time, or tap any photo to zoom in.
        </p>
      </div>

      <div className="gallery-filter-bar" role="tablist" aria-label="Album chapters">
        <button
          type="button"
          role="tab"
          aria-selected={chapter === 'all'}
          className={chapter === 'all' ? 'filter-pill is-active' : 'filter-pill'}
          onClick={() => selectChapter('all')}
        >
          All Memories ({items.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={chapter === 'photoshoot'}
          className={chapter === 'photoshoot' ? 'filter-pill is-active' : 'filter-pill'}
          onClick={() => selectChapter('photoshoot')}
        >
          Photoshoot
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={chapter === 'memories'}
          className={chapter === 'memories' ? 'filter-pill is-active' : 'filter-pill'}
          onClick={() => selectChapter('memories')}
        >
          Memorable Pictures
        </button>
      </div>

      {currentItem && (
        <>
          <AlbumStage
            item={currentItem}
            index={safeIndex}
            total={filteredItems.length}
            chapter={chapter}
            direction={direction}
            onStep={stepAlbum}
            onOpenLightbox={() => setLightboxIndex(safeIndex)}
          />

          <div className="album-controls-bar">
            <button
              type="button"
              className="page-btn"
              onClick={() => stepAlbum(-1)}
              aria-label="Previous album photo"
            >
              ← Prev
            </button>

            <button
              type="button"
              className="album-play-btn"
              onClick={() => setIsPlaying((playing) => !playing)}
            >
              {isPlaying ? 'Pause Slideshow' : 'Play Slideshow'}
            </button>

            <button
              type="button"
              className="page-btn"
              onClick={() => stepAlbum(1)}
              aria-label="Next album photo"
            >
              Next →
            </button>
          </div>

          <AlbumFilmstrip
            items={filteredItems}
            activeIndex={safeIndex}
            onSelect={jumpToIndex}
          />
        </>
      )}

      <LightboxDialog
        items={filteredItems}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={(nextIdx) => {
          jumpToIndex(nextIdx);
          setLightboxIndex(nextIdx);
        }}
      />
    </section>
  );
}
// #endregion
