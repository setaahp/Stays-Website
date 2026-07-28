import { useState } from 'react';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { selectDateRange } from '../utils/dateSelection';
import { todayJalali } from '../utils/jalaali';
import {
  monthStayRange,
  nextMonthRange,
  nextWeekendRange,
  nextWeekRange,
  upcomingJalaliMonths,
  type DatePanelTab,
  type FlexTrip,
} from '../utils/searchDates';
import type { FlexibilityDays } from '../utils/searchParams';
import { useI18n } from '../i18n/LocaleContext';

type Props = {
  checkIn: string;
  checkOut: string;
  flexibility: FlexibilityDays;
  flexTrip: FlexTrip;
  dualMonth?: boolean;
  onChange: (next: {
    checkIn: string;
    checkOut: string;
    flexibility?: FlexibilityDays;
    flexTrip?: FlexTrip;
  }) => void;
  onComplete?: () => void;
};

const FLEX_OPTIONS: FlexibilityDays[] = [0, 1, 2, 3];

const TAB_LABELS = {
  dates: 'tabDates',
  months: 'tabMonths',
  flexible: 'tabFlexible',
} as const;

export function SearchDatePanel({
  checkIn,
  checkOut,
  flexibility,
  flexTrip,
  dualMonth = true,
  onChange,
  onComplete,
}: Props) {
  const { m } = useI18n();
  const todayJ = todayJalali();
  const [tab, setTab] = useState<DatePanelTab>('dates');
  const [calYear, setCalYear] = useState(todayJ.year);
  const [calMonth, setCalMonth] = useState(todayJ.month);

  const onSelectDate = (date: string) => {
    const next = selectDateRange(date, checkIn, checkOut);
    onChange({ checkIn: next.checkIn, checkOut: next.checkOut, flexTrip: null });
    if (next.completed) onComplete?.();
  };

  const applyRange = (range: { checkIn: string; checkOut: string }, trip: FlexTrip = null) => {
    onChange({ checkIn: range.checkIn, checkOut: range.checkOut, flexTrip: trip });
    onComplete?.();
  };

  const setFlexibility = (days: FlexibilityDays) => {
    onChange({ checkIn, checkOut, flexibility: days });
  };

  return (
    <div className="search-date-panel">
      <div className="search-date-panel__tabs" role="tablist">
        {(['dates', 'months', 'flexible'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`search-date-panel__tab${tab === id ? ' is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            {m.search[TAB_LABELS[id]]}
          </button>
        ))}
      </div>

      {tab === 'dates' && (
        <div className="search-date-panel__body" role="tabpanel">
          <AvailabilityCalendar
            year={calYear}
            month={calMonth}
            months={dualMonth ? 2 : 1}
            days={{}}
            variant="search"
            showLegend={false}
            selectable
            compact={!dualMonth}
            checkIn={checkIn}
            checkOut={checkOut}
            onMonthChange={(y, mo) => {
              setCalYear(y);
              setCalMonth(mo);
            }}
            onSelectDate={onSelectDate}
          />
          <div className="search-date-panel__chips" role="group" aria-label={m.search.flexQuickLabel}>
            {FLEX_OPTIONS.map((days) => (
              <button
                key={days}
                type="button"
                className={`search-date-panel__chip${flexibility === days ? ' is-active' : ''}`}
                onClick={() => setFlexibility(days)}
              >
                {days === 0
                  ? m.search.flexExact
                  : days === 1
                    ? m.search.flex1Day
                    : days === 2
                      ? m.search.flex2Days
                      : m.search.flex3Days}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'months' && (
        <div className="search-date-panel__body search-date-panel__months" role="tabpanel">
          {upcomingJalaliMonths(12).map((mo) => (
            <button
              key={`${mo.year}-${mo.month}`}
              type="button"
              className="search-date-panel__month"
              onClick={() => applyRange(monthStayRange(mo.year, mo.month))}
            >
              {mo.label}
            </button>
          ))}
        </div>
      )}

      {tab === 'flexible' && (
        <div className="search-date-panel__body search-date-panel__flexible" role="tabpanel">
          <div className="search-date-panel__chips">
            <button
              type="button"
              className={`search-date-panel__chip${flexTrip === 'weekend' ? ' is-active' : ''}`}
              onClick={() => applyRange(nextWeekendRange(), 'weekend')}
            >
              {m.search.flexWeekend}
            </button>
            <button
              type="button"
              className={`search-date-panel__chip${flexTrip === 'week' ? ' is-active' : ''}`}
              onClick={() => applyRange(nextWeekRange(), 'week')}
            >
              {m.search.flexWeek}
            </button>
            <button
              type="button"
              className={`search-date-panel__chip${flexTrip === 'month' ? ' is-active' : ''}`}
              onClick={() => applyRange(nextMonthRange(), 'month')}
            >
              {m.search.flexMonth}
            </button>
          </div>
          <p className="search-date-panel__flex-label">{m.search.flexWindowLabel}</p>
          <div className="search-date-panel__chips">
            {FLEX_OPTIONS.map((days) => (
              <button
                key={`flex-${days}`}
                type="button"
                className={`search-date-panel__chip${flexibility === days ? ' is-active' : ''}`}
                onClick={() => setFlexibility(days)}
              >
                {days === 0
                  ? m.search.flexExactWindow
                  : days === 1
                    ? m.search.flexPlusMinus1
                    : days === 2
                      ? m.search.flexPlusMinus2
                      : m.search.flexPlusMinus3}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
