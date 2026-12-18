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

// #region Public Guestbook Cards & Pagination Subcomponents
function GuestbookCards({
  loading,
  wishes,
}: {
  loading: boolean;
  wishes: PublicWishItem[];
}) {
  if (loading) {
    return <p className="guestbook-empty">Loading wishes…</p>;
  }
  if (wishes.length === 0) {
    return <p className="guestbook-empty">Be the first to leave a wedding wish above!</p>;
  }

  return (
    <div className="guestbook-grid">
      {wishes.map((wish) => {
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
  );
}

function GuestbookPagination({
  page,
  totalPages,
  onSelectPage,
}: {
  page: number;
  totalPages: number;
  onSelectPage: (nextPage: number) => void;
}) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav className="pagination-bar" aria-label="Guestbook pages">
      <button
        type="button"
        className="page-btn"
        disabled={page <= 1}
        onClick={() => onSelectPage(Math.max(1, page - 1))}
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
              aria-current={pageNumber === page ? 'page' : undefined}
              className={pageNumber === page ? 'page-num is-active' : 'page-num'}
              onClick={() => onSelectPage(pageNumber)}
            >
              {pageNumber}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="page-btn"
        disabled={page >= totalPages}
        onClick={() => onSelectPage(Math.min(totalPages, page + 1))}
      >
        Next
      </button>
    </nav>
  );
}
// #endregion

// #region Main Guestbook Section Component
export function GuestbookSection({
  apiBaseUrl,
  mySubmissions,
  refreshTick,
}: GuestbookSectionProps) {
  const [wishes, setWishes] = useState<PublicWishItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (refreshTick > 0) {
      setPage(1);
    }
  }, [refreshTick]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetchPublicWishes(apiBaseUrl, page, WISHES_PER_PAGE)
      .then((res) => {
        if (cancelled) {
          return;
        }
        setWishes(res.wishes);
        setTotalPages(res.totalPages);
        setTotalCount(res.totalCount);
        if (res.page !== page) {
          setPage(res.page);
        }
      })
      .catch(() => {
        // Leave existing wishes gracefully when offline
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

  const subtitle =
    totalCount > 0
      ? `${totalCount} warm blessing(s) shared by family and friends.`
      : 'Warm words and blessings shared by family and friends.';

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
          <p className="section-subtitle">{subtitle}</p>
        </div>

        <GuestbookCards loading={loading} wishes={wishes} />
        <GuestbookPagination page={page} totalPages={totalPages} onSelectPage={setPage} />
      </section>
    </>
  );
}
// #endregion
