import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import type { GalleryItem } from '../config/eventConfig';
import type { TranslationBundle } from '../i18n/translations';
import {
  createMiniPreviewDataUrl,
  type LocalGuestSubmission,
} from '../utils/localSubmissions';
import { materializeMobilePhotoFile } from '../utils/mobileFileReader';
import {
  fetchServerCapabilities,
  isUploadAbortError,
  requestPresignedUploads,
  submitWishRecord,
  uploadFileWithProxyFallback,
  type GuestAttendance,
  type ServerCapabilities,
} from '../utils/uploadClient';
import { LightboxDialog } from './LightboxDialog';
import { TibebBand } from './TibebOrnament';

// #region Form Types & Constants
type GalleryPreviewCopy = Pick<
  TranslationBundle['gallery'],
  'tapToEnlarge' | 'close' | 'prevPhoto' | 'nextPhoto' | 'downloadPhoto'
>;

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
  galleryCopy: GalleryPreviewCopy;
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

function computeTotalSizeMb(photos: SelectedPhotoItem[]): string {
  const bytes = photos.reduce((acc, item) => acc + item.file.size, 0);
  return formatFileSizeMb(bytes);
}

function formatBatchSubmitLabel(
  photos: SelectedPhotoItem[],
  isSubmitting: boolean,
  copy: Pick<TranslationBundle['wishForm'], 'submitIdle' | 'submitBusy' | 'uploadingBatchLead' | 'uploadingBatchOf'>
): string {
  if (!isSubmitting) {
    return copy.submitIdle;
  }
  if (photos.length === 0) {
    return copy.submitBusy;
  }
  const uploadingIdx = photos.findIndex((item) => item.status === 'uploading');
  const doneCount = photos.filter((item) => item.status === 'done').length;
  const activeStep = uploadingIdx >= 0 ? uploadingIdx + 1 : Math.min(photos.length, doneCount + 1);
  const avgPct = Math.round(
    photos.reduce((acc, item) => acc + item.progress, 0) / photos.length
  );
  return `${copy.uploadingBatchLead} ${activeStep} ${copy.uploadingBatchOf} ${photos.length} (${avgPct}%)…`;
}

function revokeAndFilterPhoto(prev: SelectedPhotoItem[], id: string): SelectedPhotoItem[] {
  const target = prev.find((item) => item.id === id);
  if (target) {
    URL.revokeObjectURL(target.previewUrl);
  }
  return prev.filter((item) => item.id !== id);
}

function resetPhotoQueueProgress(prev: SelectedPhotoItem[]): SelectedPhotoItem[] {
  return prev.map((item) => ({ ...item, progress: 0, status: 'queued' }));
}

function replacePhotoInList(
  prev: SelectedPhotoItem[],
  targetId: string,
  nextFile: File
): SelectedPhotoItem[] {
  return prev.map((item) => {
    if (item.id !== targetId) {
      return item;
    }
    URL.revokeObjectURL(item.previewUrl);
    return {
      id: crypto.randomUUID(),
      file: nextFile,
      previewUrl: URL.createObjectURL(nextFile),
      progress: 0,
      status: 'queued',
    };
  });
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
  signal: AbortSignal,
  onProgress: (photoId: string, percent: number, status: SelectedPhotoItem['status']) => void
): Promise<{
  submissionId?: string;
  uploadedRefs: Array<{ objectKey: string; originalName: string }>;
}> {
  if (photos.length === 0) {
    return { uploadedRefs: [] };
  }

  const presign = await requestPresignedUploads(
    apiBaseUrl,
    {
      passcode,
      honeypot,
      files: photos.map((item) => ({
        fileName: item.file.name,
        contentType: resolveImageMime(item.file),
        sizeBytes: item.file.size,
      })),
    },
    signal
  );

  const uploadedRefs: Array<{ objectKey: string; originalName: string }> = [];

  for (let i = 0; i < photos.length; i += 1) {
    const item = photos[i];
    const target = presign.uploads[i];
    onProgress(item.id, 0, 'uploading');
    try {
      await uploadFileWithProxyFallback(
        apiBaseUrl,
        target,
        item.file,
        (pct) => onProgress(item.id, pct, 'uploading'),
        signal
      );
      onProgress(item.id, 100, 'done');
      uploadedRefs.push({ objectKey: target.objectKey, originalName: target.originalName });
    } catch (err) {
      onProgress(item.id, item.progress, isUploadAbortError(err) ? 'queued' : 'error');
      throw err;
    }
  }

  return { submissionId: presign.submissionId, uploadedRefs };
}

