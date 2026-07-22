/**

 * Maps Workflow Studio form keys → mf-stays UI (assessment only).

 */

export const STAYS_FORM_ROUTES: Record<string, { page: string; label: string }> = {

  'stays.host.become.v1': { page: '/host/new-listing', label: 'Become a host (unified flow)' },

  'stays.listing.offering.form.v1': { page: '/host/new-listing?step=offering', label: 'Offering type' },

  'stays.listing.experience.category.form.v1': { page: '/host/new-listing?step=category', label: 'Experience category' },

  'stays.listing.experience.activity.form.v1': { page: '/host/new-listing?step=activity', label: 'Experience activity' },

  'stays.listing.experience.notes.form.v1': { page: '/host/new-listing?step=notes', label: 'Experience notes' },

  'stays.listing.service.category.form.v1': { page: '/host/new-listing?step=category', label: 'Service category' },

  'stays.listing.service.activity.form.v1': { page: '/host/new-listing?step=activity', label: 'Service type' },

  'stays.listing.service.notes.form.v1': { page: '/host/new-listing?step=notes', label: 'Service notes' },

  'stays.listing.details.form.v1': { page: '/host/new-listing?step=details', label: 'Property details' },

  'stays.listing.location.form.v1': { page: '/host/new-listing?step=location', label: 'Location' },

  'stays.listing.amenities.form.v1': { page: '/host/new-listing?step=amenities', label: 'Amenities' },

  'stays.listing.basics.form.v1': { page: '/host/new-listing?step=details', label: 'Listing basics' },

  'stays.listing.photos.form.v1': { page: '/host/new-listing?step=photos', label: 'Photos' },

  'stays.listing.pricing.form.v1': { page: '/host/new-listing?step=pricing', label: 'Pricing & calendar' },

  'stays.listing.calendar.form.v1': { page: '/host/new-listing?step=pricing', label: 'Calendar & policy' },

  'stays.search.criteria.form.v1': { page: '/search', label: 'Search' },

  'stays.search.destinations.form.v1': { page: '/', label: 'Destination suggestions' },

  'stays.listing.photo-tour.form.v1': { page: '/listing/:id/photos', label: 'Photo tour' },

  'stays.wishlist.collection.pick.form.v1': { page: '/', label: 'Save to wishlist' },

  'stays.wishlist.collection.create.form.v1': { page: '/wishlist', label: 'Create wishlist collection' },

  'stays.profile.security.form.v1': { page: '/profile', label: 'Profile' },

  'stays.booking.request.form.v1': { page: '/listing/:id', label: 'Booking request' },

  'stays.booking.experience.form.v1': { page: '/listing/:id', label: 'Experience booking' },

  'stays.booking.service.form.v1': { page: '/listing/:id', label: 'Service request' },

  // Session manager is not a separate host dashboard — reservations covers host inbox
  'stays.host.sessions.form.v1': { page: '/host/reservations', label: 'Host reservations (sessions via listing)' },

  'stays.host.service.queue.form.v1': { page: '/host/reservations', label: 'Service requests' },

  'stays.host.confirm.form.v1': { page: '/host/reservations', label: 'Host decision' },

  'stays.cancellation.request.form.v1': { page: '/trips', label: 'Cancellation request' },

  'stays.cancellation.ack.form.v1': { page: '/trips', label: 'Cancellation ack' },

  'stays.messaging.inquiry.form.v1': { page: '/listing/:id#messages', label: 'Guest message' },

  'stays.messaging.reply.form.v1': { page: '/host/reservations', label: 'Host reply' },

  'stays.guest.review.form.v1': { page: '/trips', label: 'Guest review' },

  'stays.host.review.reply.form.v1': { page: '/host/reservations', label: 'Review reply' },

  'stays.auth.login.form.v1': { page: '/login', label: 'Log in' },

  'stays.auth.signup.form.v1': { page: '/signup', label: 'Sign up' },

};


