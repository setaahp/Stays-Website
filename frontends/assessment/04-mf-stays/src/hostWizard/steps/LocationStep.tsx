import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CITY_COORDS } from '../constants';
import { citiesForProvince, IRAN_PROVINCES, provinceForCity } from '../iranLocations';
import type { HostWizardForm } from '../types';
import { reverseGeocodeCity } from '../../utils/mapboxGeocoding';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

const TILE_URL = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

export function LocationStep({ form, onChange, error }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const cities = useMemo(() => citiesForProvince(form.province), [form.province]);

  useEffect(() => {
    if (form.latitude != null && form.longitude != null) return;
    const city = form.city.trim();
    const coords = CITY_COORDS[city];
    if (coords) onChange({ latitude: coords.lat, longitude: coords.lng });
  }, [form.city, form.latitude, form.longitude, onChange]);

  const lat = form.latitude ?? 35.6892;
  const lng = form.longitude ?? 51.389;

  useEffect(() => {
    const el = mapEl.current;
    if (!el) return;

    if (!mapRef.current) {
      const map = L.map(el, {
        center: [lat, lng],
        zoom: 14,
        scrollWheelZoom: false,
      });
      L.tileLayer(TILE_URL, {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
      }).addTo(map);

      const icon = L.divIcon({
        className: 'host-wizard-map-marker',
        html: '<span class="host-wizard-map-marker__pin"></span>',
        iconSize: [28, 36],
        iconAnchor: [14, 36],
      });

      const applyCoords = (nextLat: number, nextLng: number) => {
        onChange({
          latitude: Number(nextLat.toFixed(5)),
          longitude: Number(nextLng.toFixed(5)),
        });
        void reverseGeocodeCity(nextLat, nextLng).then((city) => {
          if (!city) return;
          const province = provinceForCity(city);
          onChange(province ? { city, province } : { city });
        });
      };

      const marker = L.marker([lat, lng], { draggable: true, icon }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        applyCoords(pos.lat, pos.lng);
      });

      map.on('click', (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        applyCoords(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
      markerRef.current = marker;
      requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    } else {
      mapRef.current.setView([lat, lng], mapRef.current.getZoom(), { animate: false });
      markerRef.current?.setLatLng([lat, lng]);
    }
  }, [lat, lng, onChange]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  const selectProvince = (province: string) => {
    const nextCities = citiesForProvince(province);
    const keepCity = nextCities.includes(form.city) ? form.city : '';
    const coords = keepCity ? CITY_COORDS[keepCity] : undefined;
    onChange({
      province,
      city: keepCity,
      neighborhood: keepCity ? form.neighborhood : '',
      ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
    });
  };

  const selectCity = (city: string) => {
    const coords = CITY_COORDS[city];
    onChange({
      city,
      ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
    });
  };

  const provinceInvalid = Boolean(error && (error.includes('استان') || error.includes('province')));
  const cityInvalid = Boolean(error && error.includes('شهر'));
  const addressInvalid = Boolean(error && error.includes('آدرس'));

  return (
    <div className="host-wizard-stack">
      <div className="host-wizard-address-form">
        <label className="field">
          استان <span className="host-wizard-req">*</span>
          <select
            className={`input${provinceInvalid ? ' is-invalid' : ''}`}
            value={form.province}
            onChange={(e) => selectProvince(e.target.value)}
            required
          >
            <option value="">انتخاب استان</option>
            {IRAN_PROVINCES.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          شهر <span className="host-wizard-req">*</span>
          <select
            className={`input${cityInvalid ? ' is-invalid' : ''}`}
            value={form.city}
            onChange={(e) => selectCity(e.target.value)}
            disabled={!form.province}
            required
          >
            <option value="">{form.province ? 'انتخاب شهر' : 'ابتدا استان را انتخاب کن'}</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          محله
          <input
            className="input"
            value={form.neighborhood}
            onChange={(e) => onChange({ neighborhood: e.target.value })}
            placeholder="مثلاً ونک، جنت‌آباد، سعادت‌آباد…"
            autoComplete="address-level3"
          />
          <span className="muted host-wizard-field-hint">
            فهرست سلسله‌مراتبی محله هنوز در پروژه نیست — فعلاً به‌صورت متن آزاد.
          </span>
        </label>

        <label className="field">
          آدرس <span className="host-wizard-req">*</span>
          <input
            className={`input${addressInvalid ? ' is-invalid' : ''}`}
            value={form.address}
            onChange={(e) => onChange({ address: e.target.value })}
            placeholder="خیابان، کوچه…"
            autoComplete="street-address"
            required
          />
        </label>

        <div className="host-wizard-location-grid">
          <label className="field">
            پلاک
            <input
              className="input"
              value={form.plaque}
              onChange={(e) => onChange({ plaque: e.target.value })}
              placeholder="مثلاً ۱۲"
              inputMode="numeric"
            />
          </label>
          <label className="field">
            واحد
            <input
              className="input"
              value={form.unit}
              onChange={(e) => onChange({ unit: e.target.value })}
              placeholder="مثلاً ۳"
            />
          </label>
        </div>

        <label className="field">
          تلفن ثابت
          <input
            className="input"
            value={form.landline_phone}
            onChange={(e) => onChange({ landline_phone: e.target.value })}
            placeholder="021xxxxxxxx"
            inputMode="tel"
            autoComplete="tel-national"
          />
        </label>

        <label className="field">
          کدپستی
          <input
            className="input"
            value={form.postal_code}
            onChange={(e) => onChange({ postal_code: e.target.value })}
            placeholder="۱۰ رقم"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={10}
          />
        </label>
      </div>

      <div className="host-wizard-map">
        <p className="muted host-wizard-map__hint">
          پین را بکش یا روی نقشه بزن تا موقعیت دقیق تنظیم شود. قبل از رزرو، محدوده تقریبی به مهمان نشان داده
          می‌شود.
        </p>
        <div ref={mapEl} className="host-wizard-map__leaflet" />
        <p className="muted host-wizard-map__coords">
          {form.latitude != null && form.longitude != null
            ? `${form.latitude.toFixed(4)}, ${form.longitude.toFixed(4)}`
            : 'استان و شهر را انتخاب کن یا روی نقشه بزن'}
        </p>
      </div>

      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
