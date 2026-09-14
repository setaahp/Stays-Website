import { localizeApiError } from '../lib/errorMessages';

export type StayQuote = {
  nights: number;
  subtotal: number;
  gross_subtotal: number;
  discount_amount: number;
  cleaning_fee: number;
  service_fee: number;
  occupancy_tax: number;
  total: number;
  nightly_avg: number;
  trailing_60_day_avg: number;
  show_price_promo: boolean;
  cancellation_policy: string;
  /** Set only while free/full window is still open (null if deadline already before today). */
  free_cancellation_before: string | null;
  /** Refund tier if cancelled right now — agrees with cancel/preview math. */
  cancel_tier_now?: 'full' | 'partial' | 'none';
  applied_discounts: Array<{ kind: string; pct: number }>;
};

export type ShabaReviewItem = {
  id: number;
  email: string;
  full_name: string | null;
  is_host?: boolean;
  shaba_number: string | null;
  shaba_owner_name: string | null;
  shaba_verification_status: 'pending' | 'verified' | 'rejected' | 'not_submitted';
  shaba_verified_at?: string | null;
  updated_at?: string | null;
};

export type User = {
  id: number;
  email: string;
  username?: string | null;
  full_name: string;
  is_host: boolean;
  /** Server DB flag only — never inferred from email on the client. */
  is_admin?: boolean;
  avatar_url?: string | null;
  email_verified?: boolean;
  email_verified_at?: string | null;
  phone_verified?: boolean;
  identity_verified?: boolean;
  phone?: string | null;
  notification_prefs?: NotificationPrefs;
  preferred_first_name?: string | null;
  residential_address?: string | null;
  mailing_address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  show_read_receipts?: boolean;
  deactivated_at?: string | null;
  profile_prompts?: Record<string, string> | null;
  profile_intro?: string | null;
  travel_stamps?: TravelStamps | null;
  shaba_number?: string | null;
  shaba_owner_name?: string | null;
  shaba_verified_at?: string | null;
  shaba_verification_status?: 'not_submitted' | 'pending' | 'verified' | 'rejected';
};

export type TravelStampPlace = {
  name: string;
  country?: string;
  flag?: string;
};

export type TravelStamps = {
  show_public: boolean;
  places: Array<TravelStampPlace | null>;
};

export type NotificationPrefs = {
  email: boolean;
  sms: boolean;
  in_app: boolean;
};

export type DestinationSuggestion = {
  city: string;
  country: string;
  listing_count: number;
  booking_count: number;
  label: string;
};

export type WishlistCollection = {
  id: number;
  name: string;
  item_count: number;
  preview_photo?: string | null;
  preview_photos?: string[];
  share_token?: string | null;
  is_shared?: boolean;
  created_at: string;
};

export type Listing = {
  id: number;
  host_id: number;
  host_name?: string;
  title: string;
  description: string;
  property_type: string;
  room_type: string;
  city: string;
  country: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  offering_type?: string;
  offering_profile?: {
    category?: string;
    activity_preset?: string;
    activity_custom?: string;
    extra_notes?: string;
    what_youll_do?: Array<{
      title: string;
      description: string;
      photo_url?: string | null;
    }>;
  };
  pricing_model?: string;
  service_area?: Record<string, unknown>;
  service_types?: Array<{ id: string; label: string; price: number }>;
  duration_minutes?: number | null;
  price_per_night: number;
  cleaning_fee: number;
  weekend_price?: number | null;
  smart_pricing?: boolean;
  smart_pricing_min?: number | null;
  smart_pricing_max?: number | null;
  max_guests: number;
  bedrooms: number;
  beds: number;
  baths: number;
  amenities: string[];
  photos: string[];
  avg_rating?: number | null;
  review_count?: number;
  is_wishlisted?: boolean;
  listing_status?: string;
  instant_book?: boolean;
  /** When true with instant_book, only nights in instant_book_dates are instant. */
  instant_book_selective?: boolean;
  instant_book_dates?: string[];
  cancellation_policy?: string;
  blocked_dates?: string[];
  ical_blocked_dates?: string[];
  price_overrides?: Record<string, number>;
  available_from?: string | null;
  is_active?: boolean;
  /** Null = inherit platform booking_rules */
  minimum_stay?: number | null;
  maximum_stay?: number | null;
  advance_notice_days?: number | null;
  allow_same_day_booking?: boolean | null;
  preparation_time_days?: number | null;
  booking_window_days?: number | null;
  ical_import_url?: string | null;
  ical_export_token?: string | null;
  ical_last_synced_at?: string | null;
  pricing_discounts?: {
    weekly_pct?: number;
    monthly_pct?: number;
    early_bird_days?: number;
    early_bird_pct?: number;
    last_minute_days?: number;
    last_minute_pct?: number;
    group_3_pct?: number;
    group_5_pct?: number;
    limited_time_days?: number;
    limited_time_pct?: number;
  } | null;
  require_verified_guest?: boolean;
  /** False unless host shaba_verification_status = verified. */
  host_payouts_ready?: boolean;
  host_shaba_verification_status?: 'not_submitted' | 'pending' | 'verified' | 'rejected';
  check_in_time?: string | null;
  check_out_time?: string | null;
  access_instructions?: string | null;
  host_profile?: HostProfile | null;
};

export type WorkflowSession = {
  workflow_id: string;
  user_id: number;
  type: 'home' | 'experience' | 'service';
  current_step: string;
  status: 'Draft' | 'Completed';
  data: Record<string, unknown>;
  listing_id: number | null;
  created_at?: string;
  updated_at?: string;
};

export type WorkflowNextResult = {
  ok: boolean;
  workflow_id: string;
  type: 'home' | 'experience' | 'service';
  status: 'Draft' | 'Completed';
  completed_step: string;
  next_step: string | null;
  current_step: string;
  message: string;
  listing_id: number | null;
  steps: string[];
  data?: Record<string, unknown>;
  switched_workflow?: boolean;
  archived_workflow_id?: string;
};

export type WorkflowProgressStep = {
  step: string;
  label: string;
  status: 'completed' | 'active' | 'locked';
};

