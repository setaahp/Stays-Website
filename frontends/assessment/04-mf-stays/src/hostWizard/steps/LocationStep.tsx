import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CITY_COORDS } from '../constants';
import { citiesForProvince, IRAN_PROVINCES, provinceForCity } from '../iranLocations';
import type { HostWizardForm } from '../types';
import { geocodeListingLocation, reverseGeocodeDetails } from '../../utils/mapboxGeocoding';
import { bindClickToScrollZoom } from '../../utils/leafletClickToZoom';
import { applyLeafletTileGapFix, bindMapRepaintOnPageScroll } from '../../utils/leafletTileFix';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

const TILE_URL = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
const ADDRESS_GEOCODE_MS = 600;

const MSG_NEED_CITY = 'لطفاً ابتدا شهر را انتخاب کنید تا آدرس روی نقشه پیدا شود.';
const MSG_GEOCODE_FAIL =
  'پیدا کردن آدرس روی نقشه ممکن نشد؛ دوباره تلاش کنید یا پین را دستی جابه‌جا کنید.';

type MapWithZoomBind = L.Map & {
  __zoomBind?: { destroy: () => void };
  __scrollUnbind?: () => void;
};

export function LocationStep({ form, onChange, error }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapWrapRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapWithZoomBind | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const addressRef = useRef(form.address);
  addressRef.current = form.address;
  const geocodeSeq = useRef(0);
  /** Skip one map→form sync after we programmatically move the pin from geocode. */
  const ignoreNextViewSync = useRef(false);
  const [geoHint, setGeoHint] = useState<string | null>(null);
  const [pinAddress, setPinAddress] = useState<string | null>(null);
  const [wheelZoomActive, setWheelZoomActive] = useState(false);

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
    const wrap = mapWrapRef.current;
    if (!el || !wrap) return;

    if (!mapRef.current) {
      const map = L.map(el, {
        center: [lat, lng],
        zoom: 14,
        scrollWheelZoom: false,
      }) as MapWithZoomBind;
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
        onChangeRef.current({
          latitude: Number(nextLat.toFixed(5)),
          longitude: Number(nextLng.toFixed(5)),
        });
        void reverseGeocodeDetails(nextLat, nextLng).then((details) => {
          if (!details) return;
          if (details.formatted_address) setPinAddress(details.formatted_address);

          const patch: Partial<HostWizardForm> = {};
          if (details.city) {
            patch.city = details.city;
            const province = provinceForCity(details.city);
            if (province) patch.province = province;
          }
          if (details.neighbourhood) patch.neighborhood = details.neighbourhood;

          // Fill street line from Neshan only when the user hasn't typed a real address yet.
          const currentAddress = addressRef.current.trim();
          if (details.route_name && currentAddress.length < 3) {
            patch.address = details.route_name;
          }

          if (Object.keys(patch).length) onChangeRef.current(patch);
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

      map.__zoomBind = bindClickToScrollZoom(map, wrap, { onChange: setWheelZoomActive });
      applyLeafletTileGapFix();
      map.__scrollUnbind = bindMapRepaintOnPageScroll(map);

      mapRef.current = map;
      markerRef.current = marker;
      requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    } else if (!ignoreNextViewSync.current) {
      mapRef.current.setView([lat, lng], mapRef.current.getZoom(), { animate: false });
      markerRef.current?.setLatLng([lat, lng]);
    }
    ignoreNextViewSync.current = false;
  }, [lat, lng]);

  useEffect(() => {
    return () => {
      mapRef.current?.__zoomBind?.destroy();
      mapRef.current?.__scrollUnbind?.();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Debounced forward geocode when the user types an address (via stays → Neshan).
  useEffect(() => {
    const address = form.address.trim();
    if (address.length < 5) {
      setGeoHint(null);
      return;
    }

    if (!form.city.trim()) {
      setGeoHint(MSG_NEED_CITY);
      return;
    }

    setGeoHint(null);
    const seq = ++geocodeSeq.current;
    const timer = window.setTimeout(() => {
      void geocodeListingLocation({
        address: form.address,
        neighborhood: form.neighborhood,
        city: form.city,
        province: form.province,
        country: 'ایران',
      })
        .then((coords) => {
          if (seq !== geocodeSeq.current) return;
          if (!coords) {
            console.error('[stays] geocodeListingLocation returned no coordinates');
            setGeoHint(MSG_GEOCODE_FAIL);
            return;
          }
          setGeoHint(null);
          ignoreNextViewSync.current = true;
          onChangeRef.current({
            latitude: coords.latitude,
            longitude: coords.longitude,
          });
          if (mapRef.current && markerRef.current) {
            const next: L.LatLngExpression = [coords.latitude, coords.longitude];
            markerRef.current.setLatLng(next);
            mapRef.current.setView(next, Math.max(mapRef.current.getZoom(), 15), { animate: true });
          }
          void reverseGeocodeDetails(coords.latitude, coords.longitude).then((details) => {
            if (details?.formatted_address) setPinAddress(details.formatted_address);
          });
        })
        .catch((err) => {
          if (seq !== geocodeSeq.current) return;
          console.error('[stays] LocationStep address geocode failed:', err);
          setGeoHint(MSG_GEOCODE_FAIL);
        });
    }, ADDRESS_GEOCODE_MS);

    return () => window.clearTimeout(timer);
  }, [form.address, form.neighborhood, form.city, form.province]);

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
          {geoHint && (
            <span className="error host-wizard-field-hint" role="status">
              {geoHint}
            </span>
          )}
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
          با تایپ آدرس، موقعیت روی نقشه به‌روز می‌شود. پین را بکش یا روی نقشه بزن تا دقیق‌تر تنظیم شود.
          قبل از رزرو، محدوده تقریبی به مهمان نشان داده می‌شود.
        </p>
        <div
          ref={mapWrapRef}
          className={`host-wizard-map__surface${wheelZoomActive ? ' is-wheel-active' : ''}`}
        >
          <div ref={mapEl} className="host-wizard-map__leaflet" />
          {!wheelZoomActive && (
            <div className="zw-map-zoom-hint" aria-hidden="true">
              برای زوم کلیک کنید
            </div>
          )}
        </div>
        {pinAddress && <p className="host-wizard-map__pin-address">{pinAddress}</p>}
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
