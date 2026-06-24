import { useEffect, useState } from 'react';
import { staysApi } from '../../api/client';
import {
  AvailabilityCalendar,
  monthBounds,
  type AvailabilityMap,
} from '../../components/AvailabilityCalendar';
import type { HostWizardForm } from '../types';
import { calendarDaysFromServer } from '../../utils/availability';

type Props = {
  form: HostWizardForm;
  draftId: number | null;
  onChange: (patch: Partial<HostWizardForm>) => void;
  saveDraft: () => Promise<number>;
};

export function PricingCalendarStep({ form, draftId, onChange, saveDraft }: Props) {
  const offering = form.offering_type || 'home';
  const isExperience = offering === 'experience';
  const isService = offering === 'service';
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [availDays, setAvailDays] = useState<AvailabilityMap>({});

  useEffect(() => {
    if (!draftId || isExperience || isService) return;
    const { from, to } = monthBounds(calYear, calMonth);
    staysApi
      .getAvailability(draftId, from, to)
      .then((r) => {
        const merged = calendarDaysFromServer(r.data);
        for (const b of form.blocked_dates) {
          if (merged[b] === 'available' || !merged[b]) merged[b] = 'blocked';
        }
        setAvailDays(merged);
      })
      .catch(() => setAvailDays({}));
  }, [draftId, calYear, calMonth, form.blocked_dates, isExperience, isService]);

  const toggleBlocked = async (date: string) => {
    const status = availDays[date];
    if (status === 'pending' || status === 'confirmed') return;
    const next = form.blocked_dates.includes(date)
      ? form.blocked_dates.filter((d) => d !== date)
      : [...form.blocked_dates, date];
    onChange({ blocked_dates: next });
    if (draftId) {
      await staysApi.saveListingDraft({ id: draftId, blocked_dates: next });
    } else {
      await saveDraft();
    }
  };

  if (isExperience) {
    return (
      <div className="host-wizard-stack">
        <div className="host-wizard-pricing-grid">
          <label className="field">
            Price per person ($)
            <input
              className="input"
              type="number"
              min={1}
              value={form.price_per_night}
              onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            Max guests per session
            <input
              className="input"
              type="number"
              min={1}
              value={form.max_guests}
              onChange={(e) => {
                const n = Number(e.target.value);
                onChange({ max_guests: n, session_capacity: n });
              }}
            />
          </label>
          <label className="field">
            First session starts
            <input
              className="input"
              type="datetime-local"
              value={form.session_starts_at}
              onChange={(e) => onChange({ session_starts_at: e.target.value })}
            />
          </label>
          <label className="field">
            Session capacity
            <input
              className="input"
              type="number"
              min={1}
              value={form.session_capacity}
              onChange={(e) => onChange({ session_capacity: Number(e.target.value) })}
            />
          </label>
        </div>
        <p className="muted">
          Experiences are auto-confirmed when guests book. Add more sessions later in Session Manager.
        </p>
        <label className="field">
          Cancellation policy
          <select
            value={form.cancellation_policy}
            onChange={(e) => onChange({ cancellation_policy: e.target.value })}
          >
            <option value="flexible">Flexible</option>
            <option value="moderate">Moderate</option>
            <option value="strict">Strict</option>
          </select>
        </label>
      </div>
    );
  }

  if (isService) {
    return (
      <div className="host-wizard-stack">
        <div className="host-wizard-pricing-grid">
          <label className="field">
            Price per session ($)
            <input
              className="input"
              type="number"
              min={1}
              value={form.price_per_night}
              onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
            />
          </label>
        </div>
        <p className="muted">
          Service area is based on your city ({form.city || 'set in Location step'}). Guests request a time slot;
          you approve in the Service queue.
        </p>
        <label className="field">
          Cancellation policy
          <select
            value={form.cancellation_policy}
            onChange={(e) => onChange({ cancellation_policy: e.target.value })}
          >
            <option value="flexible">Flexible</option>
            <option value="moderate">Moderate</option>
            <option value="strict">Strict</option>
          </select>
        </label>
      </div>
    );
  }

  return (
    <div className="host-wizard-stack">
      <div className="host-wizard-pricing-grid">
        <label className="field">
          Price per night ($)
          <input
            className="input"
            type="number"
            min={1}
            value={form.price_per_night}
            onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          Cleaning fee ($)
          <input
            className="input"
            type="number"
            min={0}
            value={form.cleaning_fee}
            onChange={(e) => onChange({ cleaning_fee: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          Max guests
          <input
            className="input"
            type="number"
            min={1}
            value={form.max_guests}
            onChange={(e) => onChange({ max_guests: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          Bedrooms
          <input
            className="input"
            type="number"
            min={0}
            value={form.bedrooms}
            onChange={(e) => onChange({ bedrooms: Number(e.target.value) })}
          />
        </label>
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="checkbox"
          checked={form.instant_book}
          onChange={(e) => onChange({ instant_book: e.target.checked })}
        />
        Enable instant book
      </label>

      <label className="field">
        Available from
        <input
          className="input"
          type="date"
          value={form.available_from}
          onChange={(e) => onChange({ available_from: e.target.value })}
        />
      </label>

      <label className="field">
        Cancellation policy
        <select
          value={form.cancellation_policy}
          onChange={(e) => onChange({ cancellation_policy: e.target.value })}
        >
          <option value="flexible">Flexible</option>
          <option value="moderate">Moderate</option>
          <option value="strict">Strict</option>
        </select>
      </label>

      <section>
        <h2 className="host-wizard__subtitle">Block dates on your calendar</h2>
        <p className="muted">Click available days to block them. Yellow = pending booking · Red = confirmed</p>
        {draftId ? (
          <AvailabilityCalendar
            year={calYear}
            month={calMonth}
            days={availDays}
            variant="host"
            selectable
            onMonthChange={(y, m) => {
              setCalYear(y);
              setCalMonth(m);
            }}
            onSelectDate={toggleBlocked}
          />
        ) : (
          <p className="muted">Complete earlier steps and click Next to load your calendar.</p>
        )}
      </section>
    </div>
  );
}
