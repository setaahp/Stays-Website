import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { staysApi, type Listing } from '../api/client';
import { AmenityIcon, amenityLabel } from './AmenityIcon';
import { DetailModal } from './detail/DetailModal';
import { useToast } from './Toast';
import { POPULAR_AMENITY_KEYS } from '../hostWizard/constants';
import { useI18n } from '../i18n/LocaleContext';
import { amenityCatalogGroups } from '../utils/amenityCatalog';
import { formatListingClock } from '../utils/staySchedule';
import { ListingPhoto } from './ListingPhoto';

export type ListingEditTab = 'basic' | 'media' | 'pricing' | 'times' | 'amenities';

type Draft = {
  title: string;
  description: string;
  photos: string[];
  price_per_night: number;
  cleaning_fee: number;
  max_guests: number;
  check_in_time: string;
  check_out_time: string;
  access_instructions: string;
  amenities: string[];
};

type Props = {
  open: boolean;
  listing: Listing | null;
  onClose: () => void;
  /** Called with optimistic + server-confirmed listing. */
  onSaved: (listing: Listing) => void;
};

const TABS: ListingEditTab[] = ['basic', 'media', 'pricing', 'times', 'amenities'];

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.72;

function listingToDraft(l: Listing): Draft {
  return {
    title: l.title ?? '',
    description: l.description ?? '',
    photos: Array.isArray(l.photos) ? [...l.photos] : [],
    price_per_night: Number(l.price_per_night) || 0,
    cleaning_fee: Number(l.cleaning_fee) || 0,
    max_guests: Math.max(1, Number(l.max_guests) || 1),
    check_in_time: formatListingClock(l.check_in_time, '15:00'),
    check_out_time: formatListingClock(l.check_out_time, '11:00'),
    access_instructions: l.access_instructions ?? '',
    amenities: Array.isArray(l.amenities) ? [...l.amenities] : [],
  };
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

async function uploadCompressed(dataUrl: string, filename: string): Promise<string> {
  const signed = await staysApi.signMediaUpload({
    content_type: 'image/jpeg',
    filename,
  });
  const put = await staysApi.uploadSignedMedia(signed.data.upload_url, dataUrl);
  const fileUrl = put.data?.file_url;
  if (!put.ok || !fileUrl) {
    throw new Error('آپلود تصویر ممکن نشد.');
  }
  return fileUrl;
}

export function ListingEditModal({ open, listing, onClose, onSaved }: Props) {
  const { m } = useI18n();
  const { showToast } = useToast();
  const le = m.listingEdit;
  const [tab, setTab] = useState<ListingEditTab>('basic');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragIndex = useRef<number | null>(null);

  useEffect(() => {
    if (!open || !listing) return;
    setDraft(listingToDraft(listing));
    setTab('basic');
    setError(null);
  }, [open, listing]);

  const patch = useCallback((partial: Partial<Draft>) => {
    setDraft((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const tabLabel = (id: ListingEditTab) => {
    const map: Record<ListingEditTab, string> = {
      basic: le.tabBasic,
      media: le.tabMedia,
      pricing: le.tabPricing,
      times: le.tabTimes,
      amenities: le.tabAmenities,
    };
    return map[id];
  };

  const groups = useMemo(() => amenityCatalogGroups(), []);

  const toggleAmenity = (key: string) => {
    if (!draft) return;
    const next = draft.amenities.includes(key)
      ? draft.amenities.filter((a) => a !== key)
      : [...draft.amenities, key];
    patch({ amenities: next });
  };

  const readFiles = async (files: FileList | File[]) => {
    if (!draft) return;
    setUploadBusy(true);
    setError(null);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImage(file);
        urls.push(await uploadCompressed(dataUrl, file.name || 'photo.jpg'));
      }
      if (urls.length) patch({ photos: [...draft.photos, ...urls] });
    } catch (e) {
      setError(e instanceof Error ? e.message : le.uploadFailed);
    } finally {
      setUploadBusy(false);
    }
  };

  const reorderPhoto = (from: number, to: number) => {
    if (!draft || from === to) return;
    const next = [...draft.photos];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    patch({ photos: next });
  };

  async function save() {
    if (!listing || !draft) return;
    if (!draft.title.trim()) {
      setError(le.titleRequired);
      setTab('basic');
      return;
    }
    if (draft.max_guests < 1) {
      setError(le.maxGuestsInvalid);
      setTab('pricing');
      return;
    }
    if (draft.check_in_time === draft.check_out_time) {
      setError(le.timesMustDiffer);
      setTab('times');
      return;
    }

    const payload = {
      title: draft.title.trim(),
      description: draft.description,
      photos: draft.photos,
      price_per_night: Number(draft.price_per_night) || 0,
      cleaning_fee: Number(draft.cleaning_fee) || 0,
      max_guests: Math.floor(Number(draft.max_guests)),
      check_in_time: draft.check_in_time,
      check_out_time: draft.check_out_time,
      access_instructions: draft.access_instructions,
      amenities: draft.amenities,
    };

    const optimistic: Listing = { ...listing, ...payload };
    onSaved(optimistic);
    setBusy(true);
    setError(null);
    try {
      const res = await staysApi.patchListing(listing.id, payload);
      onSaved(res.data);
      showToast(le.savedOk, 'success');
      onClose();
    } catch (e) {
      onSaved(listing);
      setError(e instanceof Error ? e.message : le.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  if (!listing || !draft) {
    return (
      <DetailModal open={open} title={le.title} onClose={onClose} className="zw-listing-edit-modal">
        <p className="muted">…</p>
      </DetailModal>
    );
  }

  return (
    <DetailModal
      open={open}
      title={`${le.title}: ${listing.title}`}
      onClose={onClose}
      className="zw-listing-edit-modal"
    >
      <p className="muted zw-listing-edit__hint">{le.hint}</p>

      <div className="zw-listing-edit__tabs" role="tablist" aria-label={le.tabsLabel}>
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`zw-listing-edit__tab${tab === id ? ' is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            {tabLabel(id)}
          </button>
        ))}
      </div>

      <div className="zw-listing-edit__panel" role="tabpanel">
        {tab === 'basic' && (
          <div className="zw-listing-edit__stack">
            <label className="field">
              {le.fieldTitle}
              <input
                className="input"
                value={draft.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <label className="field">
              {le.fieldDescription}
              <textarea
                className="input"
                rows={6}
                value={draft.description}
                onChange={(e) => patch({ description: e.target.value })}
              />
            </label>
          </div>
        )}

        {tab === 'media' && (
          <div className="zw-listing-edit__stack">
            <p className="muted">{le.mediaHint}</p>
            <div className="zw-listing-edit__photos">
              {draft.photos.map((url, i) => (
                <div
                  key={`${url}-${i}`}
                  className="zw-listing-edit__photo"
                  draggable
                  onDragStart={() => {
                    dragIndex.current = i;
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex.current != null) reorderPhoto(dragIndex.current, i);
                    dragIndex.current = null;
                  }}
                >
                  <ListingPhoto src={url} alt="" />
                  {i === 0 ? <span className="zw-listing-edit__cover">{le.cover}</span> : null}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      patch({ photos: draft.photos.filter((_, idx) => idx !== i) })
                    }
                  >
                    {le.removePhoto}
                  </button>
                </div>
              ))}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) void readFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="btn btn-outline"
              disabled={uploadBusy}
              onClick={() => fileRef.current?.click()}
            >
              {uploadBusy ? le.uploading : le.addPhotos}
            </button>
          </div>
        )}

        {tab === 'pricing' && (
          <div className="zw-listing-edit__stack zw-listing-edit__grid">
            <label className="field">
              {le.fieldPrice}
              <input
                className="input"
                type="number"
                min={0}
                value={draft.price_per_night}
                onChange={(e) => patch({ price_per_night: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              {le.fieldCleaning}
              <input
                className="input"
                type="number"
                min={0}
                value={draft.cleaning_fee}
                onChange={(e) => patch({ cleaning_fee: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              {le.fieldMaxGuests}
              <input
                className="input"
                type="number"
                min={1}
                value={draft.max_guests}
                onChange={(e) => patch({ max_guests: Number(e.target.value) })}
              />
            </label>
            <p className="muted zw-listing-edit__note">{le.priceSnapshotNote}</p>
          </div>
        )}

        {tab === 'times' && (
          <div className="zw-listing-edit__stack zw-listing-edit__grid">
            <label className="field">
              {le.fieldCheckIn}
              <input
                className="input"
                type="time"
                value={draft.check_in_time}
                onChange={(e) => patch({ check_in_time: e.target.value.slice(0, 5) })}
              />
            </label>
            <label className="field">
              {le.fieldCheckOut}
              <input
                className="input"
                type="time"
                value={draft.check_out_time}
                onChange={(e) => patch({ check_out_time: e.target.value.slice(0, 5) })}
              />
            </label>
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              {le.fieldAccess}
              <textarea
                className="input"
                rows={4}
                value={draft.access_instructions}
                onChange={(e) => patch({ access_instructions: e.target.value })}
                placeholder={le.accessPlaceholder}
              />
            </label>
          </div>
        )}

        {tab === 'amenities' && (
          <div className="zw-listing-edit__stack">
            <div className="host-wizard-amenities">
              {POPULAR_AMENITY_KEYS.map((key) => {
                const selected = draft.amenities.includes(key);
                return (
                  <label
                    key={key}
                    className={`host-wizard-amenity${selected ? ' is-selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleAmenity(key)}
                    />
                    <AmenityIcon name={key} />
                    <span>{amenityLabel(key)}</span>
                  </label>
                );
              })}
            </div>
            {groups.map((group) => (
              <section key={group.titleKey}>
                <h3 className="zw-listing-edit__group">
                  {(m.detail.amenityCategories as Record<string, string> | undefined)?.[
                    group.titleKey
                  ] ?? group.titleKey}
                </h3>
                <div className="host-wizard-amenities">
                  {group.keys.map((key) => {
                    const selected = draft.amenities.includes(key);
                    return (
                      <label
                        key={key}
                        className={`host-wizard-amenity${selected ? ' is-selected' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleAmenity(key)}
                        />
                        <AmenityIcon name={key} />
                        <span>{amenityLabel(key)}</span>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="zw-listing-edit__footer">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>
          {le.cancel}
        </button>
        <button type="button" className="btn btn-primary" disabled={busy || uploadBusy} onClick={() => void save()}>
          {busy ? le.saving : le.save}
        </button>
      </div>
    </DetailModal>
  );
}
