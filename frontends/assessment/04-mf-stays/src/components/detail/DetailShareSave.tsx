import { useState } from 'react';
import { IconHeart } from '../../design-system/icons';
import { useI18n } from '../../i18n/LocaleContext';
import { useToast } from '../Toast';
import { DetailModal } from './DetailModal';

type Props = {
  listingId: number;
  title: string;
  wishlisted: boolean;
  onToggleWishlist: (id: number, wishlisted: boolean) => void;
};

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M12 3v12M12 3 8 7M12 3l4 4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" strokeLinecap="round" />
    </svg>
  );
}

export function DetailShareSave({ listingId, title, wishlisted, onToggleWishlist }: Props) {
  const { m } = useI18n();
  const { showToast } = useToast();
  const [shareOpen, setShareOpen] = useState(false);
  const url = typeof window !== 'undefined' ? window.location.href : '';

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        /* fall through to modal */
      }
    }
    setShareOpen(true);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showToast(m.detail.shareCopied, 'success');
      setShareOpen(false);
    } catch {
      showToast(m.detail.shareFailed, 'error');
    }
  };

  return (
    <>
      <div className="zw-detail__actions">
        <button type="button" className="zw-detail__action-btn" onClick={() => void share()} aria-label={m.detail.share}>
          <ShareIcon />
          <span>{m.detail.share}</span>
        </button>
        <button
          type="button"
          className={`zw-detail__action-btn${wishlisted ? ' is-active' : ''}`}
          onClick={() => onToggleWishlist(listingId, wishlisted)}
          aria-label={wishlisted ? m.detail.savedWishlist : m.detail.saveWishlist}
          aria-pressed={wishlisted}
        >
          <IconHeart size={18} filled={wishlisted} />
          <span>{wishlisted ? m.detail.savedWishlist : m.detail.saveWishlist}</span>
        </button>
      </div>

      <DetailModal open={shareOpen} title={m.detail.share} onClose={() => setShareOpen(false)}>
        <p className="muted zw-detail-share__hint">{title}</p>
        <div className="zw-detail-share__row">
          <input className="zw-detail-share__input" readOnly value={url} aria-label={m.detail.copyLink} />
          <button type="button" className="btn btn-primary" onClick={() => void copyLink()}>
            {m.detail.copyLink}
          </button>
        </div>
      </DetailModal>
    </>
  );
}
