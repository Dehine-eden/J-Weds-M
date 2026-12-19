import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { TranslationBundle } from '../i18n/translations';
import {
  createMiniPreviewDataUrl,
  type LocalGuestSubmission,
} from '../utils/localSubmissions';
import {
  fetchServerCapabilities,
  requestPresignedUploads,
  submitWishRecord,
  uploadFileToR2WithProgress,
  type ServerCapabilities,
} from '../utils/uploadClient';
import { TibebBand } from './TibebOrnament';

// #region Form Types & Constants
interface SelectedPhotoItem {
  id: string;
  file: File;
  previewUrl: string;
  progress: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
}

interface WishUploadFormProps {
  apiBaseUrl: string;
  defaultPasscodeRequired: boolean;
  initialPasscode: string;
  source: string;
  copy: TranslationBundle['wishForm'];
  onWishSubmitted?: (entry: LocalGuestSubmission) => void;
}

const ALLOWED_TYPES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const EXTENSION_MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
};

function resolveImageMime(file: File): string {
  const rawType = file.type.trim().toLowerCase();
  if (rawType === 'image/jpg') {
    return 'image/jpeg';
  }
  if (rawType.length > 0) {
    return rawType;
  }
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  return EXTENSION_MIME_MAP[ext] ?? 'image/jpeg';
}
// #endregion

// #region File, State & Upload Helpers
function formatFileSizeMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

function revokeAndFilterPhoto(prev: SelectedPhotoItem[], id: string): SelectedPhotoItem[] {
  const target = prev.find((item) => item.id === id);
  if (target) {
    URL.revokeObjectURL(target.previewUrl);
  }
  return prev.filter((item) => item.id !== id);
}

function applyPhotoProgressUpdate(
  prev: SelectedPhotoItem[],
  photoId: string,
  progress: number,
  status: SelectedPhotoItem['status']
): SelectedPhotoItem[] {
  return prev.map((item) => (item.id === photoId ? { ...item, progress, status } : item));
}

function validateNewPhotoBatch(
  incomingFiles: File[],
  existingCount: number,
  caps: ServerCapabilities
): string | null {
  if (existingCount + incomingFiles.length > caps.maxFilesPerSubmission) {
    return `You can attach up to ${caps.maxFilesPerSubmission} original photos per submission.`;
  }
  const maxBytes = caps.maxFileSizeMb * 1024 * 1024;
  for (const file of incomingFiles) {
    const mime = resolveImageMime(file);
    if (!ALLOWED_TYPES.has(mime)) {
      return `Unsupported file "${file.name}". Please choose JPEG, PNG, WebP, GIF, or HEIC images.`;
    }
    if (file.size <= 0 || file.size > maxBytes) {
      return `"${file.name}" exceeds the ${caps.maxFileSizeMb} MB per-photo limit.`;
    }
  }
  return null;
}

async function uploadSelectedFilesSequential(
  apiBaseUrl: string,
  passcode: string,
  honeypot: string,
  photos: SelectedPhotoItem[],
  onProgress: (photoId: string, percent: number, status: SelectedPhotoItem['status']) => void
): Promise<{
  submissionId?: string;
  uploadedRefs: Array<{ objectKey: string; originalName: string }>;
}> {
  if (photos.length === 0) {
    return { uploadedRefs: [] };
  }

  const presign = await requestPresignedUploads(apiBaseUrl, {
    passcode,
    honeypot,
    files: photos.map((item) => ({
      fileName: item.file.name,
      contentType: resolveImageMime(item.file),
      sizeBytes: item.file.size,
    })),
  });

  const uploadedRefs: Array<{ objectKey: string; originalName: string }> = [];

  for (let i = 0; i < photos.length; i += 1) {
    const item = photos[i];
    const target = presign.uploads[i];
    onProgress(item.id, 0, 'uploading');
    try {
      await uploadFileToR2WithProgress(target.uploadUrl, item.file, target.contentType, (pct) =>
        onProgress(item.id, pct, 'uploading')
      );
      onProgress(item.id, 100, 'done');
      uploadedRefs.push({ objectKey: target.objectKey, originalName: target.originalName });
    } catch (err) {
      onProgress(item.id, item.progress, 'error');
      throw err;
    }
  }

  return { submissionId: presign.submissionId, uploadedRefs };
}

