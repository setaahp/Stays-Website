import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { staysApi, type TravelStampPlace, type TravelStamps } from '../api/client';
import { FieldEditModal } from '../components/FieldEditModal';
import { TravelStampsRow } from '../components/TravelStampsRow';
import { PROFILE_PROMPT_DEFS, type ProfilePromptKey } from '../config/profilePrompts';
import { useAuth } from '../context/AuthContext';
import { IconCamera, getIcon } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { geocodePlacesDebounced, type GeocodingResult } from '../utils/mapboxGeocoding';

const MAX_DIMENSION = 800;
const JPEG_QUALITY = 0.78;
const STAMP_COUNT = 5;

const AVATAR_COLORS = ['#E5677C', '#6A8D73', '#5B7C99', '#C47B5A', '#7B6B8A', '#B08D57'];

const COUNTRY_FLAGS: Record<string, string> = {
  ایران: '🇮🇷',
  iran: '🇮🇷',
  ترکیه: '🇹🇷',
  turkey: '🇹🇷',
  امارات: '🇦🇪',
  'united arab emirates': '🇦🇪',
  uae: '🇦🇪',
  فرانسه: '🇫🇷',
  france: '🇫🇷',
  ایتالیا: '🇮🇹',
  italy: '🇮🇹',
  اسپانیا: '🇪🇸',
  spain: '🇪🇸',
  آلمان: '🇩🇪',
  germany: '🇩🇪',
  انگلیس: '🇬🇧',
  'united kingdom': '🇬🇧',
  uk: '🇬🇧',
  آمریکا: '🇺🇸',
  'united states': '🇺🇸',
  usa: '🇺🇸',
  ژاپن: '🇯🇵',
  japan: '🇯🇵',
  تایلند: '🇹🇭',
  thailand: '🇹🇭',
  گرجستان: '🇬🇪',
  georgia: '🇬🇪',
  ارمنستان: '🇦🇲',
  armenia: '🇦🇲',
};

function flagForCountry(country?: string): string {
  if (!country) return '';
  const key = country.trim().toLowerCase();
  return COUNTRY_FLAGS[key] || COUNTRY_FLAGS[country.trim()] || '';
}

function avatarBg(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h + name.charCodeAt(i) * (i + 1)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h] ?? AVATAR_COLORS[0];
}

function normalizeStamps(raw?: TravelStamps | null): TravelStamps {
  const places = Array.from({ length: STAMP_COUNT }, (_, i) => {
    const p = raw?.places?.[i];
    if (!p?.name?.trim()) return null;
    return {
      name: p.name.trim(),
      country: p.country?.trim() || '',
      flag: p.flag?.trim() || flagForCountry(p.country) || '',
    };
  });
  return { show_public: raw?.show_public !== false, places };
}

async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

async function uploadAvatar(file: File): Promise<string> {
  const dataUrl = await compressImage(file);
  const signed = await staysApi.signMediaUpload({
    content_type: 'image/jpeg',
    filename: file.name || 'avatar.jpg',
  });
  const put = await staysApi.uploadSignedMedia(signed.data.upload_url, dataUrl);
  const fileUrl = put.data?.file_url;
  if (!put.ok || !fileUrl) {
    throw new Error('آپلود تصویر ممکن نشد.');
  }
  return fileUrl;
}

type EditTarget =
  | { kind: 'prompt'; key: ProfilePromptKey }
  | { kind: 'intro' }
  | { kind: 'stamp'; index: number };

