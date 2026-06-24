import { useEffect, type MouseEvent } from 'react';
import { CITY_COORDS } from '../constants';
import type { HostWizardForm } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
};

function staticMapUrl(lat: number, lng: number) {
  return `https://staticmap.openstreetmap.de/staticmap.php?center=${lat},${lng}&zoom=13&size=640x360&markers=${lat},${lng},red-pushpin`;
}

export function LocationStep({ form, onChange }: Props) {
  useEffect(() => {
    if (form.latitude != null && form.longitude != null) return;
    const city = form.city.trim();
    const coords = CITY_COORDS[city];
    if (coords) {
      onChange({ latitude: coords.lat, longitude: coords.lng });
    }
  }, [form.city, form.latitude, form.longitude, onChange]);

  const lat = form.latitude ?? 35.6892;
  const lng = form.longitude ?? 51.389;

  const onMapClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const span = 0.08;
    const nextLng = lng + (x - 0.5) * span * 2;
    const nextLat = lat - (y - 0.5) * span * 2;
    onChange({ latitude: Number(nextLat.toFixed(5)), longitude: Number(nextLng.toFixed(5)) });
  };

  const onCityBlur = () => {
    const coords = CITY_COORDS[form.city.trim()];
    if (coords) onChange({ latitude: coords.lat, longitude: coords.lng });
  };

  return (
    <div className="host-wizard-stack">
      <div className="host-wizard-location-grid">
        <label className="field">
          City
          <input
            className="input"
            value={form.city}
            onChange={(e) => onChange({ city: e.target.value })}
            onBlur={onCityBlur}
            placeholder="Tehran"
            required
          />
        </label>
        <label className="field">
          Country
          <input
            className="input"
            value={form.country}
            onChange={(e) => onChange({ country: e.target.value })}
          />
        </label>
      </div>

      <label className="field">
        Street address
        <input
          className="input"
          value={form.address}
          onChange={(e) => onChange({ address: e.target.value })}
          placeholder="Neighborhood, street, building number"
          required
        />
      </label>

      <div className="host-wizard-map">
        <p className="muted host-wizard-map__hint">Click the map to adjust your pin</p>
        <div
          className="host-wizard-map__surface"
          role="button"
          tabIndex={0}
          onClick={onMapClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onMapClick(e as unknown as MouseEvent<HTMLDivElement>);
          }}
          style={{ backgroundImage: `url(${staticMapUrl(lat, lng)})` }}
        >
          <span className="host-wizard-map__pin" aria-hidden />
        </div>
        <p className="muted host-wizard-map__coords">
          {form.latitude != null && form.longitude != null
            ? `${form.latitude.toFixed(4)}, ${form.longitude.toFixed(4)}`
            : 'Set a city or click the map'}
        </p>
      </div>
    </div>
  );
}
