import { useMemo, useState } from 'react';
import type { GalleryItem } from '../config/eventConfig';
import { LightboxDialog } from './LightboxDialog';
import { TibebBand } from './TibebOrnament';

// #region Gallery Types & Constants
type ChapterFilter = 'all' | 'photoshoot' | 'memories';

const PAGE_SIZE = 6;

interface PhotoGalleryProps {
  items: GalleryItem[];
}
// #endregion

// #region Paginated Gallery Component
export function PhotoGallery({ items }: PhotoGalleryProps) {
  const [chapter, setChapter] = useState<ChapterFilter>('all');
  const [page, setPage] = useState(1);
  const [activeLightboxIndex, setActiveLightboxIndex] = useState<number | null>(null);

  const filteredItems = useMemo(() => {
    if (chapter === 'all') {
      return items;
    }
    return items.filter((item) => item.chapter === chapter);
  }, [items, chapter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageItems = filteredItems.slice(pageStart, pageStart + PAGE_SIZE);

  function selectChapter(next: ChapterFilter): void {
    setChapter(next);
    setPage(1);
    setActiveLightboxIndex(null);
  }

  return (
    <section
      id="gallery"
      className="section-card"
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
          Tap any photograph to open full-screen view and swipe through our favorite memories.
        </p>
      </div>

      <div className="gallery-filter-bar" role="tablist" aria-label="Gallery chapters">
        <button
          type="button"
          role="tab"
          aria-selected={chapter === 'all'}
          className={chapter === 'all' ? 'filter-pill is-active' : 'filter-pill'}
          onClick={() => selectChapter('all')}
        >
          All ({items.length})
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

      <div className="gallery-grid">
        {pageItems.map((item, idx) => {
          const globalFilteredIndex = pageStart + idx;
          return (
            <button
              key={item.id}
              type="button"
              className="gallery-card"
              onClick={() => setActiveLightboxIndex(globalFilteredIndex)}
              aria-label={`Open ${item.title}`}
            >
              <div className="gallery-thumb-wrap">
                <img
                  src={item.thumbPath}
                  alt={item.title}
                  width={item.width}
                  height={item.height}
                  loading="lazy"
                  decoding="async"
                  className="gallery-thumb-img"
                />
              </div>
              <div className="gallery-card-meta">
                <span className="gallery-date-tag">{item.dateLabel}</span>
                <strong className="gallery-card-title">{item.title}</strong>
              </div>
            </button>
          );
        })}
      </div>

      {totalPages > 1 && (
        <nav className="pagination-bar" aria-label="Gallery pages">
          <button
            type="button"
            className="page-btn"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>

          <div className="page-numbers">
            {Array.from({ length: totalPages }, (_, index) => {
              const pageNumber = index + 1;
              return (
                <button
                  key={pageNumber}
                  type="button"
                  aria-current={pageNumber === safePage ? 'page' : undefined}
                  className={pageNumber === safePage ? 'page-num is-active' : 'page-num'}
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="page-btn"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </button>
        </nav>
      )}

      <LightboxDialog
        items={filteredItems}
        activeIndex={activeLightboxIndex}
        onClose={() => setActiveLightboxIndex(null)}
        onNavigate={(nextIndex) => setActiveLightboxIndex(nextIndex)}
      />
    </section>
  );
}
// #endregion
