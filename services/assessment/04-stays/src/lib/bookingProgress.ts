import { isAwaitingHostApproval } from './bookingHelpers.js';

export type BookingProcessStep = {
  step: string;
  label: string;
  status: 'completed' | 'active' | 'locked';
};

const HOME_STEPS: Array<{ step: string; label: string }> = [
  { step: 'submitted', label: 'Request submitted' },
  { step: 'host_approval', label: 'Waiting for Host Approval' },
  { step: 'confirmed', label: 'Confirmed by host' },
  { step: 'payment', label: 'Payment' },
  { step: 'in_stay', label: 'In stay' },
  { step: 'completed', label: 'Trip completed' },
];

function stepStatus(
  stepKey: string,
  activeKey: string,
  completedBefore: string[],
  terminal?: 'rejected' | 'cancelled',
): 'completed' | 'active' | 'locked' {
  if (terminal === 'rejected' && stepKey === 'host_approval') return 'active';
  if (terminal === 'cancelled' && stepKey === 'host_approval') return 'completed';
  if (completedBefore.includes(stepKey)) return 'completed';
  if (stepKey === activeKey) return 'active';
  return 'locked';
}

export function buildBookingProcessView(
  bookingId: number,
  status: string,
  hostResponseStatus?: string | null,
): {
  booking_id: number;
  status: string;
  host_response_status: string;
  terminal?: 'rejected' | 'cancelled';
  steps: BookingProcessStep[];
} {
  const s = status.toLowerCase();
  const hostResp = (hostResponseStatus ?? 'pending').toLowerCase();

  let activeKey = 'submitted';
  const completed: string[] = ['submitted'];
  let terminal: 'rejected' | 'cancelled' | undefined;

  if (isAwaitingHostApproval(s)) {
    activeKey = 'host_approval';
  } else if (s === 'rejected' || hostResp === 'rejected') {
    terminal = 'rejected';
    activeKey = 'host_approval';
    completed.push('host_approval');
  } else if (s === 'confirmed') {
    completed.push('host_approval');
    activeKey = 'payment';
  } else if (s === 'paid') {
    completed.push('host_approval', 'confirmed', 'payment');
    activeKey = 'in_stay';
  } else if (s === 'in_stay') {
    completed.push('host_approval', 'confirmed', 'payment');
    activeKey = 'in_stay';
  } else if (s === 'completed') {
    completed.push('host_approval', 'confirmed', 'payment', 'in_stay', 'completed');
    activeKey = 'completed';
  } else if (s === 'cancelled' || s === 'refunded') {
    terminal = 'cancelled';
    if (hostResp === 'accepted') completed.push('host_approval', 'confirmed');
    else completed.push('host_approval');
    activeKey = 'host_approval';
  }

  const steps = HOME_STEPS.map((def) => ({
    ...def,
    label:
      terminal === 'rejected' && def.step === 'host_approval'
        ? 'Declined by host'
        : def.label,
    status: stepStatus(def.step, activeKey, completed, terminal),
  }));

  return {
    booking_id: bookingId,
    status: s,
    host_response_status: hostResp,
    ...(terminal ? { terminal } : {}),
    steps,
  };
}
