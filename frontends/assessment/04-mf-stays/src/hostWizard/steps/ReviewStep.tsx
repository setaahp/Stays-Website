import type { HostWizardForm } from '../types';
import { PROPERTY_TYPES, ROOM_TYPES, CANCELLATION_POLICIES } from '../constants';
import { amenityLabel } from '../../components/AmenityIcon';
import { buildDescription } from '../validation';

type Props = {
  form: HostWizardForm;
};

export function ReviewStep({ form }: Props) {
  const cover = form.photos[0];
  const propertyLabel = PROPERTY_TYPES.find((p) => p.value === form.property_type)?.label ?? form.property_type;
  const roomLabel = ROOM_TYPES.find((r) => r.value === form.room_type)?.label ?? form.room_type;
  const policy = CANCELLATION_POLICIES.find((p) => p.value === form.cancellation_policy);
  const description = buildDescription(form);
  const price = form.price_per_night.toLocaleString('fa-IR');

  return (
    <div className="host-wizard-review">
      <article className="host-wizard-review__card">
        <div className="host-wizard-review__photo">
          {cover ? <img src={cover} alt="" /> : <div className="host-wizard-review__photo-empty">بدون عکس</div>}
          {form.instant_book && <span className="host-wizard-review__badge">رزرو آنی</span>}
        </div>
        <div className="host-wizard-review__card-body">
          <p className="muted host-wizard-review__meta">
            {propertyLabel} · {roomLabel} · {form.city || '—'}
          </p>
          <h2 className="host-wizard-review__title">{form.title || 'بدون عنوان'}</h2>
          <p className="host-wizard-review__price">
            <strong>{price}</strong> <span className="muted">/ شب</span>
          </p>
        </div>
      </article>

      <section className="host-wizard-review__detail">
        <h3>جزئیات</h3>
        <ul className="host-wizard-review__facts">
          <li>{form.max_guests} مهمان</li>
          <li>{form.bedrooms} اتاق خواب</li>
          <li>{form.beds} تخت</li>
          <li>{form.baths} حمام</li>
          <li>
            {form.min_nights}–{form.max_nights} شب
          </li>
          <li>{policy?.label ?? form.cancellation_policy}</li>
        </ul>

        {description && (
          <>
            <h3>توضیحات</h3>
            <p className="host-wizard-review__desc">{description}</p>
          </>
        )}

        {form.amenities.length > 0 && (
          <>
            <h3>امکانات</h3>
            <p className="host-wizard-review__amenities">
              {form.amenities.map((a) => amenityLabel(a)).join(' · ')}
            </p>
          </>
        )}

        {form.photos.length > 1 && (
          <>
            <h3>گالری ({form.photos.length.toLocaleString('fa-IR')} عکس)</h3>
            <div className="host-wizard-review__gallery">
              {form.photos.slice(0, 6).map((url, i) => (
                <img key={`${i}-${url.slice(0, 24)}`} src={url} alt="" />
              ))}
            </div>
          </>
        )}

        <p className="muted host-wizard-review__address">
          {form.address}
          {form.city ? `، ${form.city}` : ''}
          {form.country ? ` · ${form.country}` : ''}
        </p>
      </section>
    </div>
  );
}