export type WorkflowProgress = {
  workflow_id: string;
  type: 'home' | 'experience' | 'service';
  current_step: string;
  status: 'Draft' | 'Completed';
  listing_id: number | null;
  requested_step: string | null;
  allowed_step: string;
  step_access_denied: boolean;
  completed_steps: string[];
  steps: WorkflowProgressStep[];
  created_at?: string;
  updated_at?: string;
};

export type WorkflowInstanceSummary = {
  workflow_id: string;
  type: 'home' | 'experience' | 'service';
  current_step: string;
  status: 'Draft' | 'Completed';
  listing_id: number | null;
  created_at: string;
  updated_at: string;
};

export type ListingSession = {
  id: number;
  listing_id: number;
  starts_at: string;
  ends_at: string;
  label?: string;
  capacity: number;
  spots_booked: number;
  spots_left: number;
  is_full: boolean;
  price_per_person?: number;
};

export type HostSession = ListingSession & {
  listing_title: string;
  status: string;
};

export type ListingReviewCategories = {
  cleanliness: number;
  accuracy: number;
  communication: number;
  location: number;
  check_in: number;
  value: number;
};

export type GuestReviewCategories = {
  cleanliness: number;
  communication: number;
  respect_house_rules: number;
};

export type SatisfactionScores = ListingReviewCategories;

export type HostProfile = {
  id: number;
  full_name: string;
  avatar_url?: string | null;
  member_since_year: number;
  review_count: number;
  avg_rating: number;
  listing_count: number;
  bio: string;
  satisfaction_scores?: SatisfactionScores;
  category_averages?: Partial<ListingReviewCategories> | null;
  email_verified?: boolean;
  phone_verified?: boolean;
  identity_verified?: boolean;
  response_rate?: number;
  avg_response_hours?: number;
};

export type MessageBookingContext = {
  id: number;
  listing_id: number;
  guest_id: number;
  check_in: string;
  check_out: string;
  guests: number;
  status: string;
  total_price: number;
  listing_title: string;
  listing_photo: string | null;
};

export type PriceHistogramBucket = {
  bucket: number;
  min: number;
  max: number;
  count: number;
};

export type SearchMeta = {
  count: number;
  min_price: number;
  max_price: number;
  histogram: PriceHistogramBucket[];
};

export type SharedWishlist = {
  name: string;
  share_token: string;
  listings: Listing[];
};

export type CohostInvite = {
  id: number;
  email: string;
  role: string;
  status: string;
  created_at: string;
};

export type GiftCard = {
  id: number;
  code: string;
  amount: number;
  demo: boolean;
  created_at: string;
};

export type ReferInfo = {
  code: string;
  success_count: number;
  path: string;
};

export type Booking = {
  id: number;
  listing_id: number;
  guest_id: number;
  /** Listing owner — used to decide host vs guest chrome (never trust route alone). */
  host_id?: number;
  check_in: string;
  check_out: string;
  guests: number;
  nights: number;
  total_price: number;
  status: string;
  host_response_status?: 'pending' | 'accepted' | 'rejected';
  refund_amount?: number;
  message_to_host?: string;
  listing_title?: string;
  city?: string;
  photos?: string[];
  host_name?: string;
  guest_name?: string;
  guest_email?: string;
  guest_avatar_url?: string | null;
  approval_deadline?: string | null;
  decline_reason?: string | null;
  decline_note?: string | null;
  cancellation_policy?: string;
  offering_type?: string;
  booking_kind?: string;
  session_id?: number | null;
  session_starts_at?: string | null;
  session_label?: string | null;
  service_address?: string | null;
  service_type?: string | null;
  qr_token?: string | null;
  amends_booking_id?: number | null;
  change_kind?: 'change_dates' | 'extend' | 'shorten' | string | null;
  paid_at?: string | null;
  /** False unless host shaba_verification_status = verified. */
  host_payouts_ready?: boolean;
  host_shaba_verification_status?: 'not_submitted' | 'pending' | 'verified' | 'rejected';
  /** Listing clock times (HH:MM) and guest access instructions. */
  check_in_time?: string | null;
  check_out_time?: string | null;
  access_instructions?: string | null;
  /** ISO instants for listing check-in / check-out (Asia/Tehran wall clock). */
  check_in_at?: string | null;
  check_out_at?: string | null;
};

export type HostPayout = {
  id: number;
  host_id: number;
  amount: number;
  stripe_transfer_id?: string | null;
  status: string;
  scheduled_for: string | null;
  paid_at: string | null;
  created_at: string;
  booking_id?: number | null;
  method?: string | null;
  shaba_number_snapshot?: string | null;
  bank_tracking_code?: string | null;
};

export type HostPayoutProfile = {
  shaba_number: string | null;
  shaba_owner_name: string | null;
  shaba_verification_status: 'not_submitted' | 'pending' | 'verified' | 'rejected';
  settlement_mode: 'manual_weekly';
};

export type Preapproval = {
  id: number;
  listing_id: number;
  host_id: number;
  guest_id: number;
  check_in: string;
  check_out: string;
  guests: number;
  offer_price: number;
  message: string;
  status: string;
  expires_at: string;
  listing_title?: string;
};

export type AnalyticsPeriod = '7d' | '30d' | 'ytd' | 'custom';

export type HostAnalytics = {
  period: { from: string; to: string; preset: AnalyticsPeriod };
  stats: {
    gross_earnings: number;
    net_earnings: number;
    fees: number;
    occupancy_rate: number;
    avg_nightly_rate: number;
    response_rate: number;
    booking_count: number;
  };
  earnings_series: Array<{ date: string; label: string; gross: number; net: number }>;
  booking_sources: Array<{ source: string; count: number; revenue: number }>;
  funnel: {
    views: number;
    wishlist_adds: number;
    booking_requests: number;
    confirmed: number;
    dropoff: {
      views_to_wishlist: number | null;
      wishlist_to_request: number | null;
      request_to_confirmed: number | null;
    };
  };
  listings: Array<{
    id: number;
    title: string;
    views: number;
    bookings: number;
    revenue: number;
    rating: number;
    review_count: number;
  }>;
};

