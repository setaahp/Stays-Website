# Stays form keys → UI mapping

Workflow Studio form specs (`03-flow-stays-workflow.sql`) map to **mf-stays** pages below.

| Form key | mf-stays route | Backend |
|----------|----------------|---------|
| `stays.listing.basics.form.v1` | `/host/new-listing?step=basics` | `POST /listings/draft` |
| `stays.listing.photos.form.v1` | `?step=photos` | draft |
| `stays.listing.pricing.form.v1` | `?step=pricing` | draft |
| `stays.listing.calendar.form.v1` | `?step=calendar` | draft + `POST /listings/:id/publish` |
| `stays.search.criteria.form.v1` | `/search` + `SearchBar` | `GET /listings` |
| `stays.profile.security.form.v1` | `/profile` | `PUT /auth/profile`, `GET /auth/me/activity` |
| `stays.booking.request.form.v1` | `/listing/:id` | `POST /bookings` |
| `stays.host.confirm.form.v1` | `/host/reservations` | `POST /bookings/:id/approve|reject` |
| `stays.cancellation.request.form.v1` | `/trips` | `POST /bookings/:id/cancel` |
| `stays.cancellation.ack.form.v1` | `/trips` (host-initiated preview) | `GET /bookings/:id/cancel/preview` |
| `stays.messaging.inquiry.form.v1` | `/listing/:id#messages` | `POST /messages` |
| `stays.messaging.reply.form.v1` | `/host/reservations` | `POST /messages/:id/reply` |
| `stays.guest.review.form.v1` | `/trips` | `POST /reviews` |
| `stays.host.review.reply.form.v1` | listing reviews (future host UI) | `POST /reviews/:id/host-reply` |

Frontend catalog: `frontends/assessment/04-mf-stays/src/forms/formCatalog.ts`
