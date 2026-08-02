import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CITY_COORDS } from '../constants';
import type { HostWizardForm } from '../types';
import {
  geocodePlacesDebounced,
  reverseGeocodeCity,
  type GeocodingResult,
} from '../../utils/mapboxGeocoding';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

const TILE_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

export function LocationStep({ form, onChange, error }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [suggestions, setSuggestions] = useState<GeocodingResult[]>([]);
  const [query, setQuery] = useState(form.address || form.city);

  useEffect(() => {
    if (form.latitude != null && form.longitude != null) return;
    const city = form.city.trim();
    const coords = CITY_COORDS[city];
    if (coords) onChange({ latitude: coords.lat, longitude: coords.lng });
  }, [form.city, form.latitude, form.longitude, onChange]);

  useEffect(() => {
    const cancel = geocodePlacesDebounced(query, setSuggestions);
    return cancel;
  }, [query]);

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

      const marker = L.marker([lat, lng], { draggable: true, icon }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChange({
          latitude: Number(pos.lat.toFixed(5)),
          longitude: Number(pos.lng.toFixed(5)),
        });
        void reverseGeocodeCity(pos.lat, pos.lng).then((city) => {
          if (city) onChange({ city });
        });
      });

      map.on('click', (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        onChange({
          latitude: Number(e.latlng.lat.toFixed(5)),
          longitude: Number(e.latlng.lng.toFixed(5)),
        });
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

  const pickSuggestion = (s: GeocodingResult) => {
    setQuery(s.name);
    setSuggestions([]);
    const coords = CITY_COORDS[s.city] ?? CITY_COORDS[s.name];
    onChange({
      city: s.city || s.name,
      address: s.subtext ? `${s.name}, ${s.subtext}` : s.name,
      latitude: s.latitude ?? coords?.lat ?? null,
      longitude: s.longitude ?? coords?.lng ?? null,
    });
  };

  return (
    <div className="host-wizard-stack">
      <label className="field host-wizard-autocomplete">
        آدرس
        <input
          className={`input${error ? ' is-invalid' : ''}`}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange({ address: e.target.value });
          }}
          placeholder="خیابان، محله، شهر…"
          autoComplete="off"
        />
        {suggestions.length > 0 && (
          <ul className="host-wizard-autocomplete__list" role="listbox">
            {suggestions.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => pickSuggestion(s)}>
                  <strong>{s.name}</strong>
                  <span className="muted">{s.subtext}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </label>

      <div className="host-wizard-location-grid">
        <label className="field">
          شهر
          <input
            className="input"
            value={form.city}
            onChange={(e) => onChange({ city: e.target.value })}
            onBlur={() => {
              const coords = CITY_COORDS[form.city.trim()];
              if (coords) onChange({ latitude: coords.lat, longitude: coords.lng });
            }}
            placeholder="تهران"
            required
          />
        </label>
        <label className="field">
          کشور
          <input
            className="input"
            value={form.country}
            onChange={(e) => onChange({ country: e.target.value })}
          />
        </label>
      </div>

      <div className="host-wizard-map">
        <p className="muted host-wizard-map__hint">
          پین را بکش تا موقعیت دقیق تنظیم شود. قبل از رزرو، محدوده تقریبی به مهمان نشان داده می‌شود.
        </p>
        <div ref={mapEl} className="host-wizard-map__leaflet" />
        <p className="muted host-wizard-map__coords">
          {form.latitude != null && form.longitude != null
            ? `${form.latitude.toFixed(4)}, ${form.longitude.toFixed(4)}`
            : 'آدرس را جستجو کن یا روی نقشه بزن'}
        </p>
      </div>

      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