export function ProfileEditPage() {
  const { user, refresh } = useAuth();
  const { m } = useI18n();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [placeQuery, setPlaceQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeocodingResult[]>([]);

  useEffect(() => {
    if (editTarget?.kind !== 'stamp') {
      setSuggestions([]);
      return;
    }
    const cancel = geocodePlacesDebounced(placeQuery, setSuggestions);
    return cancel;
  }, [editTarget, placeQuery]);

  if (!user) {
    return <Navigate to="/login" replace state={{ from: '/profile/edit' }} />;
  }

  const prompts = user.profile_prompts ?? {};
  const labels = m.profile.prompts;
  const intro = user.profile_intro?.trim() || '';
  const stamps = normalizeStamps(user.travel_stamps);
  const initial = (name: string) => (name || '?').charAt(0).toUpperCase();

  const saveStamps = async (next: TravelStamps) => {
    await staysApi.updateProfile({ travel_stamps: next });
    await refresh();
  };

  const saveField = async (values: Record<string, string>) => {
    if (!editTarget) return;
    setBusy(true);
    setError(null);
    try {
      if (editTarget.kind === 'prompt') {
        await staysApi.updateProfile({
          profile_prompts: { [editTarget.key]: values[editTarget.key]?.trim() ?? '' },
        });
      } else if (editTarget.kind === 'intro') {
        await staysApi.updateProfile({
          profile_intro: values.intro?.trim() || null,
        });
      } else {
        const name = placeQuery.trim() || values.place?.trim() || '';
        const places = [...stamps.places] as Array<TravelStampPlace | null>;
        places[editTarget.index] = name ? { name, country: '', flag: '' } : null;
        await saveStamps({ ...stamps, places });
      }
      await refresh();
      setEditTarget(null);
      setPlaceQuery('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const pickSuggestion = async (result: GeocodingResult) => {
    if (editTarget?.kind !== 'stamp') return;
    setBusy(true);
    setError(null);
    try {
      const places = [...stamps.places] as Array<TravelStampPlace | null>;
      places[editTarget.index] = {
        name: result.name,
        country: result.subtext,
        flag: flagForCountry(result.subtext.split(',').pop()?.trim()),
      };
      await saveStamps({ ...stamps, places });
      setEditTarget(null);
      setPlaceQuery('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const onToggleStamps = async (show: boolean) => {
    setError(null);
    try {
      await saveStamps({ ...stamps, show_public: show });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const onPickAvatar = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(m.profile.avatarInvalid);
      return;
    }
    setAvatarBusy(true);
    setError(null);
    try {
      const url = await uploadAvatar(file);
      await staysApi.updateProfile({ avatar_url: url });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAvatarBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const modalTitle =
    editTarget?.kind === 'intro'
      ? m.profile.addIntro
      : editTarget?.kind === 'stamp'
        ? m.profile.pickPlace
        : editTarget?.kind === 'prompt'
          ? labels[editTarget.key]
          : '';

  const modalFields =
    editTarget?.kind === 'intro'
      ? [{ key: 'intro', label: '', placeholder: m.profile.introPlaceholder, type: 'textarea' as const }]
      : editTarget?.kind === 'prompt'
        ? [{
            key: editTarget.key,
            label: '',
            placeholder: labels[editTarget.key],
            type: editTarget.key === 'fun_fact' || editTarget.key === 'obsessed_with' ? 'textarea' as const : 'text' as const,
          }]
        : [];

  const modalInitial =
    editTarget?.kind === 'intro'
      ? { intro }
      : editTarget?.kind === 'prompt'
        ? { [editTarget.key]: prompts[editTarget.key] ?? '' }
        : {};

  return (
    <div className="container page zw-prof-edit">
      <header className="zw-prof-edit__header">
        <h1 className="zw-prof-edit__title">{m.profile.myProfile}</h1>
        <p className="zw-prof-edit__sub">
          {m.profile.myProfileSub}{' '}
          <a
            className="zw-prof-edit__learn"
            href="https://www.airbnb.com/help/article/1237"
            target="_blank"
            rel="noreferrer"
          >
            {m.profile.learnMore}
          </a>
        </p>
      </header>

      <div className="zw-prof-edit__body">
        <aside className="zw-prof-edit__avatar-col">
          <div
            className="zw-prof-edit__avatar"
            style={user.avatar_url ? undefined : { background: avatarBg(user.full_name) }}
            aria-hidden
          >
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="" />
            ) : (
              <span>{initial(user.preferred_first_name || user.full_name)}</span>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="zw-prof-edit__file"
            aria-hidden
            tabIndex={-1}
            onChange={(e) => void onPickAvatar(e.target.files)}
          />
          <button
            type="button"
            className="zw-prof-edit__add"
            disabled={avatarBusy}
            onClick={() => fileRef.current?.click()}
          >
            <IconCamera size={16} />
            <span>{avatarBusy ? m.profile.uploading : m.profile.addPhoto}</span>
          </button>
        </aside>

        <div className="zw-prof-edit__main">
          <button
            type="button"
            className={`zw-prof-edit__intro${intro ? ' has-value' : ''}`}
            onClick={() => {
              setError(null);
              setEditTarget({ kind: 'intro' });
            }}
          >
            {intro ? (
              <p className="zw-prof-edit__intro-text">{intro}</p>
            ) : (
              <p className="zw-prof-edit__intro-placeholder">{m.profile.introPlaceholder}</p>
            )}
            <span className="zw-prof-edit__intro-link">
              {intro ? m.settings.actionEdit : m.profile.addIntro}
            </span>
          </button>

          <section className="zw-prof-edit__been">
            <div className="zw-prof-edit__been-head">
              <h2 className="zw-prof-edit__been-title">{m.profile.whereBeen}</h2>
              <label className="zw-settings__toggle zw-prof-edit__been-toggle" aria-label={m.profile.stampsPublic}>
                <input
                  type="checkbox"
                  checked={stamps.show_public}
                  onChange={(e) => void onToggleStamps(e.target.checked)}
                />
                <span className="zw-settings__switch" aria-hidden />
              </label>
            </div>
            <p className="zw-prof-edit__been-sub muted">{m.profile.stampsHint}</p>
            <TravelStampsRow
              places={stamps.places}
              editable
              pageSize={5}
              showPager={false}
              onSelectSlot={(index) => {
                setError(null);
                setPlaceQuery(stamps.places[index]?.name ?? '');
                setEditTarget({ kind: 'stamp', index });
              }}
            />
          </section>

          <div className="zw-prof-edit__fields" role="list">
            {PROFILE_PROMPT_DEFS.map((def) => {
              const value = prompts[def.key]?.trim() || '';
              const label = labels[def.key];
              const RowIcon = getIcon(def.icon);
              return (
                <button
                  key={def.key}
                  type="button"
                  role="listitem"
                  className={`zw-prof-edit__row${value ? ' has-value' : ''}`}
                  onClick={() => {
                    setError(null);
                    setEditTarget({ kind: 'prompt', key: def.key });
                  }}
                >
                  <span className="zw-prof-edit__row-icon" aria-hidden>
                    <RowIcon size={18} />
                  </span>
                  <span className="zw-prof-edit__row-text">
                    {value ? (
                      <>
                        <span className="zw-prof-edit__row-label">{label}</span>
                        <span className="zw-prof-edit__row-value">{value}</span>
                      </>
                    ) : (
                      <span className="zw-prof-edit__row-placeholder">{label}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && !editTarget ? <p className="error zw-prof-edit__error">{error}</p> : null}

      <div className="zw-prof-edit__done-bar">
        <Link
          to="/profile"
          className="btn btn-primary zw-prof-edit__done"
          onClick={(e) => {
            e.preventDefault();
            navigate('/profile');
          }}
        >
          {m.settings.done}
        </Link>
      </div>

      <FieldEditModal
        open={editTarget != null}
        title={modalTitle}
        onClose={() => {
          setEditTarget(null);
          setPlaceQuery('');
          setError(null);
        }}
        fields={modalFields}
        initialValues={modalInitial}
        onSave={saveField}
        saveLabel={m.hostDash.save}
        cancelLabel={m.hostDash.cancel}
        busy={busy}
        error={error}
        showCancel
      >
        {editTarget?.kind === 'stamp' ? (
          <div className="zw-prof-edit__place-suggest">
            <label className="field">
              <input
                className="input"
                value={placeQuery}
                placeholder={m.profile.placePlaceholder}
                onChange={(e) => setPlaceQuery(e.target.value)}
                autoComplete="off"
              />
            </label>
            {suggestions.length > 0 ? (
              <ul className="zw-prof-edit__suggest-list">
                {suggestions.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="zw-prof-edit__suggest-item"
                      disabled={busy}
                      onClick={() => void pickSuggestion(s)}
                    >
                      <strong>{s.name}</strong>
                      {s.subtext ? <span className="muted">{s.subtext}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </FieldEditModal>
    </div>
  );
}
