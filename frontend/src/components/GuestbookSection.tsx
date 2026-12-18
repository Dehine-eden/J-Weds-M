import { useEffect, useState } from 'react';
import type { LocalGuestSubmission } from '../utils/localSubmissions';
import { fetchPublicWishes, type PublicWishItem } from '../utils/uploadClient';
import { TibebBand } from './TibebOrnament';

// #region Guestbook Types & Formatting Helpers
interface GuestbookSectionProps {
  apiBaseUrl: string;
  mySubmissions: LocalGuestSubmission[];
  refreshTick: number;
}

const WISHES_PER_PAGE = 6;

function formatWishDate(iso: string): string {
  if (!iso) {
    return 'Just now';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Just now';
  }
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatPhotoBadge(count: number): string {
  if (count <= 0) {
    return '';
  }
  return count === 1 ? '1 original photo shared' : `${count} original photos shared`;
}
// #endregion

// #region Personal Sent Wishes & Photos Subcomponent
function MySentHistory({ submissions }: { submissions: LocalGuestSubmission[] }) {
  if (submissions.length === 0) {
    return null;
  }

  return (
    <section className="section-card" data-reveal="" aria-labelledby="my-sent-heading">
      <div className="section-header">
        <TibebBand variant="divider" />
        <p className="eyebrow-label">Saved on This Device</p>
        <h2 id="my-sent-heading" className="section-title">
          Your Sent Wishes &amp; Photos
        </h2>
        <p className="section-subtitle">
          Only visible to you on this phone so guests&apos; personal photos stay private.
        </p>
      </div>

      <div className="my-sent-list">
        {submissions.map((item) => (
          <article key={item.id} className="my-sent-card">
            <header className="guestbook-card-head">
              <strong>{item.guestName}</strong>
              <span>{formatWishDate(item.createdAt)}</span>
            </header>

            {item.wishMessage && <p className="guestbook-message">{item.wishMessage}</p>}

            {item.photos.length > 0 && (
              <div className="my-sent-photos-grid">
                {item.photos.map((photo, idx) =>
                  photo.dataUrl ? (
                    <img
                      key={`${item.id}-${idx}`}
                      src={photo.dataUrl}
                      alt={photo.name}
                      className="my-sent-thumb"
                    />
                  ) : (
                    <span key={`${item.id}-${idx}`} className="my-sent-file-pill">
                      {photo.name}
                    </span>
                  )
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
// #endregion

// #region Public Guestbook Wishes Subcomponent
export function GuestbookSection({
  apiBaseUrl,
  mySubmissions,
  refreshTick,
}: GuestbookSectionProps) {
  const [wishes, setWishes] = useState<PublicWishItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetchPublicWishes(apiBaseUrl)
      .then((items) => {
        if (!cancelled) {
          setWishes(items);
          setPage(1);
        }
      })
      .catch(() => {
        // Leave empty state gracefully when offline
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, refreshTick]);

  const totalPages = Math.max(1, Math.ceil(wishes.length / WISHES_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * WISHES_PER_PAGE;
  const pageItems = wishes.slice(pageStart, pageStart + WISHES_PER_PAGE);

  return (
    <>
      <MySentHistory submissions={mySubmissions} />

      <section
        id="guestbook"
        className="section-card"
        data-reveal=""
        aria-labelledby="guestbook-heading"
      >
        <div className="section-header">
          <TibebBand variant="divider" />
          <p className="eyebrow-label">Love &amp; Blessings</p>
          <h2 id="guestbook-heading" className="section-title">
            Wedding Wishes Guestbook
          </h2>
          <p className="section-subtitle">
            Warm words and blessings shared by family and friends.
          </p>
        </div>

        {loading ? (
          <p className="guestbook-empty">Loading wishes…</p>
        ) : wishes.length === 0 ? (
          <p className="guestbook-empty">Be the first to leave a wedding wish above!</p>
        ) : (
          <div className="guestbook-grid">
            {pageItems.map((wish) => {
              const photoBadge = formatPhotoBadge(wish.photoCount);
              return (
                <article key={wish.submissionId} className="guestbook-card">
                  <header className="guestbook-card-head">
                    <strong>{wish.guestName}</strong>
                    <span>{formatWishDate(wish.createdAt)}</span>
                  </header>
                  <p className="guestbook-message">
                    {wish.wishMessage || 'Celebrated with photo memories'}
                  </p>
                  {photoBadge && <span className="guestbook-photo-badge">{photoBadge}</span>}
                </article>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="pagination-bar" aria-label="Guestbook pages">
            <button
              type="button"
              className="page-btn"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span className="lightbox-counter">
              Page {safePage} of {totalPages}
            </span>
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
      </section>
    </>
  );
}
// #endregion