async function buildSubmittedSnapshot(
  id: string,
  guestName: string,
  wishMessage: string,
  attendance: GuestAttendance,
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
    attendance,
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

async function parsePickedPhotoBatch(
  picked: File[],
  existingCount: number,
  capabilities: ServerCapabilities
): Promise<{ items: SelectedPhotoItem[]; error: string | null }> {
  if (picked.length === 0) {
    return { items: [], error: null };
  }
  const validationError = validateNewPhotoBatch(picked, existingCount, capabilities);
  if (validationError) {
    return { items: [], error: validationError };
  }

  try {
    // Start all reads synchronously in parallel before any await yields and lets Android revoke picker handles.
    const bufferedFiles = await Promise.all(
      picked.map((rawFile) => materializeMobilePhotoFile(rawFile, resolveImageMime(rawFile)))
    );
    const items: SelectedPhotoItem[] = bufferedFiles.map((bufferedFile) => ({
      id: crypto.randomUUID(),
      file: bufferedFile,
      previewUrl: URL.createObjectURL(bufferedFile),
      progress: 0,
      status: 'queued',
    }));
    return { items, error: null };
  } catch (err) {
    return {
      items: [],
      error: formatErrorMessage(err, 'Could not read selected photo from your device.'),
    };
  }
}

async function parseReplacementPhoto(
  replacement: File | null,
  targetId: string | null,
  capabilities: ServerCapabilities
): Promise<{ file: File | null; error: string | null }> {
  if (!replacement || !targetId) {
    return { file: null, error: null };
  }
  const validationError = validateNewPhotoBatch([replacement], 0, capabilities);
  if (validationError) {
    return { file: null, error: validationError };
  }
  try {
    return {
      file: await materializeMobilePhotoFile(replacement, resolveImageMime(replacement)),
      error: null,
    };
  } catch (err) {
    return {
      file: null,
      error: formatErrorMessage(err, 'Could not read replacement photo from your device.'),
    };
  }
}

async function runWishUploadTransaction(params: {
  apiBaseUrl: string;
  passcode: string;
  honeypot: string;
  guestName: string;
  wishMessage: string;
  attendance: GuestAttendance;
  source: string;
  photos: SelectedPhotoItem[];
  signal: AbortSignal;
  stoppedNotice: string;
  onProgress: (id: string, pct: number, status: SelectedPhotoItem['status']) => void;
  onAborted: () => void;
  onSuccess: (count: number, snapshot: LocalGuestSubmission) => void;
  onError: (message: string, requirePasscodeField: boolean) => void;
}): Promise<void> {
  try {
    const { submissionId, uploadedRefs } = await uploadSelectedFilesSequential(
      params.apiBaseUrl,
      params.passcode,
      params.honeypot,
      params.photos,
      params.signal,
      params.onProgress
    );

    const res = await submitWishRecord(
      params.apiBaseUrl,
      {
        submissionId,
        passcode: params.passcode,
        honeypot: params.honeypot,
        guestName: params.guestName,
        wishMessage: params.wishMessage,
        attendance: params.attendance,
        source: params.source,
        files: uploadedRefs,
      },
      params.signal
    );
    const snapshot = await buildSubmittedSnapshot(
      res.submissionId ?? submissionId ?? crypto.randomUUID(),
      params.guestName,
      params.wishMessage,
      params.attendance,
      params.photos
    );
    params.onSuccess(res.uploadedCount ?? uploadedRefs.length, snapshot);
  } catch (err) {
    if (isUploadAbortError(err)) {
      params.onAborted();
      return;
    }
    const msg = formatErrorMessage(err, 'Upload failed. Please try again.');
    params.onError(msg, msg.toLowerCase().includes('passcode'));
  }
}
// #endregion

// #region Subcomponents
function PhotoPreviewGrid({
  photos,
  isSubmitting,
  changePhotoLabel,
  onPreview,
  onReplace,
  onRemove,
}: {
  photos: SelectedPhotoItem[];
  isSubmitting: boolean;
  changePhotoLabel: string;
  onPreview: (index: number) => void;
  onReplace: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  if (photos.length === 0) {
    return null;
  }

  return (
    <ul className="selected-photos-grid" aria-label="Selected original photos">
      {photos.map((item, idx) => (
        <li key={item.id} className="selected-photo-card">
          <button
            type="button"
            className="selected-photo-thumb-btn"
            onClick={() => onPreview(idx)}
            aria-label={`Preview ${item.file.name}`}
          >
            <img src={item.previewUrl} alt={item.file.name} className="selected-photo-thumb" />
          </button>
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
            <div className="selected-photo-actions">
              <button
                type="button"
                className="change-photo-btn"
                onClick={() => onReplace(item.id)}
                aria-label={`Change ${item.file.name}`}
              >
                {changePhotoLabel}
              </button>
              <button
                type="button"
                className="remove-photo-btn"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.file.name}`}
              >
                ×
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function AttendanceRsvpField({
  attendance,
  copy,
  disabled,
  onChange,
}: {
  attendance: GuestAttendance;
  copy: TranslationBundle['wishForm'];
  disabled: boolean;
  onChange: (next: GuestAttendance) => void;
}) {
  function toggleChoice(choice: 'attending' | 'afar'): void {
    onChange(attendance === choice ? '' : choice);
  }

  return (
    <div className="form-field">
      <span className="rsvp-field-label">
        {copy.attendanceLabel} <span className="field-hint">({copy.attendanceOptional})</span>
      </span>
      <div className="rsvp-pills-row" role="group" aria-label={copy.attendanceLabel}>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={attendance === 'attending'}
          className={attendance === 'attending' ? 'rsvp-pill is-selected' : 'rsvp-pill'}
          onClick={() => toggleChoice('attending')}
        >
          {copy.attendanceYes}
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={attendance === 'afar'}
          className={attendance === 'afar' ? 'rsvp-pill is-selected' : 'rsvp-pill'}
          onClick={() => toggleChoice('afar')}
        >
          {copy.attendanceAfar}
        </button>
      </div>
    </div>
  );
}

function PhotoDropZone({
  photoCount,
  maxPhotos,
  totalSizeMb,
  disabled,
  copy,
  onFileChange,
  onDropFiles,
}: {
  photoCount: number;
  maxPhotos: number;
  totalSizeMb: string;
  disabled: boolean;
  copy: TranslationBundle['wishForm'];
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onDropFiles: (files: FileList) => void;
}) {
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    setDragging(false);
    if (!disabled && event.dataTransfer.files.length > 0) {
      onDropFiles(event.dataTransfer.files);
    }
  }

  const dropClass = [
    'photo-dropzone',
    dragging ? 'is-dragging' : '',
    disabled ? 'is-disabled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <label
      htmlFor="photo-picker"
      className={dropClass}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) {
          setDragging(true);
        }
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input
        id="photo-picker"
        name="photos"
        type="file"
        accept="image/*"
        multiple
        aria-describedby="photo-hint"
        disabled={disabled}
        onChange={onFileChange}
        className="visually-hidden"
      />
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="dropzone-icon"
        aria-hidden="true"
      >
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
        <circle cx="12" cy="13" r="3" />
      </svg>
      <strong className="dropzone-title">
        {photoCount > 0 ? copy.dropzoneAddMore : copy.dropzoneTitle}
      </strong>
      {photoCount > 0 && (
        <span className="dropzone-count-pill">
          {photoCount} / {maxPhotos} · {totalSizeMb}
        </span>
      )}
      <span className="dropzone-hint">{copy.dropzoneHint}</span>
    </label>
  );
}

function ConfirmWishPanel({
  guestName,
  wishMessage,
  photoCount,
  copy,
  onConfirmSend,
  onEditPhotos,
}: {
  guestName: string;
  wishMessage: string;
  photoCount: number;
  copy: TranslationBundle['wishForm'];
  onConfirmSend: () => void;
  onEditPhotos: () => void;
}) {
  return (
    <div className="confirm-review-panel" role="region" aria-label={copy.confirmTitle}>
      <h3 className="confirm-review-title">{copy.confirmTitle}</h3>
      <p className="confirm-review-subtitle">{copy.confirmSubtitle}</p>

      <div className="confirm-review-summary">
        <strong>{guestName.trim()}</strong>
        {wishMessage.trim() && <p className="confirm-review-message">{wishMessage.trim()}</p>}
        {photoCount > 0 && (
          <span className="guestbook-photo-badge">
            {photoCount} {copy.confirmPhotosCountTail}
          </span>
        )}
      </div>

      <div className="confirm-review-actions">
        <button type="button" className="btn-primary" onClick={onConfirmSend}>
          {copy.confirmSendBtn}
        </button>
        <button type="button" className="btn-secondary" onClick={onEditPhotos}>
          {copy.confirmEditBtn}
        </button>
      </div>
    </div>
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
  attendance: GuestAttendance;
  honeypot: string;
  photos: SelectedPhotoItem[];
  isConfirming: boolean;
  isReadingPhotos: boolean;
  isSubmitting: boolean;
  statusBanner: string;
  errorBanner: string;
  onGuestNameChange: (val: string) => void;
  onPasscodeChange: (val: string) => void;
  onWishMessageChange: (val: string) => void;
  onAttendanceChange: (val: GuestAttendance) => void;
  onHoneypotChange: (val: string) => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onDropFiles: (files: FileList) => void;
  onPreviewPhoto: (index: number) => void;
  onReplacePhoto: (id: string) => void;
  onRemovePhoto: (id: string) => void;
  onRequestConfirm: (event: FormEvent<HTMLFormElement>) => void;
  onConfirmSend: () => void;
  onCancelConfirm: () => void;
  onStopUpload: () => void;
  onDiscardAll: () => void;
}

function WishFormBody(props: WishFormBodyProps) {
  const hasDraftContent = props.photos.length > 0 || props.wishMessage.trim().length > 0;

  return (
    <form
      className="wish-form"
      method="POST"
      aria-labelledby={props.headingId}
      onSubmit={props.onRequestConfirm}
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

      <AttendanceRsvpField
        attendance={props.attendance}
        copy={props.copy}
        disabled={props.isSubmitting}
        onChange={props.onAttendanceChange}
      />

      <div className="form-field">
        <span className="rsvp-field-label">{props.copy.photoLabel}</span>
        <span id="photo-hint" className="field-hint">
          {props.copy.photoHintMaxLead} {props.capabilities.maxFilesPerSubmission} (
          {props.capabilities.maxFileSizeMb} {props.copy.photoHintMaxTail}).
        </span>
        <PhotoDropZone
          photoCount={props.photos.length}
          maxPhotos={props.capabilities.maxFilesPerSubmission}
          totalSizeMb={computeTotalSizeMb(props.photos)}
          disabled={props.isSubmitting || props.isReadingPhotos}
          copy={props.copy}
          onFileChange={props.onFileChange}
          onDropFiles={props.onDropFiles}
        />
      </div>

      <PhotoPreviewGrid
        photos={props.photos}
        isSubmitting={props.isSubmitting}
        changePhotoLabel={props.copy.changePhotoBtn}
        onPreview={props.onPreviewPhoto}
        onReplace={props.onReplacePhoto}
        onRemove={props.onRemovePhoto}
      />

      {props.statusBanner && (
        <div role="status" aria-live="polite" className="info-banner">
          {props.statusBanner}
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        className={props.errorBanner ? 'error-banner' : 'visually-hidden'}
      >
        {props.errorBanner}
      </div>

      {props.isConfirming && !props.isSubmitting && (
        <ConfirmWishPanel
          guestName={props.guestName}
          wishMessage={props.wishMessage}
          photoCount={props.photos.length}
          copy={props.copy}
          onConfirmSend={props.onConfirmSend}
          onEditPhotos={props.onCancelConfirm}
        />
      )}

      {!props.isConfirming && (
        <div className="wish-form-submit-row">
          <button
            type="submit"
            className="btn-primary submit-wish-btn"
            disabled={props.isSubmitting || props.isReadingPhotos}
          >
            {formatBatchSubmitLabel(props.photos, props.isSubmitting, props.copy)}
          </button>

          {props.isSubmitting && (
            <button
              type="button"
              className="btn-danger-outline"
              onClick={props.onStopUpload}
            >
              {props.copy.stopUploadBtn}
            </button>
          )}

          {!props.isSubmitting && hasDraftContent && (
            <button
              type="button"
              className="ghost-skip-btn"
              onClick={props.onDiscardAll}
            >
              {props.copy.discardAllBtn}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
// #endregion

// #region Main Wish & Photo Upload Form Component
async function runBatchPhotoSelection(params: {
  picked: File[];
  input?: HTMLInputElement;
  existingCount: number;
  capabilities: ServerCapabilities;
  setReading: (val: boolean) => void;
  onError: (message: string) => void;
  onSuccess: (items: SelectedPhotoItem[]) => void;
}): Promise<void> {
  if (params.picked.length === 0) {
    if (params.input) {
      params.input.value = '';
    }
    return;
  }
  params.setReading(true);
  try {
    const result = await parsePickedPhotoBatch(
      params.picked,
      params.existingCount,
      params.capabilities
    );
    if (result.error) {
      params.onError(result.error);
      return;
    }
    params.onSuccess(result.items);
  } finally {
    if (params.input) {
      params.input.value = '';
    }
    params.setReading(false);
  }
}

async function runSinglePhotoReplacement(params: {
  input: HTMLInputElement;
  targetId: string | null;
  capabilities: ServerCapabilities;
  setReading: (val: boolean) => void;
  onError: (message: string) => void;
  onSuccess: (targetId: string, file: File) => void;
}): Promise<void> {
  const replacement = params.input.files?.[0] ?? null;
  if (!replacement || !params.targetId) {
    params.input.value = '';
    return;
  }
  params.setReading(true);
  try {
    const result = await parseReplacementPhoto(replacement, params.targetId, params.capabilities);
    if (result.error) {
      params.onError(result.error);
      return;
    }
    if (result.file) {
      params.onSuccess(params.targetId, result.file);
    }
  } finally {
    params.input.value = '';
    params.setReading(false);
  }
}

function useWishPhotoSelection(
  capabilities: ServerCapabilities,
  photoCountLabel: string,
  onClearFeedback: () => void,
  onError: (message: string) => void
) {
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);
  const [photos, setPhotos] = useState<SelectedPhotoItem[]>([]);
  const photosRef = useRef<SelectedPhotoItem[]>([]);
  photosRef.current = photos;
  const [isReadingPhotos, setIsReadingPhotos] = useState(false);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);

  const previewItems = useMemo<GalleryItem[]>(
    () =>
      photos.map((item) => ({
        id: item.id,
        chapter: 'memories',
        title: item.file.name,
        caption: formatFileSizeMb(item.file.size),
        dateLabel: photoCountLabel,
        thumbPath: item.previewUrl,
        fullPath: item.previewUrl,
        width: 960,
        height: 720,
      })),
    [photos, photoCountLabel]
  );

  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, []);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const inputEl = event.currentTarget;
    const picked = Array.from(inputEl.files ?? []);
    void runBatchPhotoSelection({
      picked,
      input: inputEl,
      existingCount: photos.length,
      capabilities,
      setReading: setIsReadingPhotos,
      onError,
      onSuccess: (items) => {
        onClearFeedback();
        setPhotos((prev) => [...prev, ...items]);
      },
    });
  }

  function handleDropFiles(files: FileList): void {
    const picked = Array.from(files);
    void runBatchPhotoSelection({
      picked,
      existingCount: photos.length,
      capabilities,
      setReading: setIsReadingPhotos,
      onError,
      onSuccess: (items) => {
        onClearFeedback();
        setPhotos((prev) => [...prev, ...items]);
      },
    });
  }

  function triggerPhotoReplace(targetId: string): void {
    replaceTargetIdRef.current = targetId;
    replaceInputRef.current?.click();
  }

  function handleReplaceFileSelected(event: ChangeEvent<HTMLInputElement>): void {
    const targetId = replaceTargetIdRef.current;
    replaceTargetIdRef.current = null;
    void runSinglePhotoReplacement({
      input: event.currentTarget,
      targetId,
      capabilities,
      setReading: setIsReadingPhotos,
      onError,
      onSuccess: (id, nextFile) => {
        onClearFeedback();
        setPhotos((prev) => replacePhotoInList(prev, id, nextFile));
      },
    });
  }

  function removePhoto(id: string): void {
    onClearFeedback();
    setPreviewIdx(null);
    setPhotos((prev) => revokeAndFilterPhoto(prev, id));
  }

  function clearPhotos(): void {
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPreviewIdx(null);
    setPhotos([]);
  }

  return {
    replaceInputRef,
    photos,
    setPhotos,
    isReadingPhotos,
    previewIdx,
    setPreviewIdx,
    previewItems,
    handleFileChange,
    handleDropFiles,
    triggerPhotoReplace,
    handleReplaceFileSelected,
    removePhoto,
    clearPhotos,
  };
}
// #endregion

// #region Main Wish & Photo Upload Form Component
export function WishUploadForm({
  apiBaseUrl,
  defaultPasscodeRequired,
  initialPasscode,
  source,
  copy,
  galleryCopy,
  onWishSubmitted,
}: WishUploadFormProps) {
  const headingId = useId();
  const abortControllerRef = useRef<AbortController | null>(null);
  const [capabilities, setCapabilities] = useState<ServerCapabilities>({
    passcodeRequired: defaultPasscodeRequired,
    maxFilesPerSubmission: 10,
    maxFileSizeMb: 45,
  });
  const [guestName, setGuestName] = useState('');
  const [passcode, setPasscode] = useState(initialPasscode);
  const [forceShowPasscode, setForceShowPasscode] = useState(false);
  const [wishMessage, setWishMessage] = useState('');
  const [attendance, setAttendance] = useState<GuestAttendance>('');
  const [honeypot, setHoneypot] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [successInfo, setSuccessInfo] = useState<{
    count: number;
    snapshot: LocalGuestSubmission;
  } | null>(null);

  const photoState = useWishPhotoSelection(
    capabilities,
    copy.confirmPhotosCountTail,
    () => {
      setErrorBanner('');
      setStatusBanner('');
      setIsConfirming(false);
    },
    setErrorBanner
  );

  useEffect(() => {
    fetchServerCapabilities(apiBaseUrl)
      .then((caps) => setCapabilities(caps))
      .catch(() => {
        // Keep safe defaults when backend is offline during static preview
      });
  }, [apiBaseUrl]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  function resetFormForMore(): void {
    photoState.clearPhotos();
    setWishMessage('');
    setAttendance('');
    setIsConfirming(false);
    setStatusBanner('');
    setSuccessInfo(null);
    setErrorBanner('');
  }

  function handleRequestConfirm(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const validationError = validateWishBeforeSubmit(
      guestName.trim(),
      wishMessage.trim(),
      photoState.photos.length,
      copy
    );
    if (validationError) {
      setErrorBanner(validationError);
      return;
    }
    setErrorBanner('');
    setStatusBanner('');
    setIsConfirming(true);
  }

  async function executeUploadSubmission(): Promise<void> {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsConfirming(false);
    setErrorBanner('');
    setStatusBanner('');
    setIsSubmitting(true);

    await runWishUploadTransaction({
      apiBaseUrl,
      passcode,
      honeypot,
      guestName: guestName.trim(),
      wishMessage: wishMessage.trim(),
      attendance,
      source,
      photos: photoState.photos,
      signal: controller.signal,
      stoppedNotice: copy.uploadStoppedNotice,
      onProgress: (id, pct, status) =>
        photoState.setPhotos((prev) => applyPhotoProgressUpdate(prev, id, pct, status)),
      onAborted: () => {
        photoState.setPhotos((prev) => resetPhotoQueueProgress(prev));
        setStatusBanner(copy.uploadStoppedNotice);
      },
      onSuccess: (count, snapshot) => {
        onWishSubmitted?.(snapshot);
        setSuccessInfo({ count, snapshot });
      },
      onError: (msg, needsPasscode) => {
        setForceShowPasscode((prev) => prev || needsPasscode);
        setErrorBanner(msg);
      },
    });

    abortControllerRef.current = null;
    setIsSubmitting(false);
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

      <input
        ref={photoState.replaceInputRef}
        type="file"
        accept="image/*"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={photoState.handleReplaceFileSelected}
      />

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
          attendance={attendance}
          honeypot={honeypot}
          photos={photoState.photos}
          isConfirming={isConfirming}
          isReadingPhotos={photoState.isReadingPhotos}
          isSubmitting={isSubmitting}
          statusBanner={statusBanner}
          errorBanner={errorBanner}
          onGuestNameChange={(val) => {
            setIsConfirming(false);
            setGuestName(val);
          }}
          onPasscodeChange={(val) => {
            setIsConfirming(false);
            setPasscode(val);
          }}
          onWishMessageChange={(val) => {
            setIsConfirming(false);
            setWishMessage(val);
          }}
          onAttendanceChange={(val) => {
            setIsConfirming(false);
            setAttendance(val);
          }}
          onHoneypotChange={setHoneypot}
          onFileChange={photoState.handleFileChange}
          onDropFiles={photoState.handleDropFiles}
          onPreviewPhoto={(idx) => photoState.setPreviewIdx(idx)}
          onReplacePhoto={photoState.triggerPhotoReplace}
          onRemovePhoto={(id) => {
            setIsConfirming(false);
            photoState.removePhoto(id);
          }}
          onRequestConfirm={handleRequestConfirm}
          onConfirmSend={() => void executeUploadSubmission()}
          onCancelConfirm={() => setIsConfirming(false)}
          onStopUpload={() => abortControllerRef.current?.abort()}
          onDiscardAll={resetFormForMore}
        />
      )}

      <LightboxDialog
        items={photoState.previewItems}
        activeIndex={photoState.previewIdx}
        copy={galleryCopy}
        onClose={() => photoState.setPreviewIdx(null)}
        onNavigate={photoState.setPreviewIdx}
      />
    </section>
  );
}
// #endregion
