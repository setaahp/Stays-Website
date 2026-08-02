import { useMemo, useState } from 'react';
import type { TravelStampPlace } from '../api/client';
import { IconChevronLeft, IconChevronRight, getIcon, type IconName } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';

const STAMP_META: Array<{ icon: IconName; shape: string }> = [
  { icon: 'globe', shape: 'globe' },
  { icon: 'sun', shape: 'sun' },
  { icon: 'plane', shape: 'plane' },
  { icon: 'luggage', shape: 'suitcase' },
  { icon: 'mapPin', shape: 'pin' },
];

type Props = {
  places: Array<TravelStampPlace | null | undefined>;
  /** Empty slots shown as "next destination" (edit mode). */
  editable?: boolean;
  onSelectSlot?: (index: number) => void;
  pageSize?: number;
  showPager?: boolean;
  /** Public host profile: taller filled stamps with tinted borders. */
  variant?: 'edit' | 'public';
};

export function TravelStampsRow({
  places,
  editable = false,
  onSelectSlot,
  pageSize = 4,
  showPager = true,
  variant = 'edit',
}: Props) {
  const { m, t, locale } = useI18n();
  const [page, setPage] = useState(0);

  const slots = useMemo(() => {
    if (editable) {
      return Array.from({ length: 5 }, (_, i) => places[i] ?? null);
    }
    return places.filter((p): p is TravelStampPlace => Boolean(p?.name?.trim()));
  }, [places, editable]);

  const total = slots.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pages - 1);
  const start = safePage * pageSize;
  const visible = slots.slice(start, start + pageSize);
  const showingCount = visible.length;

  if (!editable && total === 0) return null;

  return (
    <div className={`zw-stamps${variant === 'public' ? ' zw-stamps--public' : ''}`}>
      <div className="zw-prof-edit__stamps zw-stamps__row" role="list">
        {visible.map((place, i) => {
          const index = start + i;
          const meta = STAMP_META[index % STAMP_META.length]!;
          const StampIcon = getIcon(meta.icon);
          const filled = Boolean(place?.name);
          const body = (
            <>
              <span className="zw-prof-edit__stamp-icon" aria-hidden>
                {filled && place?.flag ? (
                  <span className="zw-prof-edit__stamp-flag">{place.flag}</span>
                ) : (
                  <StampIcon size={22} />
                )}
              </span>
              {filled ? (
                <>
                  <span className="zw-prof-edit__stamp-name">{place?.name}</span>
                  {place?.country ? (
                    <span className="zw-stamps__country muted">{place.country}</span>
                  ) : null}
                </>
              ) : (
                <span className="zw-prof-edit__stamp-label">{m.profile.nextDestination}</span>
              )}
            </>
          );

          const className = `zw-prof-edit__stamp zw-prof-edit__stamp--${meta.shape}${filled ? ' is-filled' : ''}`;

          if (editable && onSelectSlot) {
            return (
              <button
                key={`${meta.shape}-${index}`}
                type="button"
                role="listitem"
                className={className}
                onClick={() => onSelectSlot(index)}
              >
                {body}
              </button>
            );
          }

          return (
            <div
              key={`${meta.shape}-${index}-${place?.name ?? 'empty'}`}
              role="listitem"
              className={className}
            >
              {body}
            </div>
          );
        })}
      </div>

      {showPager && total > 0 ? (
        <div className="zw-stamps__pager zw-stamps__pager--below">
          {total > pageSize ? (
            <button
              type="button"
              className="zw-stamps__arrow"
              disabled={safePage <= 0}
              aria-label={m.search.back}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              {locale === 'fa' ? <IconChevronRight size={16} /> : <IconChevronLeft size={16} />}
            </button>
          ) : null}
          <span className="muted zw-stamps__counter">
            {t(m.profile.stampPager, {
              page: String(safePage + 1),
              pages: String(pages),
              showing: String(showingCount),
              total: String(total),
            })}
          </span>
          {total > pageSize ? (
            <button
              type="button"
              className="zw-stamps__arrow"
              disabled={safePage >= pages - 1}
              aria-label={m.search.next}
              onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
            >
              {locale === 'fa' ? <IconChevronLeft size={16} /> : <IconChevronRight size={16} />}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
