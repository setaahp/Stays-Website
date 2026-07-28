import { useI18n } from '../i18n/LocaleContext';

type Props = {
  onDismiss?: () => void;
};

export function BookingPendingNotice({ onDismiss }: Props) {
  const { m } = useI18n();
  return (
    <div className="booking-pending-notice" role="status">
      <p className="booking-pending-notice__title">{m.trips.pendingTitle}</p>
      <p className="muted booking-pending-notice__body">{m.trips.pendingBody}</p>
      {onDismiss && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDismiss}>
          {m.trips.gotIt}
        </button>
      )}
    </div>
  );
}