export type TripChangePreview = {
  change_kind: 'change_dates' | 'extend' | 'shorten';
  check_in: string;
  check_out: string;
  nights: number;
  previous_total: number;
  new_total: number;
  price_delta: number;
  nightly_price: number;
  cleaning_fee: number;
  service_fee: number;
};

export type BookingProcess = {
  booking_id: number;
  status: string;
  host_response_status: string;
  terminal?: string;
  steps: Array<{
    step: string;
    label: string;
    status: 'completed' | 'active' | 'locked' | 'failed';
  }>;
  fsm_state?: string;
  booking_mode?: string;
  timeline?: Array<{ key: string; label: string; status: string }>;
  approval_deadline?: string | null;
  payment_deadline?: string | null;
};

export type StaysNotification = {
  id: number;
  type: string;
  title: string;
  body: string;
  payload: Record<string, unknown>;
  read: boolean;
  created_at: string;
};

export type Review = {
  id: number;
  rating: number;
  rating_host?: number;
  categories?: Partial<ListingReviewCategories> | Record<string, number>;
  comment: string;
  host_reply?: string;
  private_feedback?: string;
  moderation_status?: string;
  revealed_at?: string | null;
  pending_reveal?: boolean;
  reviewer_name?: string;
  reviewer_avatar_url?: string | null;
  reviewer_location?: string | null;
  reviewer_member_since_year?: number | null;
  stay_nights?: number | null;
  stay_guests?: number | null;
  listing_title?: string;
  listing_id?: number;
  booking_id?: number;
  created_at: string;
  updated_at?: string;
  editable_until?: string;
};

export type GuestReview = {
  id: number;
  booking_id: number;
  listing_id: number;
  rating: number;
  categories?: Partial<GuestReviewCategories> | Record<string, number>;
  comment: string;
  moderation_status?: string;
  revealed_at?: string | null;
  listing_title?: string;
  host_name?: string;
  created_at: string;
  updated_at?: string;
  editable_until?: string;
};

export type ReviewEligibility = {
  eligible: boolean;
  host_eligible: boolean;
  already_reviewed: boolean;
  host_already_reviewed: boolean;
  review_id: number | null;
  guest_review_id: number | null;
  editable: boolean;
  host_editable: boolean;
  edit_window_hours: number;
  editable_until: string | null;
  host_editable_until: string | null;
  checkout_passed?: boolean;
  revealed?: boolean;
  pending_reveal?: boolean;
};

export type Message = {
  id: number;
  body: string;
  sender_name?: string;
  sender_id: number;
  recipient_id?: number;
  created_at: string;
  message_kind?: 'user' | 'system' | string;
  system_code?: string | null;
  attachment_url?: string | null;
  read_at?: string | null;
};

export type MessageThread = {
  listing_id: number;
  listing_title: string;
  listing_photo: string | null;
  other_user_id: number;
  other_user_name: string;
  other_user_avatar?: string | null;
  last_body: string;
  last_message_kind?: string;
  last_system_code?: string | null;
  last_at: string;
  last_sender_id: number;
  unread_count?: number;
  /** True when there is no active booking between the pair for this listing */
  is_inquiry?: boolean;
};

export type CancelPreview = {
  refund_amount: number;
  refund_percent?: number;
  total_price?: number;
  policy: string;
  check_in?: string | null;
  /** check_in − policy lead days (flexible=1, moderate=5, strict=7) */
  cancellation_deadline?: string | null;
  /** Last day for free/full refund; null for strict or when that window is already past */
  free_cancellation_before?: string | null;
  cancel_tier_now?: 'full' | 'partial' | 'none';
  needs_counterparty_ack: boolean;
  was_pending?: boolean;
};

const ACCESS_TOKEN_KEY_LEGACY = 'stays_auth_token';
const REFRESH_TOKEN_KEY_LEGACY = 'stays_refresh_token';

/**
 * Access JWT — memory only (cleared on tab close).
 * Refresh JWT — httpOnly cookie (Set-Cookie from login/register/refresh).
 */
let accessTokenMemory: string | null = null;

function scrubLegacyTokenStorage() {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY_LEGACY);
    localStorage.removeItem(REFRESH_TOKEN_KEY_LEGACY);
  } catch {
    /* ignore */
  }
}

scrubLegacyTokenStorage();

export function getToken(): string | null {
  return accessTokenMemory;
}

/** @deprecated Refresh token is httpOnly cookie-only. */
export function getRefreshToken(): null {
  return null;
}

export function setToken(token: string | null) {
  accessTokenMemory = token;
  scrubLegacyTokenStorage();
}

/** @deprecated Refresh token is httpOnly cookie-only. */
export function setRefreshToken(_token: string | null) {
  scrubLegacyTokenStorage();
}

export function setAuthTokens(access: string | null, _refresh?: string | null) {
  setToken(access);
  scrubLegacyTokenStorage();
}

export function clearAuthTokens() {
  setToken(null);
  scrubLegacyTokenStorage();
}

/** True when an in-memory access token exists. */
export function hasAuthSession(): boolean {
  return Boolean(getToken());
}

let refreshInFlight: Promise<boolean> | null = null;

async function tryRefreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch('/api/v1/stays/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        access_token?: string;
      };
      if (!res.ok || !json.ok) {
        clearAuthTokens();
        return false;
      }
      const access = json.access_token ?? json.token ?? null;
      setAuthTokens(access);
      return Boolean(access);
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

async function api<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { credentials: 'include', ...init, headers });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && !retried && !path.includes('/auth/login') && !path.includes('/auth/refresh') && !path.includes('/auth/register') && !path.includes('/auth/email-otp/')) {
    const ok = await tryRefreshAccessToken();
    if (ok) return api<T>(path, init, true);
  }
  if (!res.ok) {
    const rawMessage = json.error || res.statusText || 'Request failed';
    const apiCode = typeof json.code === 'string' ? json.code : undefined;
    const err = new Error(localizeApiError(rawMessage, apiCode)) as Error & {
      expected_step?: string;
      code?: string;
      status?: number;
      retry_after_sec?: number;
    };
    if (typeof json.expected_step === 'string') err.expected_step = json.expected_step;
    if (typeof json.code === 'string') err.code = json.code;
    if (typeof json.retry_after_sec === 'number') err.retry_after_sec = json.retry_after_sec;
    err.status = res.status;
    throw err;
  }
  return json as T;
}

