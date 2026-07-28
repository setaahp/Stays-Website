import type { BedroomCard } from '../../utils/listingDetail';
import { IconHome } from '../../design-system/icons';
import { useI18n } from '../../i18n/LocaleContext';

type Props = {
  bedrooms: BedroomCard[];
};

export function ListingSleeping({ bedrooms }: Props) {
  const { m, t } = useI18n();
  if (!bedrooms.length) return null;

  return (
    <section className="detail-section">
      <h2>{m.detail.sleepingTitle}</h2>
      <div className="zw-detail-sleeping">
        {bedrooms.map((b) => (
          <article key={b.index} className="zw-detail-sleeping__card">
            <span className="zw-detail-sleeping__icon" aria-hidden>
              <IconHome size={28} />
            </span>
            <div>
              <strong>
                {t(m.detail.sleeping.bedroomLabel, { n: String(b.index) })}
              </strong>
              <p className="muted">{m.detail.sleeping[b.bedLabel as 'bedQueen' | 'bedDouble']}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
