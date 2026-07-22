import { useEffect, useState } from 'react';
import { staysApi } from '../../api/client';
import {
  AvailabilityCalendar,
  monthBounds,
  type AvailabilityMap,
} from '../../components/AvailabilityCalendar';
import type { HostWizardForm } from '../types';
import { calendarDaysFromServer } from '../../utils/availability';
import { todayJalali } from '../../utils/jalaali';

type Props = {
  form: HostWizardForm;
  draftId: number | null;
  onChange: (patch: Partial<HostWizardForm>) => void;
  saveDraft: () => Promise<number>;
};

const POLICY_OPTIONS = [
  { value: 'flexible', label: 'انعطاف‌پذیر' },
  { value: 'moderate', label: 'متوسط' },
  { value: 'strict', label: 'سخت‌گیرانه' },
] as const;

export function PricingCalendarStep({ form, draftId, onChange, saveDraft }: Props) {
  const offering = form.offering_type || 'home';
  const isExperience = offering === 'experience';
  const isService = offering === 'service';
  const todayJ = todayJalali();
  const [calYear, setCalYear] = useState(todayJ.year);
  const [calMonth, setCalMonth] = useState(todayJ.month);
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

  const policySelect = (
    <label className="field">
      سیاست لغو
      <select
        value={form.cancellation_policy}
        onChange={(e) => onChange({ cancellation_policy: e.target.value })}
      >
        {POLICY_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  if (isExperience) {
    return (
      <div className="host-wizard-stack">
        <div className="host-wizard-pricing-grid">
          <label className="field">
            قیمت هر نفر (تومان)
            <input
              className="input"
              type="number"
              min={1}
              value={form.price_per_night}
              onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            حداکثر مهمان در هر جلسه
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
            شروع اولین جلسه
            <input
              className="input"
              type="datetime-local"
              value={form.session_starts_at}
              onChange={(e) => onChange({ session_starts_at: e.target.value })}
            />
          </label>
          <label className="field">
            ظرفیت جلسه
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
          تجربه‌ها با رزرو مهمان به‌صورت خودکار تأیید می‌شوند. جلسه‌های بیشتر را بعداً از مدیریت جلسات اضافه کن.
        </p>
        {policySelect}
      </div>
    );
  }

  if (isService) {
    return (
      <div className="host-wizard-stack">
        <div className="host-wizard-pricing-grid">
          <label className="field">
            قیمت هر جلسه (تومان)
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
          محدوده خدمت بر اساس شهر توست ({form.city || 'در گام موقعیت تنظیم کن'}). مهمان زمان درخواست می‌کند؛
          تو در صف خدمات تأیید می‌کنی.
        </p>
        {policySelect}
      </div>
    );
  }

  return (
    <div className="host-wizard-stack">
      <div className="host-wizard-pricing-grid">
        <label className="field">
          قیمت هر شب (تومان)
          <input
            className="input"
            type="number"
            min={1}
            value={form.price_per_night}
            onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          هزینه نظافت (تومان)
          <input
            className="input"
            type="number"
            min={0}
            value={form.cleaning_fee}
            onChange={(e) => onChange({ cleaning_fee: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          حداکثر مهمان
          <input
            className="input"
            type="number"
            min={1}
            value={form.max_guests}
            onChange={(e) => onChange({ max_guests: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          تعداد اتاق خواب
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
        رزرو آنی فعال باشد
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

      {policySelect}

      <section>
        <h2 className="host-wizard__subtitle">مسدود کردن تاریخ‌ها در تقویم</h2>
        <p className="muted">روی روزهای آزاد بزن تا مسدود شوند. زرد = در انتظار · قرمز = تأییدشده</p>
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
          <p className="muted">گام‌های قبلی را کامل کن و بعدی را بزن تا تقویم بارگذاری شود.</p>
        )}
      </section>
    </div>
  );
}
