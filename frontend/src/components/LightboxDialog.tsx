import { useEffect, useRef, useState } from 'react';
import type { GalleryItem } from '../config/eventConfig';
import type { TranslationBundle } from '../i18n/translations';
import { closeTopLayerDialog, isBackdropClickOutsideDialog } from '../utils/dialogHelpers';
import { downloadPhotoAsJpg } from '../utils/photoDownload';

// #region Lightbox Props & Helpers
interface LightboxDialogProps {
  items: GalleryItem[];
  activeIndex: number | null;
  copy: Pick<TranslationBundle['gallery'], 'close' | 'prevPhoto' | 'nextPhoto'> & {
    downloadPhoto?: string;
  };
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

function resolveSwipeDelta(startX: number | null, endX: number | undefined): number {
  if (startX === null || typeof endX !== 'number') {
    return 0;
  }
  const deltaX = endX - startX;
  if (deltaX <= -45) {
    return 1;
  }
  return deltaX >= 45 ? -1 : 0;
}

function computeNextIndex(activeIndex: number | null, delta: number, total: number): number | null {
  if (activeIndex === null || total === 0 || delta === 0) {
    return null;
  }
  return (activeIndex + delta + total) % total;
}

async function runAnimatedDialogClose(
  dialog: HTMLDialogElement | null,
  closing: boolean,
  setClosing: (value: boolean) => void,
  onClose: () => void
): Promise<void> {
  if (!dialog || closing) {
    return;
  }
  setClosing(true);
  await closeTopLayerDialog(dialog);
  setClosing(false);
  onClose();
}
// #endregion

// #region Lightbox Content Subcomponent
function LightboxContent({
  item,
  index,
  total,
  copy,
  onClose,
  onStep,
}: {
  item: GalleryItem;
  index: number;
  total: number;
  copy: LightboxDialogProps['copy'];
  onClose: () => void;
  onStep: (delta: number) => void;
}) {
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload(): Promise<void> {
    if (isDownloading) {
      return;
    }
    setIsDownloading(true);
    try {
      await downloadPhotoAsJpg(item.fullPath, item.title, item.id);
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="lightbox-shell">
      <div className="lightbox-topbar">
        <span className="lightbox-counter">
          {index + 1} / {total} · {item.dateLabel}
        </span>
        <div className="lightbox-topbar-actions">
          <button
            type="button"
            disabled={isDownloading}
            className="lightbox-download-btn"
            onClick={() => void handleDownload()}
            aria-label={`${copy.downloadPhoto ?? 'Download'} ${item.title}`}
          >
            {copy.downloadPhoto ?? 'Download'}
          </button>
          <button
            type="button"
            className="lightbox-close-btn"
            onClick={onClose}
            aria-label={copy.close}
          >
            {copy.close}
          </button>
        </div>
      </div>

      <figure className="lightbox-figure">
        <img
          src={item.fullPath}
          alt={item.title}
          width={item.width}
          height={item.height}
          fetchPriority="low"
          className="lightbox-img"
        />
        <figcaption className="lightbox-caption">
          <h3 id="lightbox-title">{item.title}</h3>
          <p>{item.caption}</p>
        </figcaption>
      </figure>

      <div className="lightbox-nav-row">
        <button
          type="button"
          className="lightbox-step-btn"
          onClick={() => onStep(-1)}
          aria-label="Previous photo"
        >
          {copy.prevPhoto}
        </button>
        <button
          type="button"
          className="lightbox-step-btn"
          onClick={() => onStep(1)}
          aria-label="Next photo"
        >
          {copy.nextPhoto}
        </button>
      </div>
    </div>
  );
}
// #endregion

// #region Lightbox Dialog Component
export function LightboxDialog({
  items,
  activeIndex,
  copy,
  onClose,
  onNavigate,
}: LightboxDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const [closing, setClosing] = useState(false);

  const currentItem = activeIndex !== null ? items[activeIndex] ?? null : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && activeIndex !== null && !dialog.open) {
      dialog.showModal();
    }
  }, [activeIndex]);

  const handleAnimatedClose = () =>
    void runAnimatedDialogClose(dialogRef.current, closing, setClosing, onClose);

  const handleStep = (delta: number) => {
    const next = computeNextIndex(activeIndex, delta, items.length);
    if (next !== null) {
      onNavigate(next);
    }
  };

  const closedByProps = { closedby: 'any' } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      className="gallery-lightbox"
      aria-labelledby="lightbox-title"
      {...closedByProps}
      onCancel={(event) => {
        event.preventDefault();
        handleAnimatedClose();
      }}
      onClose={() => {
        if (!closing && activeIndex !== null) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (dialogRef.current && isBackdropClickOutsideDialog(dialogRef.current, event)) {
          handleAnimatedClose();
        }
      }}
      onTouchStart={(event) => {
        touchStartXRef.current = event.changedTouches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const delta = resolveSwipeDelta(touchStartXRef.current, event.changedTouches[0]?.clientX);
        touchStartXRef.current = null;
        handleStep(delta);
      }}
    >
      {currentItem && activeIndex !== null && (
        <LightboxContent
          item={currentItem}
          index={activeIndex}
          total={items.length}
          copy={copy}
          onClose={handleAnimatedClose}
          onStep={handleStep}
        />
      )}
    </dialog>
  );
}
// #endregion