export const staysApi = {
  register: (body: {
    email: string;
    password: string;
    full_name: string;
    username: string;
    is_host?: boolean;
  }) =>
    api<{
      ok: boolean;
      token: string;
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user: User;
    }>('/api/v1/stays/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { login: string; password: string }) =>
    api<{
      ok: boolean;
      token: string;
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user: User;
    }>('/api/v1/stays/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  sendEmailLoginOtp: (body: { email: string }) =>
    api<{ ok: boolean; message: string }>('/api/v1/stays/auth/email-otp/send', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  verifyEmailLoginOtp: (body: { email: string; code: string }) =>
    api<{
      ok: boolean;
      token: string;
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user: User;
    }>('/api/v1/stays/auth/email-otp/verify', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  geoSearch: (address: string) =>
    api<{
      ok: boolean;
      latitude: number;
      longitude: number;
      address: string;
    }>(`/api/v1/stays/geo/search?${new URLSearchParams({ address })}`),
  geoReverse: (lat: number, lng: number) =>
    api<{
      ok: boolean;
      latitude: number;
      longitude: number;
      formatted_address: string;
      city: string | null;
      state: string | null;
      neighbourhood: string | null;
      route_name: string | null;
      place: string | null;
    }>(`/api/v1/stays/geo/reverse?${new URLSearchParams({ lat: String(lat), lng: String(lng) })}`),
  logout: () =>
    api<{ ok: boolean }>('/api/v1/stays/auth/logout', {
      method: 'POST',
      body: '{}',
    }),
  refreshSession: () =>
    api<{
      ok: boolean;
      token: string;
      access_token?: string;
      expires_in?: number;
    }>('/api/v1/stays/auth/refresh', {
      method: 'POST',
      body: '{}',
    }),
  me: () => api<{ ok: boolean; user: User }>('/api/v1/stays/auth/me'),
  updateProfile: (body: {
    full_name?: string;
    phone?: string;
    notification_prefs?: Partial<NotificationPrefs>;
    preferred_first_name?: string | null;
    residential_address?: string | null;
    mailing_address?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
    show_read_receipts?: boolean;
    avatar_url?: string | null;
    profile_prompts?: Record<string, string | null | undefined>;
    profile_intro?: string | null;
    travel_stamps?: TravelStamps;
  }) =>
    api<{ ok: boolean; user: User }>('/api/v1/stays/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),
  updatePayoutProfile: (body: { shaba_number: string; shaba_owner_name: string }) =>
    api<{ ok: boolean; user: User }>('/api/v1/stays/auth/profile/payout', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  changePassword: (body: { current_password: string; new_password: string; confirm_password: string }) =>
    api<{ ok: boolean }>('/api/v1/stays/auth/password', { method: 'PUT', body: JSON.stringify(body) }),
  deactivateAccount: (body: { confirmation: string }) =>
    api<{ ok: boolean }>('/api/v1/stays/auth/deactivate', { method: 'POST', body: JSON.stringify(body) }),
  verifyIdentityDemo: () =>
    api<{ ok: boolean; user?: User }>('/api/v1/stays/dev/verify-identity', {
      method: 'POST',
      body: '{}',
    }),
  verifyEmail: (token: string) =>
    api<{ ok: boolean; message?: string }>(
      `/api/v1/stays/auth/verify-email?token=${encodeURIComponent(token)}`,
    ),
  resendVerificationEmail: () =>
    api<{ ok: boolean; message?: string }>('/api/v1/stays/auth/resend-verification-email', {
      method: 'POST',
      body: '{}',
    }),
  sendPhoneOtp: (body: { phone: string }) =>
    api<{ ok: boolean; message?: string }>('/api/v1/stays/auth/otp/send', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  verifyPhoneOtp: (body: { phone: string; code: string }) =>
    api<{ ok: boolean; message?: string; user?: User }>('/api/v1/stays/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  enableHost: () =>
    // Deprecated no-op: is_host is set on listing publish only.
    api<{ ok: boolean; user: User; deprecated?: boolean }>('/api/v1/stays/auth/enable-host', {
      method: 'POST',
      body: '{}',
    }),
  myActivity: () =>
    api<{
      ok: boolean;
      data: {
        recent_trips: Array<{ id: number; status: string; check_in: string }>;
        recent_host_reservations: Array<{ id: number; status: string; title?: string }>;
      };
    }>('/api/v1/stays/auth/me/activity'),
  searchListings: (params: Record<string, string>) => {
    const q = new URLSearchParams(params).toString();
    return api<{ ok: boolean; data: Listing[]; total?: number; limit?: number; offset?: number }>(
      `/api/v1/stays/listings?${q}`,
    );
  },
  searchMeta: (params: Record<string, string>) => {
    const q = new URLSearchParams(params).toString();
    return api<{ ok: boolean; data: SearchMeta }>(`/api/v1/stays/listings/search-meta?${q}`);
  },
  priceHistogram: (params: Record<string, string>) => {
    const q = new URLSearchParams(params).toString();
    return api<{ ok: boolean; data: SearchMeta }>(`/api/v1/stays/listings/price-histogram?${q}`);
  },
  destinations: (q?: string) => {
    const params = q ? `?q=${encodeURIComponent(q)}` : '';
    return api<{
      ok: boolean;
      data: { popular: DestinationSuggestion[]; browse: DestinationSuggestion[] };
    }>(`/api/v1/stays/listings/destinations/suggest${params}`);
  },
  getListing: (id: number, opts?: { from?: string }) => {
    const q = opts?.from ? `?from=${encodeURIComponent(opts.from)}` : '';
    return api<{ ok: boolean; data: Listing; reviews: Review[] }>(
      `/api/v1/stays/listings/${id}${q}`,
    );
  },
  quoteStay: (id: number, params: { check_in: string; check_out: string; guests: number }) => {
    const q = new URLSearchParams({
      check_in: params.check_in,
      check_out: params.check_out,
      guests: String(params.guests),
    });
    return api<{ ok: boolean; data: StayQuote }>(`/api/v1/stays/listings/${id}/quote?${q}`);
  },
  getAvailability: (id: number, from: string, to: string) =>
    api<{
      ok: boolean;
      data: {
        from: string;
        to: string;
        available_from: string | null;
        blocked: string[];
        bookings?: Array<{ check_in: string; check_out: string; status: string }>;
        holds?: Array<{ check_in: string; check_out: string }>;
        reserved_ranges?: Array<{ check_in: string; check_out: string }>;
        booked_dates: Array<{ date: string; status: 'pending' | 'confirmed' | 'reserved' }>;
        all_confirmed_bookings: Array<{ check_in: string; check_out: string }>;
        my_pending_requests: Array<{ check_in: string; check_out: string; status?: string }>;
        host_pending_requests?: Array<{ check_in: string; check_out: string }>;
        days: Record<string, 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved'>;
        settings?: {
          lock_pending_bookings?: boolean;
          minimum_stay?: number;
          maximum_stay?: number | null;
          advance_notice_days?: number;
          allow_same_day_booking?: boolean;
          booking_window_days?: number | null;
        };
      };
    }>(`/api/v1/stays/listings/${id}/availability?from=${from}&to=${to}`),
  createSoftLock: (body: { listing_id: number; check_in: string; check_out: string }) =>
    api<{
      ok: boolean;
      data: { id: number; expires_at: string; minutes: number };
    }>('/api/v1/stays/bookings/soft-lock', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  releaseSoftLock: (id: number) =>
    api<{ ok: boolean }>(`/api/v1/stays/bookings/soft-lock/${id}`, { method: 'DELETE' }),
  getListingSessions: (id: number, from?: string, to?: string) => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const q = params.toString();
    return api<{ ok: boolean; data: ListingSession[] }>(
      `/api/v1/stays/listings/${id}/sessions${q ? `?${q}` : ''}`,
    );
  },
  hostSessions: (offeringType = 'experience') =>
    api<{ ok: boolean; data: HostSession[] }>(
      `/api/v1/stays/listings/mine/sessions?offering_type=${offeringType}`,
    ),
  createListingSession: (
    listingId: number,
    body: { starts_at: string; ends_at: string; capacity?: number; label?: string },
  ) =>
    api<{ ok: boolean; data: ListingSession }>(`/api/v1/stays/listings/${listingId}/sessions`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getHostProfile: (id: number) =>
    api<{
      ok: boolean;
      data: HostProfile & {
        member_since: string;
        profile_intro?: string | null;
        travel_stamps_public?: boolean;
        travel_places?: Array<{ name: string; country?: string; flag?: string }>;
        reviews?: Review[];
        listings: Listing[];
      };
    }>(`/api/v1/stays/hosts/${id}`),
  demoGuide: () =>
    api<{
      ok: boolean;
      data: {
        password: string;
        guest: { login: string; email: string };
        host: { login: string; email: string };
        demo_listing_id: number | null;
        demo_listing_title: string;
        demo_listing_city: string;
        steps: Array<{ role: string; action: string }>;
      };
    }>('/api/v1/stays/demo/guide'),
  myListings: () => api<{ ok: boolean; data: Listing[] }>('/api/v1/stays/listings/mine'),
  myDrafts: () => api<{ ok: boolean; data: Listing[] }>('/api/v1/stays/listings/mine/drafts'),
  saveListingDraft: (body: Partial<Listing> & {
    id?: number;
    blocked_dates?: string[];
    offering_type?: string;
    latitude?: number | null;
    longitude?: number | null;
    pricing_discounts?: Listing['pricing_discounts'];
  }) =>
    api<{ ok: boolean; data: Listing }>('/api/v1/stays/listings/draft', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  publishListing: (id: number) =>
    api<{ ok: boolean; data: Listing }>(`/api/v1/stays/listings/${id}/publish`, { method: 'POST', body: '{}' }),
  unpublishListing: (id: number) =>
    api<{ ok: boolean; data: Listing }>(`/api/v1/stays/listings/${id}/unpublish`, {
      method: 'POST',
      body: '{}',
    }),
  deleteListing: (id: number) =>
    api<{ ok: boolean }>(`/api/v1/stays/listings/${id}`, { method: 'DELETE' }),
  startWorkflow: (type?: 'home' | 'experience' | 'service') =>
    api<{ ok: boolean; data: WorkflowSession; message: string; current_step: string }>(
      '/api/v1/stays/workflows/start',
      { method: 'POST', body: JSON.stringify(type ? { type } : {}) },
    ),
  resumeWorkflow: (listingId: number) =>
    api<{ ok: boolean; data: WorkflowSession; current_step?: string }>(
      '/api/v1/stays/workflows/resume',
      { method: 'POST', body: JSON.stringify({ listing_id: listingId }) },
    ),
  getWorkflow: (workflowId: string) =>
    api<{ ok: boolean; data: WorkflowSession }>(`/api/v1/stays/workflows/${workflowId}`),
  getWorkflowProgress: (workflowId: string, step?: string) => {
    const q = step ? `?step=${encodeURIComponent(step)}` : '';
    return api<{ ok: boolean; data: WorkflowProgress }>(
      `/api/v1/stays/workflows/${workflowId}/progress${q}`,
    );
  },
  listMyWorkflows: () =>
    api<{ ok: boolean; data: WorkflowInstanceSummary[] }>('/api/v1/stays/workflows/mine'),
  updateWorkflowStep: (workflowId: string, body: { step: string; data: Record<string, unknown> }) =>
    api<WorkflowNextResult>(`/api/v1/stays/workflows/${workflowId}/step`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  workflowNext: (workflowId: string, body: { step: string; data: Record<string, unknown> }) =>
    api<WorkflowNextResult>(`/api/v1/stays/workflows/${workflowId}/next`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  workflowBack: (workflowId: string) =>
    api<{ ok: boolean; data: { workflow_id: string; current_step: string; type: string } }>(
      `/api/v1/stays/workflows/${workflowId}/back`,
      { method: 'POST', body: '{}' },
    ),
  workflowSync: (workflowId: string, body: { step: string; data: Record<string, unknown> }) =>
    api<{ ok: boolean; data: { workflow_id: string; listing_id: number | null; current_step: string } }>(
      `/api/v1/stays/workflows/${workflowId}/sync`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  workflowComplete: (workflowId: string) =>
    api<{ ok: boolean; data: { workflow_id: string; listing_id: number; status: string }; message: string }>(
      `/api/v1/stays/workflows/${workflowId}/complete`,
      { method: 'POST', body: '{}' },
    ),
  createListing: (body: Partial<Listing>) =>
    api<{ ok: boolean; data: Listing }>('/api/v1/stays/listings', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  book: (body: {
    listing_id: number;
    check_in?: string;
    check_out?: string;
    guests?: number;
    message_to_host?: string;
    session_id?: number;
    service_address?: string;
    service_type?: string;
    booking_kind?: 'stay' | 'experience' | 'service';
    booking_source?: string;
  }) =>
    api<{ ok: boolean; data: Booking }>('/api/v1/stays/bookings', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  checkoutStay: (body: {
    listing_id: number;
    check_in: string;
    check_out: string;
    guests: number;
    message_to_host?: string;
    expected_total?: number;
    booking_source?: string;
  }) =>
    api<{
      ok: boolean;
      data: Booking & { payment_authorization?: string | null; checkout_instant?: boolean };
      meta?: {
        price_changed?: boolean;
        payment_authorization?: string | null;
        instant_book?: boolean;
      };
    }>('/api/v1/stays/bookings/checkout', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  hostAnalytics: (opts?: { period?: AnalyticsPeriod; from?: string; to?: string }) => {
    const q = new URLSearchParams();
    if (opts?.period) q.set('period', opts.period);
    if (opts?.from) q.set('from', opts.from);
    if (opts?.to) q.set('to', opts.to);
    const qs = q.toString();
    return api<{ ok: boolean; data: HostAnalytics }>(
      `/api/v1/stays/analytics/host${qs ? `?${qs}` : ''}`,
    );
  },
  downloadHostTransactionsCsv: async (opts?: {
    period?: AnalyticsPeriod;
    from?: string;
    to?: string;
  }) => {
    const q = new URLSearchParams();
    if (opts?.period) q.set('period', opts.period);
    if (opts?.from) q.set('from', opts.from);
    if (opts?.to) q.set('to', opts.to);
    const qs = q.toString();
    const token = getToken();
    const res = await fetch(`/api/v1/stays/analytics/host/transactions.csv${qs ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error((json as { error?: string }).error || res.statusText || 'Export failed');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ||
      'sabat-transactions.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  myTrips: () => api<{ ok: boolean; data: Booking[] }>('/api/v1/stays/bookings/mine?as=guest'),
  hostReservations: () =>
    api<{ ok: boolean; data: Booking[] }>('/api/v1/stays/bookings/mine?as=host'),
  hostPayouts: () =>
    api<{
      ok: boolean;
      data: {
        payouts: HostPayout[];
        payout_profile: HostPayoutProfile;
        summary: {
          this_month_net: number;
          this_month_count: number;
          paid_total: number;
          pending_total: number;
          unsettled_total: number;
          payout_count: number;
        };
        chart: Array<{ month: string; amount: number }>;
      };
    }>('/api/v1/stays/host/payouts'),
  hostStripeOnboard: () =>
    api<{
      ok: boolean;
      data: {
        url: string;
        stripe_account_id: string;
        stripe_onboarding_status: string;
        expires_at?: number;
      };
    }>('/api/v1/stays/host/stripe/onboard', { method: 'POST', body: '{}' }),
  getBooking: (id: number) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}`),
  approveBooking: (id: number) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/approve`, { method: 'POST', body: '{}' }),
  rejectBooking: (id: number, opts?: { reason?: string; note?: string }) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason: opts?.reason, note: opts?.note }),
    }),
  respondToBooking: (
    id: number,
    decision: 'accept' | 'reject',
    opts?: { reason?: string; note?: string },
  ) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        reason: opts?.reason,
        note: opts?.note,
      }),
    }),
  createPreapproval: (body: {
    listing_id: number;
    guest_id: number;
    check_in: string;
    check_out: string;
    guests?: number;
    offer_price: number;
    message?: string;
  }) =>
    api<{ ok: boolean; data: Preapproval }>(`/api/v1/stays/preapprovals`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  threadPreapproval: (listingId: number, guestId: number) =>
    api<{ ok: boolean; data: Preapproval | null }>(
      `/api/v1/stays/preapprovals/thread?listing_id=${listingId}&guest_id=${guestId}`,
    ),
  previewTripChange: (id: number, body: { check_in: string; check_out: string }) =>
    api<{ ok: boolean; data: TripChangePreview }>(`/api/v1/stays/bookings/${id}/change-preview`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  requestTripChange: (
    id: number,
    body: { check_in: string; check_out: string; message?: string },
  ) =>
    api<{ ok: boolean; data: Booking; preview: TripChangePreview }>(
      `/api/v1/stays/bookings/${id}/change-request`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  bookingProcess: (id: number) =>
    api<{ ok: boolean; data: BookingProcess }>(`/api/v1/stays/bookings/${id}/process`),
  myNotifications: (opts?: { unread?: boolean; type?: string }) => {
    const q = new URLSearchParams();
    if (opts?.unread) q.set('unread', '1');
    if (opts?.type) q.set('type', opts.type);
    const qs = q.toString();
    return api<{ ok: boolean; data: StaysNotification[]; unread_count: number }>(
      `/api/v1/stays/notifications/mine${qs ? `?${qs}` : ''}`,
    );
  },
  markNotificationRead: (id: number) =>
    api<{ ok: boolean }>(`/api/v1/stays/notifications/${id}/read`, { method: 'POST', body: '{}' }),
  markNotificationsReadByType: (type: string, opts?: { listingId?: number }) =>
    api<{ ok: boolean; marked: number }>('/api/v1/stays/notifications/mark-read', {
      method: 'POST',
      body: JSON.stringify({
        ...(type ? { type } : {}),
        ...(opts?.listingId != null ? { listing_id: opts.listingId } : {}),
      }),
    }),
  markAllNotificationsRead: () =>
    api<{ ok: boolean; marked: number }>('/api/v1/stays/notifications/mark-read', {
      method: 'POST',
      body: '{}',
    }),
  payBooking: (id: number) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/pay`, { method: 'POST', body: '{}' }),
  completeBooking: (id: number) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/complete`, { method: 'POST', body: '{}' }),
  cancelPreview: (id: number) =>
    api<{ ok: boolean } & CancelPreview>(`/api/v1/stays/bookings/${id}/cancel/preview`, {
      method: 'POST',
      body: '{}',
    }),
  cancelBooking: (id: number, body?: { reason?: string; initiator_role?: string }) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    }),
  wishlist: () => api<{ ok: boolean; data: Listing[] }>('/api/v1/stays/wishlist'),
  wishlistCollections: () =>
    api<{ ok: boolean; data: WishlistCollection[] }>('/api/v1/stays/wishlist/collections'),
  createWishlistCollection: (name: string) =>
    api<{ ok: boolean; data: WishlistCollection }>('/api/v1/stays/wishlist/collections', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  wishlistMembership: (listingId: number) =>
    api<{ ok: boolean; data: { collection_ids: number[] } }>(
      `/api/v1/stays/wishlist/membership/${listingId}`,
    ),
  wishlistCollectionItems: (collectionId: number) =>
    api<{ ok: boolean; data: Listing[] }>(`/api/v1/stays/wishlist/collections/${collectionId}/items`),
  addToWishlistCollection: (collectionId: number, listingId: number) =>
    api<{ ok: boolean }>(`/api/v1/stays/wishlist/collections/${collectionId}/items/${listingId}`, {
      method: 'POST',
    }),
  removeFromWishlistCollection: (collectionId: number, listingId: number) =>
    api<{ ok: boolean }>(`/api/v1/stays/wishlist/collections/${collectionId}/items/${listingId}`, {
      method: 'DELETE',
    }),
  moveWishlistItem: (toCollectionId: number, listingId: number, fromCollectionId: number) =>
    api<{ ok: boolean }>(
      `/api/v1/stays/wishlist/collections/${toCollectionId}/items/${listingId}/move`,
      {
        method: 'POST',
        body: JSON.stringify({ from_collection_id: fromCollectionId }),
      },
    ),
  addWishlist: (listingId: number, collectionIdOrIds: number | number[]) =>
    api<{ ok: boolean }>(`/api/v1/stays/wishlist/${listingId}`, {
      method: 'POST',
      body: JSON.stringify(
        Array.isArray(collectionIdOrIds)
          ? { collection_ids: collectionIdOrIds }
          : { collection_id: collectionIdOrIds },
      ),
    }),
  removeWishlist: (listingId: number) =>
    api<{ ok: boolean }>(`/api/v1/stays/wishlist/${listingId}`, { method: 'DELETE' }),
  shareWishlistCollection: (collectionId: number, enabled = true) =>
    api<{
      ok: boolean;
      data: { share_token: string | null; path: string | null; is_shared?: boolean };
    }>(`/api/v1/stays/wishlist/collections/${collectionId}/share`, {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),
  getSharedWishlist: (token: string) =>
    api<{ ok: boolean; data: SharedWishlist }>(`/api/v1/stays/wishlist/shared/${encodeURIComponent(token)}`),
  getPlatformSettings: () =>
    api<{ ok: boolean; data: { instant_book_global: boolean } }>('/api/v1/stays/extras/platform'),
  updatePlatformSettings: (instant_book_global: boolean) =>
    api<{ ok: boolean; data: { instant_book_global: boolean } }>('/api/v1/stays/extras/platform', {
      method: 'PUT',
      body: JSON.stringify({ instant_book_global }),
    }),
  listPendingShabaReviews: () =>
    api<{ ok: boolean; data: ShabaReviewItem[] }>('/api/v1/stays/extras/admin/shaba/pending'),
  reviewHostShaba: (userId: number, status: 'verified' | 'rejected', note?: string) =>
    api<{ ok: boolean; data: ShabaReviewItem }>(`/api/v1/stays/extras/users/${userId}/shaba-verification`, {
      method: 'PUT',
      body: JSON.stringify({ status, note }),
    }),
  createGiftCard: (amount: number) =>
    api<{ ok: boolean; data: GiftCard }>('/api/v1/stays/extras/gift-cards', {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }),
  myGiftCards: () =>
    api<{ ok: boolean; data: GiftCard[] }>('/api/v1/stays/extras/gift-cards/mine'),
  listCohostInvites: () =>
    api<{ ok: boolean; data: CohostInvite[] }>('/api/v1/stays/extras/cohost-invites'),
  createCohostInvite: (body: { email: string; role: 'calendar' | 'messages' }) =>
    api<{ ok: boolean; data: CohostInvite }>('/api/v1/stays/extras/cohost-invites', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getReferInfo: () => api<{ ok: boolean; data: ReferInfo }>('/api/v1/stays/extras/refer'),
  referHit: (code: string) =>
    api<{ ok: boolean }>('/api/v1/stays/extras/refer/hit', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  getMessageBookingContext: (listingId: number, guestId: number) =>
    api<{ ok: boolean; data: MessageBookingContext | null }>(
      `/api/v1/stays/messages/listing/${listingId}/context?guestId=${guestId}`,
    ),
  review: (body: {
    booking_id: number;
    rating: number;
    rating_host?: number;
    comment?: string;
    categories?: ListingReviewCategories;
    private_feedback?: string;
  }) =>
    api<{ ok: boolean; data: Review & { revealed?: boolean; pending_reveal?: boolean } }>(
      '/api/v1/stays/reviews',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),
  updateReview: (
    id: number,
    body: {
      rating?: number;
      rating_host?: number;
      comment?: string;
      categories?: ListingReviewCategories;
      private_feedback?: string;
    },
  ) =>
    api<{ ok: boolean; data: Review }>(`/api/v1/stays/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  moderateReview: (id: number, body: { action: 'publish' | 'hide' | 'flag'; reason?: string }) =>
    api<{ ok: boolean; data: Review }>(`/api/v1/stays/reviews/${id}/moderate`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reviewGuest: (body: {
    booking_id: number;
    rating: number;
    comment?: string;
    categories?: GuestReviewCategories;
  }) =>
    api<{ ok: boolean; data: GuestReview }>('/api/v1/stays/reviews/guest', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateGuestReview: (
    id: number,
    body: { rating?: number; comment?: string; categories?: GuestReviewCategories },
  ) =>
    api<{ ok: boolean; data: GuestReview }>(`/api/v1/stays/reviews/guest/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  moderateGuestReview: (
    id: number,
    body: { action: 'publish' | 'hide' | 'flag'; reason?: string },
  ) =>
    api<{ ok: boolean; data: GuestReview }>(`/api/v1/stays/reviews/guest/${id}/moderate`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reviewEligibility: (bookingId: number) =>
    api<{ ok: boolean } & ReviewEligibility>(`/api/v1/stays/bookings/${bookingId}/eligible-for-review`),
  hostReviewReply: (reviewId: number, public_reply: string) =>
    api<{ ok: boolean }>(`/api/v1/stays/reviews/${reviewId}/host-reply`, {
      method: 'POST',
      body: JSON.stringify({ public_reply }),
    }),
  hostReviews: () =>
    api<{
      ok: boolean;
      data: Array<{
        id: number;
        listing_id: number;
        listing_title: string;
        rating?: number;
        categories?: Record<string, number>;
        comment?: string;
        host_reply?: string | null;
        private_feedback?: string | null;
        moderation_status?: string;
        reviewer_name?: string;
        created_at: string;
        booking_id?: number;
        pending_reveal?: boolean;
        revealed_at?: string | null;
      }>;
    }>('/api/v1/stays/reviews/mine/host'),
  myGuestReviews: () =>
    api<{ ok: boolean; data: GuestReview[] }>('/api/v1/stays/reviews/mine/guest'),
  updateListing: (
    id: number,
    body: Partial<Listing> & {
      is_active?: boolean;
      blocked_dates?: string[];
      ical_blocked_dates?: string[];
      price_overrides?: Record<string, number>;
      instant_book_dates?: string[];
      instant_book_selective?: boolean;
      ical_import_url?: string | null;
    },
  ) =>
    api<{ ok: boolean; data: Listing }>(`/api/v1/stays/listings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  /** Partial listing update (same fields as PUT). Does not alter existing booking snapshots. */
  patchListing: (
    id: number,
    body: Partial<Listing> & {
      blocked_dates?: string[];
      ical_blocked_dates?: string[];
      price_overrides?: Record<string, number>;
    },
  ) =>
    api<{ ok: boolean; data: Listing }>(`/api/v1/stays/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  icalExportLink: (id: number) =>
    api<{ ok: boolean; data: { url: string; token: string } }>(
      `/api/v1/stays/listings/${id}/ical/export-link`,
      { method: 'POST', body: '{}' },
    ),
  icalImport: (id: number, body: { url: string; sync_now?: boolean }) =>
    api<{ ok: boolean; data: Listing; imported_nights?: number }>(
      `/api/v1/stays/listings/${id}/ical/import`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  icalSync: (id: number) =>
    api<{ ok: boolean; data: Listing; imported_nights?: number }>(
      `/api/v1/stays/listings/${id}/ical/sync`,
      { method: 'POST', body: '{}' },
    ),
  signMediaUpload: (body?: { content_type?: string; filename?: string }) =>
    api<{
      ok: boolean;
      data: { key: string; upload_url: string; file_url: string; expires_at: string; file_ready?: boolean };
    }>('/api/v1/stays/media/sign', {
      method: 'POST',
      body: JSON.stringify(body ?? { content_type: 'image/jpeg' }),
    }),
  uploadSignedMedia: (uploadUrl: string, data_url: string) =>
    api<{ ok: boolean; data: { key: string; file_url: string; file_ready?: boolean } }>(uploadUrl, {
      method: 'PUT',
      body: JSON.stringify({ data_url }),
    }),
  messageInbox: () => api<{ ok: boolean; data: MessageThread[] }>('/api/v1/stays/messages/inbox'),
  getMessages: (listingId: number, withUserId?: number, sinceId?: number) => {
    const q = new URLSearchParams();
    if (withUserId != null && Number.isFinite(withUserId)) q.set('withUser', String(withUserId));
    if (sinceId != null && Number.isFinite(sinceId)) q.set('since_id', String(sinceId));
    const qs = q.toString();
    return api<{
      ok: boolean;
      data: Message[];
      booking_confirmed: boolean;
      peer_typing?: boolean;
      listing?: { id: number; host_id: number; title: string; photo: string | null };
    }>(`/api/v1/stays/messages/listing/${listingId}${qs ? `?${qs}` : ''}`);
  },
  markMessagesRead: (listingId: number, peer_id: number) =>
    api<{ ok: boolean; marked: number }>(`/api/v1/stays/messages/listing/${listingId}/read`, {
      method: 'POST',
      body: JSON.stringify({ peer_id }),
    }),
  sendTyping: (listing_id: number, peer_id: number) =>
    api<{ ok: boolean }>('/api/v1/stays/messages/typing', {
      method: 'POST',
      body: JSON.stringify({ listing_id, peer_id }),
    }),
  getTyping: (listing_id: number, peer_id: number) =>
    api<{ ok: boolean; typing: boolean }>(
      `/api/v1/stays/messages/typing?listing_id=${listing_id}&peer_id=${peer_id}`,
    ),
  sendMessage: (listing_id: number, body: string, attachment_url?: string | null) =>
    api<{ ok: boolean; data?: Message }>('/api/v1/stays/messages', {
      method: 'POST',
      body: JSON.stringify({ listing_id, body, attachment_url: attachment_url || undefined }),
    }),
  replyMessage: (listingId: number, guest_id: number, body: string, attachment_url?: string | null) =>
    api<{ ok: boolean; data?: Message }>(`/api/v1/stays/messages/${listingId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ guest_id, body, attachment_url: attachment_url || undefined }),
    }),
};
