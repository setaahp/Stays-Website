import { useEffect, useState } from 'react';
import { staysApi } from '../../api/client';
import {
  AvailabilityCalendar,
  monthBounds,
  type AvailabilityMap,
} from '../../components/AvailabilityCalendar';
import { CANCELLATION_POLICIES } from '../constants';
import type { HostWizardForm } from '../types';
import { calendarDaysFromServer } from '../../utils/availability';
import { todayJalali } from '../../utils/jalaali';

type Props = {
  form: HostWizardForm;
  draftId: number | null;
  onChange: (patch: Partial<HostWizardForm>) => void;
  saveDraft: () => Promise<number>;
  error?: string | null;
};

export function AvailabilityStep({ form, draftId, onChange, saveDraft, error }: Props) {
  const todayJ = todayJalali();
  const [calYear, setCalYear] = useState(todayJ.year);
  const [calMonth, setCalMonth] = useState(todayJ.month);
  const [availDays, setAvailDays] = useState<AvailabilityMap>({});

  useEffect(() => {
    if (!draftId) return;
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
  }, [draftId, calYear, calMonth, form.blocked_dates]);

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

  return (
    <div className="host-wizard-stack">
      <div className="host-wizard-pricing-grid">
        <label className="field">
          حداقل شب اقامت
          <input
            className="input"
            type="number"
            min={1}
            value={form.min_nights}
            onChange={(e) => onChange({ min_nights: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          حداکثر شب اقامت
          <input
            className="input"
            type="number"
            min={1}
            value={form.max_nights}
            onChange={(e) => onChange({ max_nights: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          ساعت ورود
          <input
            className="input"
            type="time"
            value={form.check_in_time}
            onChange={(e) => onChange({ check_in_time: e.target.value.slice(0, 5) })}
          />
        </label>
        <label className="field">
          ساعت خروج
          <input
            className="input"
            type="time"
            value={form.check_out_time}
            onChange={(e) => onChange({ check_out_time: e.target.value.slice(0, 5) })}
          />
        </label>
      </div>

      <label className="host-wizard-toggle">
        <input
          type="checkbox"
          checked={form.instant_book}
          onChange={(e) => onChange({ instant_book: e.target.checked })}
        />
        <span>
          <strong>رزرو آنی</strong>
          <span className="muted"> مهمان بدون تأیید تو رزرو می‌کند</span>
        </span>
      </label>

      <label className="field">
        در دسترس از
        <input
          className="input"
          type="date"
          value={form.available_from}
          onChange={(e) => onChange({ available_from: e.target.value })}
        />
      </label>

      <section>
        <h2 className="host-wizard__subtitle">سیاست لغو</h2>
        <div className="host-wizard-cards host-wizard-cards--1">
          {CANCELLATION_POLICIES.map((p) => (
            <button
              key={p.value}
              type="button"
              className={`host-wizard-card host-wizard-card--row${form.cancellation_policy === p.value ? ' is-selected' : ''}`}
              onClick={() => onChange({ cancellation_policy: p.value })}
            >
              <div>
                <strong>{p.label}</strong>
                <span className="muted host-wizard-card__hint">{p.summary}</span>
              </div>
              {form.cancellation_policy === p.value && (
                <span className="host-wizard-card__check" aria-hidden>
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="host-wizard__subtitle">مسدود کردن تاریخ‌ها</h2>
        <p className="muted">روی روزهای آزاد بزن تا مسدود شوند.</p>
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
          <p className="muted">گام‌های قبلی را کامل کن تا تقویم بارگذاری شود.</p>
        )}
      </section>

      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
