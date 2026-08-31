import { useEffect, useState, type ImgHTMLAttributes, type Ref } from 'react';
import { IconImage } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { resolveMediaUrl } from '../lib/mediaUrl';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError'> & {
  src?: string | null;
  imgRef?: Ref<HTMLImageElement>;
  onUnavailable?: () => void;
};

/** Listing photo with a neutral fallback when the URL 404s or is empty. */
export function ListingPhoto({
  src,
  alt = '',
  className,
  imgRef,
  onLoad,
  onUnavailable,
  ...rest
}: Props) {
  const { m } = useI18n();
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveMediaUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={['zw-photo-missing', className].filter(Boolean).join(' ')}
        role="img"
        aria-label={m.detail.photoUnavailable}
      >
        <IconImage size={28} />
        <span>{m.detail.photoUnavailable}</span>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={resolvedSrc}
      alt={alt}
      className={className}
      onLoad={onLoad}
      onError={() => {
        setFailed(true);
        onUnavailable?.();
      }}
      {...rest}
    />
  );
}
