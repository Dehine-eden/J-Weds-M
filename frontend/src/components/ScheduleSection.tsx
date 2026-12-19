import type { EventDisplayConfig } from '../config/eventConfig';
import type { Language, TranslationBundle } from '../i18n/translations';
import { TibebBand } from './TibebOrnament';

// #region Schedule Component
export function ScheduleSection({
  config,
  lang,
  copy,
}: {
  config: EventDisplayConfig;
  lang: Language;
  copy: TranslationBundle['schedule'];
}) {
  const venueName = lang === 'am' ? config.venueNameAm : config.venueName;
  const venueCity = lang === 'am' ? config.venueCityAm : config.venueCity;

  return (
    <section
      id="schedule"
      className="section-card"
      data-reveal=""
      aria-labelledby="schedule-heading"
    >
      <div className="section-header">
        <TibebBand variant="divider" />
        <p className="eyebrow-label">{copy.eyebrow}</p>
        <h2 id="schedule-heading" className="section-title">
          {copy.title}
        </h2>
        <p className="section-subtitle">
          {venueName} · {venueCity}
        </p>
      </div>

      <ol className="timeline-list">
        {copy.steps.map((step) => (
          <li key={step.time} className="timeline-item">
            <span className="timeline-time">{step.time}</span>
            <div className="timeline-body">
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
// #endregion
