import { en } from '../i18n/en';

type Props = {
  onDismiss?: () => void;
};

export function BookingPendingNotice({ onDismiss }: Props) {
  return (
    <div className="booking-pending-notice" role="status">
      <p className="booking-pending-notice__title">{en.trips.pendingTitle}</p>
      <p className="muted booking-pending-notice__body">{en.trips.pendingBody}</p>
      {onDismiss && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDismiss}>
          {en.trips.gotIt}
        </button>
      )}
    </div>
  );
}
