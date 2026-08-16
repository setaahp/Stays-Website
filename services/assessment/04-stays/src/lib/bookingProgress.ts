/**
 * Booking process / timeline view — driven by bookingEngine FSM timeline.
 */
import { BookingState, normalizeStateWithFlags, type BookingMode } from '../bookingEngine/states.js';
import { buildTimeline, type TimelineStep } from '../bookingEngine/timeline.js';

export type BookingProcessStep = {
  step: string;
  label: string;
  status: 'completed' | 'active' | 'locked' | 'failed';
};

function mapTimelineStatus(s: TimelineStep['status']): BookingProcessStep['status'] {
  if (s === 'done') return 'completed';
  if (s === 'current') return 'active';
  if (s === 'failed') return 'failed';
  return 'locked';
}

export function buildBookingProcessView(
  bookingId: number,
  status: string,
  mode: BookingMode = 'request_to_book',
  paidAt?: string | null,
): {
  booking_id: number;
  status: string;
  fsm_state: string;
  booking_mode: BookingMode;
  terminal?: string;
  steps: BookingProcessStep[];
  timeline: TimelineStep[];
} {
  const effective = normalizeStateWithFlags(status, {
    paidAt: paidAt ?? null,
  });

  const timeline = buildTimeline({ state: effective, mode });
  const steps = timeline.map((t) => ({
    step: t.key,
    label: t.label,
    status: mapTimelineStatus(t.status),
  }));

  const failed = timeline.find((t) => t.status === 'failed');
  const terminal =
    failed?.key ?? (effective === BookingState.Completed ? 'completed' : undefined);

  return {
    booking_id: bookingId,
    status: String(status).toLowerCase(),
    fsm_state: effective,
    booking_mode: mode,
    ...(terminal ? { terminal } : {}),
    steps,
    timeline,
  };
}
