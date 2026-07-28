import type { ListingHighlight } from '../../utils/listingDetail';
import { IconCompass, IconDot, IconStar, IconUmbrella } from '../../design-system/icons';
import { useI18n } from '../../i18n/LocaleContext';

const ICONS: Record<string, typeof IconDot> = {
  self_check_in: IconDot,
  free_cancel: IconUmbrella,
  great_location: IconCompass,
  instant_book: IconStar,
  wifi: IconDot,
};

type Props = {
  highlights: ListingHighlight[];
};

export function ListingHighlights({ highlights }: Props) {
  const { m } = useI18n();
  if (!highlights.length) return null;

  const labels = m.detail.highlights as Record<string, string>;

  return (
    <ul className="zw-detail-highlights">
      {highlights.map((h) => {
        const Icon = ICONS[h.id] ?? IconDot;
        return (
          <li key={h.id} className="zw-detail-highlights__item">
            <span className="zw-detail-highlights__icon" aria-hidden>
              <Icon size={24} />
            </span>
            <span>{labels[h.label] ?? h.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