async function buildSubmittedSnapshot(
  id: string,
  guestName: string,
  wishMessage: string,
  photos: SelectedPhotoItem[]
): Promise<LocalGuestSubmission> {
  const previews = await Promise.all(
    photos.map(async (item) => ({
      name: item.file.name,
      dataUrl: await createMiniPreviewDataUrl(item.file),
    }))
  );
  return {
    id,
    guestName,
    wishMessage,
    createdAt: new Date().toISOString(),
    photos: previews,
  };
}

function validateWishBeforeSubmit(
  guestName: string,
  wishMessage: string,
  photoCount: number,
  copy: Pick<TranslationBundle['wishForm'], 'errEnterName' | 'errWriteOrAttach'>
): string | null {
  if (guestName.length === 0) {
    return copy.errEnterName;
  }
  if (wishMessage.length === 0 && photoCount === 0) {
    return copy.errWriteOrAttach;
  }
  return null;
}
// #endregion

// #region Subcomponents
function PhotoPreviewGrid({
  photos,
  isSubmitting,
  onRemove,
}: {
  photos: SelectedPhotoItem[];
  isSubmitting: boolean;
  onRemove: (id: string) => void;
}) {
  if (photos.length === 0) {
    return null;
  }

  return (
    <ul className="selected-photos-grid" aria-label="Selected original photos">
      {photos.map((item) => (
        <li key={item.id} className="selected-photo-card">
          <img src={item.previewUrl} alt={item.file.name} className="selected-photo-thumb" />
          <div className="selected-photo-info">
            <span className="selected-photo-name">{item.file.name}</span>
            <span className="selected-photo-size">{formatFileSizeMb(item.file.size)}</span>
            {item.status !== 'queued' && (
              <progress
                className="upload-progress-bar"
                max={100}
                value={item.progress}
                aria-label={`Upload progress for ${item.file.name}`}
              />
            )}
          </div>
          {!isSubmitting && (
            <button
              type="button"
              className="remove-photo-btn"
              onClick={() => onRemove(item.id)}
              aria-label={`Remove ${item.file.name}`}
            >
              ×
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function WishSuccessPanel({
  submission,
  uploadedCount,
  copy,
  onReset,
}: {
  submission: LocalGuestSubmission;
  uploadedCount: number;
  copy: TranslationBundle['wishForm'];
  onReset: () => void;
}) {
  const photoText =
    uploadedCount > 0 ? ` (${uploadedCount} ${copy.successPhotoMiddle})` : '';
  return (
    <div className="success-panel" role="status" aria-live="polite">
      <h3>{copy.successTitle}</h3>
      <p>
        {copy.successLead}
        {photoText} {copy.successTail}
      </p>

      <div className="success-preview-box">
        <strong>{submission.guestName}</strong>
        {submission.wishMessage && <p className="guestbook-message">{submission.wishMessage}</p>}
        {submission.photos.length > 0 && (
          <div className="my-sent-photos-grid">
            {submission.photos.map((photo, idx) =>
              photo.dataUrl ? (
                <img
                  key={`${submission.id}-${idx}`}
                  src={photo.dataUrl}
                  alt={photo.name}
                  className="my-sent-thumb"
                />
              ) : (
                <span key={`${submission.id}-${idx}`} className="my-sent-file-pill">
                  {photo.name}
                </span>
              )
            )}
          </div>
        )}
      </div>

      <button type="button" className="btn-primary" onClick={onReset}>
        {copy.sendAnother}
      </button>
    </div>
  );
}

interface WishFormBodyProps {
  headingId: string;
  capabilities: ServerCapabilities;
  showPasscodeField: boolean;
  copy: TranslationBundle['wishForm'];
  guestName: string;
  passcode: string;
  wishMessage: string;
  honeypot: string;
  photos: SelectedPhotoItem[];
  isSubmitting: boolean;
  errorBanner: string;
  onGuestNameChange: (val: string) => void;
  onPasscodeChange: (val: string) => void;
  onWishMessageChange: (val: string) => void;
  onHoneypotChange: (val: string) => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemovePhoto: (id: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function WishFormBody(props: WishFormBodyProps) {
  return (
    <form
      className="wish-form"
      method="POST"
      aria-labelledby={props.headingId}
      onSubmit={props.onSubmit}
    >
      <div className="visually-hidden" aria-hidden="true">
        <label htmlFor="guest-website">Leave empty</label>
        <input
          id="guest-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={props.honeypot}
          onChange={(e) => props.onHoneypotChange(e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="guest-name">
          {props.copy.nameLabel} <span aria-hidden="true">*</span>
        </label>
        <input
          id="guest-name"
          name="guestName"
          type="text"
          required
          maxLength={80}
          autoComplete="name"
          enterKeyHint="next"
          value={props.guestName}
          onChange={(e) => props.onGuestNameChange(e.target.value)}
          placeholder={props.copy.namePlaceholder}
        />
      </div>

      {props.showPasscodeField && (
        <div className="form-field">
          <label htmlFor="event-passcode">
            {props.copy.passcodeLabel} <span aria-hidden="true">*</span>
          </label>
          <span id="passcode-hint" className="field-hint">
            {props.copy.passcodeHint}
          </span>
          <input
            id="event-passcode"
            name="passcode"
            type="text"
            required
            maxLength={64}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            aria-describedby="passcode-hint"
            value={props.passcode}
            onChange={(e) => props.onPasscodeChange(e.target.value)}
          />
        </div>
      )}

      <div className="form-field">
        <label htmlFor="wish-message">{props.copy.wishLabel}</label>
        <span id="wish-hint" className="field-hint">
          {props.copy.wishHintLead} ({props.wishMessage.length}/2000).
        </span>
        <textarea
          id="wish-message"
          name="wishMessage"
          rows={4}
          maxLength={2000}
          enterKeyHint="done"
          aria-describedby="wish-hint"
          value={props.wishMessage}
          onChange={(e) => props.onWishMessageChange(e.target.value)}
          placeholder={props.copy.wishPlaceholder}
        />
      </div>

      <div className="form-field">
        <label htmlFor="photo-picker">{props.copy.photoLabel}</label>
        <span id="photo-hint" className="field-hint">
          {props.copy.photoHintMaxLead} {props.capabilities.maxFilesPerSubmission} (
          {props.capabilities.maxFileSizeMb} {props.copy.photoHintMaxTail}).
        </span>
        <input
          id="photo-picker"
          name="photos"
          type="file"
          accept="image/*"
          multiple
          aria-describedby="photo-hint"
          disabled={props.isSubmitting}
          onChange={props.onFileChange}
          className="file-picker-input"
        />
      </div>

      <PhotoPreviewGrid
        photos={props.photos}
        isSubmitting={props.isSubmitting}
        onRemove={props.onRemovePhoto}
      />

      <div
        role="status"
        aria-live="polite"
        className={props.errorBanner ? 'error-banner' : 'visually-hidden'}
      >
        {props.errorBanner}
      </div>

      <button type="submit" className="btn-primary submit-wish-btn" disabled={props.isSubmitting}>
        {props.isSubmitting ? props.copy.submitBusy : props.copy.submitIdle}
      </button>
    </form>
  );
}
// #endregion

// #region Main Wish & Photo Upload Form Component
export function WishUploadForm({
  apiBaseUrl,
  defaultPasscodeRequired,
  initialPasscode,
  source,
  copy,
  onWishSubmitted,
}: WishUploadFormProps) {
  const headingId = useId();
  const [capabilities, setCapabilities] = useState<ServerCapabilities>({
    passcodeRequired: defaultPasscodeRequired,
    maxFilesPerSubmission: 10,
    maxFileSizeMb: 45,
  });
  const [guestName, setGuestName] = useState('');
  const [passcode, setPasscode] = useState(initialPasscode);
  const [forceShowPasscode, setForceShowPasscode] = useState(false);
  const [wishMessage, setWishMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [photos, setPhotos] = useState<SelectedPhotoItem[]>([]);
  const photosRef = useRef<SelectedPhotoItem[]>([]);
  photosRef.current = photos;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [successInfo, setSuccessInfo] = useState<{
    count: number;
    snapshot: LocalGuestSubmission;
  } | null>(null);

  useEffect(() => {
    fetchServerCapabilities(apiBaseUrl)
      .then((caps) => setCapabilities(caps))
      .catch(() => {
        // Keep safe defaults when backend is offline during static preview
      });
  }, [apiBaseUrl]);

  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, []);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length === 0) {
      return;
    }
    const validationError = validateNewPhotoBatch(picked, photos.length, capabilities);
    event.target.value = '';
    if (validationError) {
      setErrorBanner(validationError);
      return;
    }

    setErrorBanner('');
    const nextItems: SelectedPhotoItem[] = picked.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      progress: 0,
      status: 'queued',
    }));
    setPhotos((prev) => [...prev, ...nextItems]);
  }

  function resetFormForMore(): void {
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPhotos([]);
    setWishMessage('');
    setSuccessInfo(null);
    setErrorBanner('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const cleanName = guestName.trim();
    const cleanWish = wishMessage.trim();
    const validationError = validateWishBeforeSubmit(cleanName, cleanWish, photos.length, copy);
    if (validationError) {
      setErrorBanner(validationError);
      return;
    }

    setErrorBanner('');
    setIsSubmitting(true);
    try {
      const { submissionId, uploadedRefs } = await uploadSelectedFilesSequential(
        apiBaseUrl,
        passcode,
        honeypot,
        photos,
        (id, pct, status) => setPhotos((prev) => applyPhotoProgressUpdate(prev, id, pct, status))
      );

      const res = await submitWishRecord(apiBaseUrl, {
        submissionId,
        passcode,
        honeypot,
        guestName: cleanName,
        wishMessage: cleanWish,
        source,
        files: uploadedRefs,
      });
      const snapshot = await buildSubmittedSnapshot(
        res.submissionId ?? submissionId ?? crypto.randomUUID(),
        cleanName,
        cleanWish,
        photos
      );
      onWishSubmitted?.(snapshot);
      setSuccessInfo({ count: res.uploadedCount ?? uploadedRefs.length, snapshot });
    } catch (err) {
      const msg = formatErrorMessage(err, 'Upload failed. Please try again.');
      if (msg.toLowerCase().includes('passcode')) {
        setForceShowPasscode(true);
      }
      setErrorBanner(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  const hasEmbeddedPasscode = initialPasscode.trim().length > 0;
  const showPasscodeField =
    capabilities.passcodeRequired && (!hasEmbeddedPasscode || forceShowPasscode);

  return (
    <section id="wishes" className="section-card" data-reveal="" aria-labelledby={headingId}>
      <div className="section-header">
        <TibebBand variant="divider" />
        <p className="eyebrow-label">{copy.eyebrow}</p>
        <h2 id={headingId} className="section-title">
          {copy.title}
        </h2>
        <p className="section-subtitle">{copy.subtitle}</p>
      </div>

      {successInfo ? (
        <WishSuccessPanel
          submission={successInfo.snapshot}
          uploadedCount={successInfo.count}
          copy={copy}
          onReset={resetFormForMore}
        />
      ) : (
        <WishFormBody
          headingId={headingId}
          capabilities={capabilities}
          showPasscodeField={showPasscodeField}
          copy={copy}
          guestName={guestName}
          passcode={passcode}
          wishMessage={wishMessage}
          honeypot={honeypot}
          photos={photos}
          isSubmitting={isSubmitting}
          errorBanner={errorBanner}
          onGuestNameChange={setGuestName}
          onPasscodeChange={setPasscode}
          onWishMessageChange={setWishMessage}
          onHoneypotChange={setHoneypot}
          onFileChange={handleFileChange}
          onRemovePhoto={(id) => setPhotos((prev) => revokeAndFilterPhoto(prev, id))}
          onSubmit={(e) => void handleSubmit(e)}
        />
      )}
    </section>
  );
}
// #endregion
