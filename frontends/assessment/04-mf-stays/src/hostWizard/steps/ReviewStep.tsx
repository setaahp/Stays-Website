import type { HostWizardForm } from '../types';
import {
  ENVIRONMENT_TYPES,
  IRANIAN_AMENITY_OPTIONS,
  LOCAL_POLICY_OPTIONS,
  PROPERTY_TYPES,
  ROOM_TYPES,
} from '../constants';
import { amenityLabel } from '../../components/AmenityIcon';
import { buildDescription } from '../validation';
import { ListingPhoto } from '../../components/ListingPhoto';

type Props = {
  form: HostWizardForm;
};

function policyLabel(value: string) {
  return LOCAL_POLICY_OPTIONS.find((p) => p.value === value)?.label ?? (value || '—');
}

export function ReviewStep({ form }: Props) {
  const cover = form.photos[0];
  const propertyLabel = PROPERTY_TYPES.find((p) => p.value === form.property_type)?.label ?? form.property_type;
  const roomLabel = ROOM_TYPES.find((r) => r.value === form.room_type)?.label ?? form.room_type;
  const envLabel =
    ENVIRONMENT_TYPES.find((e) => e.value === form.environment_type)?.label ?? form.environment_type;
  const description = buildDescription(form);
  const price = form.price_per_night.toLocaleString('fa-IR');
  const weekend =
    form.weekend_price != null && form.weekend_price > 0
      ? form.weekend_price.toLocaleString('fa-IR')
      : null;

  const amenityNames = form.amenities.map((a) => {
    const local = IRANIAN_AMENITY_OPTIONS.find((o) => o.key === a);
    return local?.label ?? amenityLabel(a);
  });

  return (
    <div className="host-wizard-review">
      <article className="host-wizard-review__card">
        <div className="host-wizard-review__photo">
          {cover ? <ListingPhoto src={cover} alt="" /> : <div className="host-wizard-review__photo-empty">بدون عکس</div>}
          {envLabel ? <span className="host-wizard-review__badge host-wizard-review__badge--env">{envLabel}</span> : null}
        </div>
        <div className="host-wizard-review__card-body">
          <p className="muted host-wizard-review__meta">
            {propertyLabel} · {roomLabel} · {form.city || '—'}
          </p>
          <h2 className="host-wizard-review__title">{form.title || 'بدون عنوان'}</h2>
          <div className="host-wizard-review__pricing">
            <p className="host-wizard-review__price">
              <strong>{price}</strong> <span className="muted">تومان / شب عادی</span>
            </p>
            {weekend && (
              <p className="host-wizard-review__price host-wizard-review__price--weekend">
                <strong>{weekend}</strong> <span className="muted">تومان / پنج‌شنبه و جمعه</span>
              </p>
            )}
          </div>
        </div>
      </article>

      <section className="host-wizard-review__detail">
        <h3>خلاصه</h3>
        <ul className="host-wizard-review__facts">
          <li>{form.max_guests.toLocaleString('fa-IR')} مهمان</li>
          <li>{form.bedrooms.toLocaleString('fa-IR')} اتاق خواب</li>
          <li>{form.beds.toLocaleString('fa-IR')} تخت</li>
          <li>{form.baths.toLocaleString('fa-IR')} حمام</li>
          {envLabel ? <li>بافت: {envLabel}</li> : null}
        </ul>

        <h3>قوانین محلی</h3>
        <ul className="host-wizard-review__facts">
          <li>
            سند ازدواج:{' '}
            {form.requires_marriage_certificate ? 'الزامی' : 'ضروری نیست'}
          </li>
          <li>مهمانی: {policyLabel(form.party_policy)}</li>
          <li>حیوان خانگی: {policyLabel(form.pets_policy)}</li>
        </ul>

        {description && (
          <>
            <h3>توضیحات</h3>
            <p className="host-wizard-review__desc">{description}</p>
          </>
        )}

        {amenityNames.length > 0 && (
          <>
            <h3>امکانات</h3>
            <p className="host-wizard-review__amenities">{amenityNames.join(' · ')}</p>
          </>
        )}

        {form.photos.length > 1 && (
          <>
            <h3>گالری ({form.photos.length.toLocaleString('fa-IR')} عکس)</h3>
            <div className="host-wizard-review__gallery">
              {form.photos.slice(0, 6).map((url, i) => (
                <ListingPhoto key={`${i}-${url.slice(0, 24)}`} src={url} alt="" />
              ))}
            </div>
          </>
        )}

        <p className="muted host-wizard-review__address">
          {[
            form.address,
            form.plaque ? `پلاک ${form.plaque}` : '',
            form.unit ? `واحد ${form.unit}` : '',
            form.neighborhood,
            form.city,
            form.province,
            form.postal_code ? `کدپستی ${form.postal_code}` : '',
            form.country,
          ]
            .filter(Boolean)
            .join('، ')}
          {form.landline_phone ? ` · تلفن ${form.landline_phone}` : ''}
        </p>
      </section>
    </div>
  );
}
