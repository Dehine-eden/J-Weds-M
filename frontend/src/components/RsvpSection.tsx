import { useEffect, useId, useState, type FormEvent } from 'react';
import type { TranslationBundle } from '../i18n/translations';
import {
  fetchServerCapabilities,
  submitGuestRsvp,
  type GuestAttendance,
} from '../utils/uploadClient';
import { TibebBand } from './TibebOrnament';

// #region RSVP Storage & Helpers
interface SavedDeviceRsvp {
  rsvpId: string;
  guestName: string;
  attendance: Exclude<GuestAttendance, ''>;
  partySize: number;
  mergedExisting?: boolean;
}

interface RsvpSectionProps {
  apiBaseUrl: string;
  defaultPasscodeRequired: boolean;
  initialPasscode: string;
  source: string;
  copy: TranslationBundle['rsvp'];
}

const RSVP_STORAGE_KEY = 'wedding_my_rsvp_v1';
const PARTY_SIZE_CHOICES = [1, 2, 3, 4, 5, 6];

function loadSavedDeviceRsvp(): SavedDeviceRsvp | null {
  try {
    const raw = window.localStorage.getItem(RSVP_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<SavedDeviceRsvp>;
    const validStatus = parsed.attendance === 'attending' || parsed.attendance === 'afar';
    if (!parsed.rsvpId || !parsed.guestName || !validStatus) {
      return null;
    }
    return {
      rsvpId: parsed.rsvpId,
      guestName: parsed.guestName,
      attendance: parsed.attendance as Exclude<GuestAttendance, ''>,
      partySize: typeof parsed.partySize === 'number' ? parsed.partySize : 1,
    };
  } catch {
    return null;
  }
}

function saveDeviceRsvp(record: SavedDeviceRsvp): void {
  try {
    window.localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage failures in private browsing mode
  }
}

function validateRsvpInputs(
  guestName: string,
  attendance: GuestAttendance,
  copy: TranslationBundle['rsvp']
): string | null {
  if (guestName.length === 0) {
    return copy.errEnterName;
  }
  if (attendance !== 'attending' && attendance !== 'afar') {
    return copy.errChooseStatus;
  }
  return null;
}

function formatSavedRsvpLine(saved: SavedDeviceRsvp, copy: TranslationBundle['rsvp']): string {
  if (saved.attendance === 'attending') {
    const unit = saved.partySize === 1 ? copy.guestWord : copy.guestsWord;
    return `${saved.guestName} (${saved.partySize} ${unit}) ${copy.savedYesTail}.`;
  }
  return `${saved.guestName} ${copy.savedAfarTail}.`;
}

async function runRsvpSubmission(params: {
  apiBaseUrl: string;
  rsvpId?: string;
  passcode: string;
  honeypot: string;
  guestName: string;
  attendance: Exclude<GuestAttendance, ''>;
  partySize: number;
  source: string;
  onSuccess: (saved: SavedDeviceRsvp) => void;
  onError: (message: string, needsPasscode: boolean) => void;
}): Promise<void> {
  try {
    const res = await submitGuestRsvp(params.apiBaseUrl, {
      rsvpId: params.rsvpId,
      passcode: params.passcode,
      honeypot: params.honeypot,
      guestName: params.guestName,
      attendance: params.attendance,
      partySize: params.attendance === 'attending' ? params.partySize : 0,
      source: params.source,
    });
    const nextSaved: SavedDeviceRsvp = {
      rsvpId: res.rsvpId,
      guestName: params.guestName,
      attendance: res.attendance,
      partySize: res.partySize,
      mergedExisting: Boolean(res.alreadyConfirmed) && !params.rsvpId,
    };
    saveDeviceRsvp(nextSaved);
    params.onSuccess(nextSaved);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to confirm RSVP.';
    params.onError(msg, msg.toLowerCase().includes('passcode'));
  }
}
// #endregion

// #region RSVP Subcomponents
function PartySizeSelector({
  partySize,
  disabled,
  copy,
  onSelect,
}: {
  partySize: number;
  disabled: boolean;
  copy: TranslationBundle['rsvp'];
  onSelect: (size: number) => void;
}) {
  return (
    <div className="form-field">
      <span className="rsvp-field-label">{copy.partySizeLabel}</span>
      <div className="rsvp-party-row" role="group" aria-label={copy.partySizeLabel}>
        {PARTY_SIZE_CHOICES.map((count) => (
          <button
            key={count}
            type="button"
            disabled={disabled}
            aria-pressed={partySize === count}
            className={partySize === count ? 'rsvp-party-btn is-selected' : 'rsvp-party-btn'}
            onClick={() => onSelect(count)}
          >
            {count === 6 ? '6+' : String(count)}
          </button>
        ))}
      </div>
    </div>
  );
}

function RsvpConfirmedCard({
  saved,
  copy,
  onEdit,
}: {
  saved: SavedDeviceRsvp;
  copy: TranslationBundle['rsvp'];
  onEdit: () => void;
}) {
  return (
    <div className="rsvp-saved-panel" role="status" aria-live="polite">
      <span className="rsvp-confirmed-pill">{copy.savedBadge}</span>
      <h3>{copy.savedTitle}</h3>
      <p className="rsvp-saved-summary">{formatSavedRsvpLine(saved, copy)}</p>
      <p className="rsvp-saved-note">
        {saved.mergedExisting ? copy.savedDuplicateMergedNote : copy.savedUniqueNote}
      </p>
      <button type="button" className="btn-secondary" onClick={onEdit}>
        {copy.updateBtn}
      </button>
    </div>
  );
}

interface RsvpFormBodyProps {
  copy: TranslationBundle['rsvp'];
  guestName: string;
  passcode: string;
  showPasscodeField: boolean;
  hasSavedRsvp: boolean;
  attendance: GuestAttendance;
  partySize: number;
  honeypot: string;
  submitting: boolean;
  errorBanner: string;
  onNameChange: (val: string) => void;
  onPasscodeChange: (val: string) => void;
  onAttendanceChange: (val: GuestAttendance) => void;
  onPartySizeChange: (val: number) => void;
  onHoneypotChange: (val: string) => void;
  onCancelEdit: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function RsvpFormBody(props: RsvpFormBodyProps) {
  return (
    <form className="wish-form" onSubmit={props.onSubmit}>
      <div className="visually-hidden" aria-hidden="true">
        <label htmlFor="rsvp-website">Leave empty</label>
        <input
          id="rsvp-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={props.honeypot}
          onChange={(e) => props.onHoneypotChange(e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="rsvp-guest-name">
          {props.copy.nameLabel} <span aria-hidden="true">*</span>
        </label>
        <input
          id="rsvp-guest-name"
          name="guestName"
          type="text"
          required
          maxLength={80}
          autoComplete="name"
          value={props.guestName}
          onChange={(e) => props.onNameChange(e.target.value)}
          placeholder={props.copy.namePlaceholder}
        />
      </div>

      {props.showPasscodeField && (
        <div className="form-field">
          <label htmlFor="rsvp-passcode">
            {props.copy.passcodeLabel} <span aria-hidden="true">*</span>
          </label>
          <span className="field-hint">{props.copy.passcodeHint}</span>
          <input
            id="rsvp-passcode"
            name="passcode"
            type="text"
            required
            maxLength={64}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={props.passcode}
            onChange={(e) => props.onPasscodeChange(e.target.value)}
          />
        </div>
      )}

      <div className="form-field">
        <span className="rsvp-field-label">{props.copy.attendanceLabel}</span>
        <div className="rsvp-pills-row" role="group" aria-label={props.copy.attendanceLabel}>
          <button
            type="button"
            disabled={props.submitting}
            aria-pressed={props.attendance === 'attending'}
            className={props.attendance === 'attending' ? 'rsvp-pill is-selected' : 'rsvp-pill'}
            onClick={() => props.onAttendanceChange('attending')}
          >
            {props.copy.attendingYes}
          </button>
          <button
            type="button"
            disabled={props.submitting}
            aria-pressed={props.attendance === 'afar'}
            className={props.attendance === 'afar' ? 'rsvp-pill is-selected' : 'rsvp-pill'}
            onClick={() => props.onAttendanceChange('afar')}
          >
            {props.copy.attendingAfar}
          </button>
        </div>
      </div>

      {props.attendance === 'attending' && (
        <PartySizeSelector
          partySize={props.partySize}
          disabled={props.submitting}
          copy={props.copy}
          onSelect={props.onPartySizeChange}
        />
      )}

      <div
        role="status"
        aria-live="polite"
        className={props.errorBanner ? 'error-banner' : 'visually-hidden'}
      >
        {props.errorBanner}
      </div>

      <div className="rsvp-form-actions">
        <button type="submit" className="btn-primary submit-wish-btn" disabled={props.submitting}>
          {props.submitting ? props.copy.submitBusy : props.copy.submitIdle}
        </button>
        {props.hasSavedRsvp && (
          <button
            type="button"
            className="ghost-skip-btn"
            disabled={props.submitting}
            onClick={props.onCancelEdit}
          >
            {props.copy.cancelEditBtn}
          </button>
        )}
      </div>
    </form>
  );
}
// #endregion

// #region Main RSVP Section Component
export function RsvpSection({
  apiBaseUrl,
  defaultPasscodeRequired,
  initialPasscode,
  source,
  copy,
}: RsvpSectionProps) {
  const headingId = useId();
  const [savedRsvp, setSavedRsvp] = useState<SavedDeviceRsvp | null>(() => loadSavedDeviceRsvp());
  const [editing, setEditing] = useState(() => loadSavedDeviceRsvp() === null);
  const [passcodeRequired, setPasscodeRequired] = useState(defaultPasscodeRequired);
  const [forceShowPasscode, setForceShowPasscode] = useState(false);

  const [guestName, setGuestName] = useState(() => savedRsvp?.guestName ?? '');
  const [attendance, setAttendance] = useState<GuestAttendance>(() => savedRsvp?.attendance ?? '');
  const [partySize, setPartySize] = useState(() => savedRsvp?.partySize || 1);
  const [passcode, setPasscode] = useState(initialPasscode);
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  useEffect(() => {
    fetchServerCapabilities(apiBaseUrl)
      .then((caps) => setPasscodeRequired(caps.passcodeRequired))
      .catch(() => {
        // Keep initial default
      });
  }, [apiBaseUrl]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const cleanName = guestName.trim();
    const validationError = validateRsvpInputs(cleanName, attendance, copy);
    if (validationError || (attendance !== 'attending' && attendance !== 'afar')) {
      setErrorBanner(validationError ?? copy.errChooseStatus);
      return;
    }

    setErrorBanner('');
    setSubmitting(true);
    await runRsvpSubmission({
      apiBaseUrl,
      rsvpId: savedRsvp?.rsvpId,
      passcode,
      honeypot,
      guestName: cleanName,
      attendance,
      partySize,
      source,
      onSuccess: (saved) => {
        setSavedRsvp(saved);
        setEditing(false);
      },
      onError: (msg, needsPasscode) => {
        setForceShowPasscode((prev) => prev || needsPasscode);
        setErrorBanner(msg);
      },
    });
    setSubmitting(false);
  }

  const hasEmbeddedPasscode = initialPasscode.trim().length > 0;
  const showPasscodeField = passcodeRequired && (!hasEmbeddedPasscode || forceShowPasscode);

  return (
    <section
      id="rsvp"
      className="section-card section-wash-sage"
      data-reveal=""
      aria-labelledby={headingId}
    >
      <div className="section-header">
        <TibebBand variant="divider" />
        <p className="eyebrow-label">{copy.eyebrow}</p>
        <h2 id={headingId} className="section-title">
          {copy.title}
        </h2>
        <p className="section-subtitle">{copy.subtitle}</p>
      </div>

      <div className="rsvp-card-wrap">
        {!editing && savedRsvp ? (
          <RsvpConfirmedCard saved={savedRsvp} copy={copy} onEdit={() => setEditing(true)} />
        ) : (
          <RsvpFormBody
            copy={copy}
            guestName={guestName}
            passcode={passcode}
            showPasscodeField={showPasscodeField}
            hasSavedRsvp={savedRsvp !== null}
            attendance={attendance}
            partySize={partySize}
            honeypot={honeypot}
            submitting={submitting}
            errorBanner={errorBanner}
            onNameChange={setGuestName}
            onPasscodeChange={setPasscode}
            onAttendanceChange={setAttendance}
            onPartySizeChange={setPartySize}
            onHoneypotChange={setHoneypot}
            onCancelEdit={() => {
              setErrorBanner('');
              setEditing(false);
            }}
            onSubmit={(e) => void handleSubmit(e)}
          />
        )}
      </div>
    </section>
  );
}
// #endregion
