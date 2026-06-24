export type User = {
  id: number;
  email: string;
  username?: string | null;
  full_name: string;
  is_host: boolean;
  avatar_url?: string | null;
  email_verified?: boolean;
  phone_verified?: boolean;
  phone?: string | null;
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
  };
  pricing_model?: string;
  service_area?: Record<string, unknown>;
  service_types?: Array<{ id: string; label: string; price: number }>;
  duration_minutes?: number | null;
  price_per_night: number;
  cleaning_fee: number;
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
  cancellation_policy?: string;
  blocked_dates?: string[];
  available_from?: string | null;
  is_active?: boolean;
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

export type SatisfactionScores = {
  cleanliness: number;
  walkability: number;
  comfort: number;
  proximity: number;
  hospitality: number;
  interior: number;
  responsiveness: number;
  location: number;
};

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
};

export type Booking = {
  id: number;
  listing_id: number;
  guest_id: number;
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
  cancellation_policy?: string;
  offering_type?: string;
  booking_kind?: string;
  session_id?: number | null;
  session_starts_at?: string | null;
  session_label?: string | null;
  service_address?: string | null;
  service_type?: string | null;
  qr_token?: string | null;
};

export type BookingProcess = {
  booking_id: number;
  status: string;
  host_response_status: string;
  terminal?: 'rejected' | 'cancelled';
  steps: Array<{ step: string; label: string; status: 'completed' | 'active' | 'locked' }>;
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
  comment: string;
  host_reply?: string;
  reviewer_name: string;
  reviewer_avatar_url?: string | null;
  created_at: string;
};

export type Message = {
  id: number;
  body: string;
  sender_name?: string;
  sender_id: number;
  created_at: string;
};

export type CancelPreview = {
  refund_amount: number;
  policy: string;
  needs_counterparty_ack: boolean;
};

const TOKEN_KEY = 'stays_auth_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...init, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || res.statusText || 'Request failed') as Error & {
      expected_step?: string;
    };
    if (typeof json.expected_step === 'string') err.expected_step = json.expected_step;
    throw err;
  }
  return json as T;
}

export const staysApi = {
  register: (body: {
    email: string;
    password: string;
    full_name: string;
    username?: string;
    is_host?: boolean;
  }) =>
    api<{ ok: boolean; token: string; user: User }>('/api/v1/stays/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { login: string; password: string }) =>
    api<{ ok: boolean; token: string; user: User }>('/api/v1/stays/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  me: () => api<{ ok: boolean; user: User }>('/api/v1/stays/auth/me'),
  updateProfile: (body: { full_name?: string; phone?: string }) =>
    api<{ ok: boolean; user: User }>('/api/v1/stays/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),
  verifyAccount: () =>
    api<{ ok: boolean }>('/api/v1/stays/auth/verify', { method: 'POST', body: '{}' }),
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
    return api<{ ok: boolean; data: Listing[] }>(`/api/v1/stays/listings?${q}`);
  },
  destinations: (q?: string) => {
    const params = q ? `?q=${encodeURIComponent(q)}` : '';
    return api<{
      ok: boolean;
      data: { popular: DestinationSuggestion[]; browse: DestinationSuggestion[] };
    }>(`/api/v1/stays/listings/destinations/suggest${params}`);
  },
  getListing: (id: number) =>
    api<{ ok: boolean; data: Listing; reviews: Review[] }>(`/api/v1/stays/listings/${id}`),
  getAvailability: (id: number, from: string, to: string) =>
    api<{
      ok: boolean;
      data: {
        from: string;
        to: string;
        available_from: string | null;
        blocked: string[];
        booked_dates: Array<{ date: string; status: 'pending' | 'confirmed' | 'reserved' }>;
        all_confirmed_bookings: Array<{ check_in: string; check_out: string }>;
        my_pending_requests: Array<{ check_in: string; check_out: string; status?: string }>;
        host_pending_requests?: Array<{ check_in: string; check_out: string }>;
        days: Record<string, 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved'>;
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
        listings: Array<{ id: number; title: string; city: string; photos: string[]; price_per_night: number }>;
      };
    }>(`/api/v1/stays/hosts/${id}`),
  demoSwitch: (role: 'guest' | 'host') =>
    api<{ ok: boolean; token: string; user: User }>('/api/v1/stays/auth/demo-switch', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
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
  }) =>
    api<{ ok: boolean; data: Listing }>('/api/v1/stays/listings/draft', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  publishListing: (id: number) =>
    api<{ ok: boolean; data: Listing }>(`/api/v1/stays/listings/${id}/publish`, { method: 'POST', body: '{}' }),
  startWorkflow: (type?: 'home' | 'experience' | 'service') =>
    api<{ ok: boolean; data: WorkflowSession; message: string; current_step: string }>(
      '/api/v1/stays/workflows/start',
      { method: 'POST', body: JSON.stringify(type ? { type } : {}) },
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
  }) =>
    api<{ ok: boolean; data: Booking }>('/api/v1/stays/bookings', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  myTrips: () => api<{ ok: boolean; data: Booking[] }>('/api/v1/stays/bookings/mine?as=guest'),
  hostReservations: () =>
    api<{ ok: boolean; data: Booking[] }>('/api/v1/stays/bookings/mine?as=host'),
  approveBooking: (id: number) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/approve`, { method: 'POST', body: '{}' }),
  rejectBooking: (id: number) =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/reject`, { method: 'POST', body: '{}' }),
  respondToBooking: (id: number, decision: 'accept' | 'reject') =>
    api<{ ok: boolean; data: Booking }>(`/api/v1/stays/bookings/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),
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
  markNotificationsReadByType: (type: string) =>
    api<{ ok: boolean; marked: number }>('/api/v1/stays/notifications/mark-read', {
      method: 'POST',
      body: JSON.stringify({ type }),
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
  addWishlist: (listingId: number, collectionId: number) =>
    api<{ ok: boolean }>(`/api/v1/stays/wishlist/${listingId}`, {
      method: 'POST',
      body: JSON.stringify({ collection_id: collectionId }),
    }),
  removeWishlist: (listingId: number) =>
    api<{ ok: boolean }>(`/api/v1/stays/wishlist/${listingId}`, { method: 'DELETE' }),
  review: (body: { booking_id: number; rating: number; rating_host?: number; comment?: string }) =>
    api<{ ok: boolean }>('/api/v1/stays/reviews', { method: 'POST', body: JSON.stringify(body) }),
  hostReviewReply: (reviewId: number, public_reply: string) =>
    api<{ ok: boolean }>(`/api/v1/stays/reviews/${reviewId}/host-reply`, {
      method: 'POST',
      body: JSON.stringify({ public_reply }),
    }),
  getMessages: (listingId: number) =>
    api<{ ok: boolean; data: Message[]; booking_confirmed: boolean }>(
      `/api/v1/stays/messages/listing/${listingId}`,
    ),
  sendMessage: (listing_id: number, body: string) =>
    api<{ ok: boolean }>('/api/v1/stays/messages', {
      method: 'POST',
      body: JSON.stringify({ listing_id, body }),
    }),
  replyMessage: (listingId: number, guest_id: number, body: string) =>
    api<{ ok: boolean }>(`/api/v1/stays/messages/${listingId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ guest_id, body }),
    }),
};
