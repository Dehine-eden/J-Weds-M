import type { EventDisplayConfig } from '../config/eventConfig';
import { TibebBand } from './TibebOrnament';

// #region Schedule Timeline Data
interface ScheduleStep {
  time: string;
  title: string;
  description: string;
}

const SCHEDULE_STEPS: ScheduleStep[] = [
  {
    time: '08:30 AM',
    title: 'Guest Arrival & Garden Welcome',
    description: 'Refreshments beneath the olive grove and QR memory wall check-in.',
  },
  {
    time: '12:30 PM',
    title: 'Wedding Ceremony',
    description: 'Vows exchanged in the sunlit courtyard surrounded by family and friends.',
  },
  {
    time: '03:00 PM',
    title: 'Golden Hour Portraits & Cocktails',
    description: 'Acoustic strings, aperitifs, and candid guest photos.',
  },
  {
    time: '04:00 PM',
    title: 'Candlelit Dinner & Toasts',
    description: 'Shared Mediterranean feast, heartfelt speeches, and warm wishes.',
  },
  {
    time: '08:00 PM',
    title: 'First Dance & Celebration',
    description: 'Evening dancing under courtyard fairy lights until midnight.',
  },
];
// #endregion

// #region Schedule Component
export function ScheduleSection({ config }: { config: EventDisplayConfig }) {
  return (
    <section
      id="schedule"
      className="section-card"
      data-reveal=""
      aria-labelledby="schedule-heading"
    >
      <div className="section-header">
        <TibebBand variant="divider" />
        <p className="eyebrow-label">The Celebration</p>
        <h2 id="schedule-heading" className="section-title">
          Wedding Day Timeline
        </h2>
        <p className="section-subtitle">
          {config.venueName} · {config.venueCity}
        </p>
      </div>

      <ol className="timeline-list">
        {SCHEDULE_STEPS.map((step) => (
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
