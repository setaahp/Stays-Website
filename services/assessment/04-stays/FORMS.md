# Stays form keys → UI mapping

Workflow Studio form specs (`03`–`23` seeds) map to **mf-stays** pages below.  
Frontend catalog: `frontends/assessment/04-mf-stays/src/forms/formCatalog.ts`  
Become-a-host process: [BECOME_HOST.md](./BECOME_HOST.md)

## Become a Host (primary)

| Form key | mf-stays route |
|----------|----------------|
| `stays.host.become.v1` (flow) | `/host/become` |
| `stays.host.become.chooser.form.v1` | `/host/become` |
| `stays.listing.offering.form.v1` | `/host/become` |
| `stays.listing.details.form.v1` | `/host/become/stay` |
| `stays.listing.location.form.v1` | `/host/become/stay` |
| `stays.listing.amenities.form.v1` | `/host/become/stay` |
| `stays.listing.photos.form.v1` | `/host/become/stay` (stay ≥5 photos) |
| `stays.listing.pricing.form.v1` | `/host/become/stay` |
| `stays.listing.stay.safety.form.v1` | `/host/become/stay` |
| `stays.listing.basics.form.v1` | `/host/become/stay` (alias) |
| `stays.listing.calendar.form.v1` | `/host/become/stay` / calendar |
| `stays.listing.experience.category.form.v1` | `/host/become/experience` |
| `stays.listing.experience.activity.form.v1` | `/host/become/experience` |
| `stays.listing.experience.notes.form.v1` | `/host/become/experience` |
| `stays.listing.experience.pricing.form.v1` | `/host/become/experience` |
| `stays.listing.service.category.form.v1` | `/host/become/service` |
| `stays.listing.service.activity.form.v1` | `/host/become/service` |
| `stays.listing.service.notes.form.v1` | `/host/become/service` |
| `stays.listing.service.pricing.form.v1` | `/host/become/service` |

Legacy draft wizard (only with `draftId` / `demo` / `step`): `/host/new-listing`

## Host tools / listing manage

| Form key | mf-stays route |
|----------|----------------|
| `stays.listing.edit.form.v1` | `/host/listings` |
| `stays.listing.instant-book.form.v1` | `/host/listings` |
| `stays.listing.instant-book-scope.form.v1` | `/host/listings/:id/calendar` |
| `stays.listing.photo-cloud.form.v1` | `/listing/:id/photos` |
| `stays.host.dashboard.form.v1` | `/host/listings` |
| `stays.host.trust.form.v1` | `/host/listings` |
| `stays.host.calendar.manage.form.v1` / `day` / `instant-day` | `/host/listings/:id/calendar` |
| `stays.host.earnings.form.v1` | `/host/earnings` |
| `stays.host.confirm.form.v1` | `/host/reservations` |
| `stays.host.sessions.form.v1` | `/host/sessions` |
| `stays.host.service.queue.form.v1` | `/host/reservations` |
| `stays.host.cohost.form.v1` | `/host/cohost` |
| `stays.host.refer.form.v1` | `/host/refer` |
| `stays.platform.instant-book.form.v1` | `/account/settings` (admin) |

## Guest discovery / account

| Form key | mf-stays route |
|----------|----------------|
| `stays.search.criteria.form.v1` | `/search` |
| `stays.search.destinations.form.v1` | `/` |
| `stays.wishlist.collection.pick.form.v1` | `/` (heart modal) |
| `stays.wishlist.collection.create.form.v1` | `/wishlist` |
| `stays.wishlist.share.form.v1` | `/wishlist/:collectionId` |
| `stays.wishlist.share.public.form.v1` | `/wishlist/shared/:token` |
| `stays.profile.security.form.v1` | `/profile` |
| `stays.account.languages.form.v1` | `/account/languages` |
| `stays.account.settings.form.v1` | `/account/settings` |
| `stays.notifications.inbox.form.v1` | `/notifications` |
| `stays.notifications.prefs.form.v1` | `/account/settings` |
| `stays.help.center.form.v1` | `/help` |
| `stays.gift.cards.form.v1` | `/gift-cards` |
| `stays.auth.login.form.v1` | `/login` |
| `stays.auth.signup.form.v1` | `/signup` |

## Booking / messaging / review

| Form key | mf-stays route | Backend (assessment) |
|----------|----------------|----------------------|
| `stays.booking.request.form.v1` | `/listing/:id` | `POST /bookings` |
| `stays.booking.experience.form.v1` | `/listing/:id` | experience book |
| `stays.booking.service.form.v1` | `/listing/:id` | service request |
| `stays.booking.detail.form.v1` | `/trips/:id` or `/host/bookings/:id` | `GET /bookings/:id` |
| `stays.booking.payment.form.v1` / `payment.demo` | `/trips/:id` | `POST /bookings/:id/pay` |
| `stays.booking.checkin.form.v1` | `/host/reservations` | `POST /bookings/:id/check-in` |
| `stays.booking.complete.form.v1` | `/host/reservations` | complete stay |
| `stays.cancellation.request.form.v1` | `/trips` | `POST /bookings/:id/cancel` |
| `stays.cancellation.ack.form.v1` | `/trips` | cancel preview |
| `stays.messaging.inquiry.form.v1` | `/listing/:id#messages` | `POST /messages` |
| `stays.messaging.context.form.v1` | `/messages` | listing/booking thread |
| `stays.messaging.reply.form.v1` | `/host/reservations` | reply |
| `stays.guest.review.form.v1` | `/trips` | `POST /reviews` |
| `stays.host.review.reply.form.v1` | `/host/reservations` | host reply |
