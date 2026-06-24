import { useEffect, useState } from 'react';

import { Link } from 'react-router-dom';

import { staysApi, type Booking } from '../api/client';

import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';

import { useAuth } from '../context/AuthContext';

import { en } from '../i18n/en';



export { HostListingWizard as HostNewListingPage } from './HostListingWizard';



function isAwaitingApproval(status: string): boolean {

  return status === 'pending' || status === 'pending_approval';

}

function formatSessionLine(startsAt: string | null | undefined): string | null {
  if (!startsAt) return null;
  return new Date(startsAt).toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function bookingSummaryLine(b: Booking): string {
  const when = formatSessionLine(b.session_starts_at) ?? `${b.check_in} → ${b.check_out}`;
  return `${b.guest_name} · ${when} · ${b.guests} guest(s) · $${b.total_price}`;
}



export function HostListingsPage() {

  const { user } = useAuth();

  const [listings, setListings] = useState<Awaited<ReturnType<typeof staysApi.myListings>>['data']>([]);

  const [drafts, setDrafts] = useState<Awaited<ReturnType<typeof staysApi.myDrafts>>['data']>([]);



  useEffect(() => {

    if (!user) return;

    staysApi.myListings().then((r) => setListings(r.data.filter((l) => l.listing_status !== 'draft')));

    staysApi.myDrafts().then((r) => setDrafts(r.data));

  }, [user]);



  if (!user) {

    return (

      <div className="container page">

        <Link to="/login">Log in</Link>

      </div>

    );

  }



  return (

    <div className="container page">

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>

        <h1>Your listings</h1>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/host/earnings" className="btn btn-outline btn-sm">
            Financial analytics
          </Link>
          <Link to="/host/new-listing?demo=1" className="btn btn-primary">
            + New
          </Link>
        </div>

      </div>

      {drafts.length > 0 && (

        <>

          <h2>Drafts</h2>

          <ul>

            {drafts.map((l) => (

              <li key={l.id}>

                <Link to={`/host/new-listing?step=offering&draftId=${l.id}`}>

                  {l.title || 'Untitled draft'}

                </Link>

              </li>

            ))}

          </ul>

        </>

      )}

      <ul>

        {listings.map((l) => (

          <li key={l.id} style={{ marginBottom: 12 }}>

            <strong>{l.title}</strong> — {l.city} · ${l.price_per_night}/night ·{' '}

            {l.instant_book ? 'Instant book' : 'Host approval'} · {l.cancellation_policy}

          </li>

        ))}

      </ul>

    </div>

  );

}



export function HostReservationsPage() {

  const { user } = useAuth();

  const [rows, setRows] = useState<Booking[]>([]);

  const [acting, setActing] = useState<number | null>(null);

  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<'requests' | 'stays' | 'service'>('requests');



  const reload = () => {

    if (!user) return;

    staysApi.hostReservations().then((r) => setRows(r.data));

  };



  useEffect(() => {
    reload();
  }, [user]);

  useEffect(() => {
    if (tab !== 'requests') return;
    const timer = window.setTimeout(() => {
      staysApi
        .markNotificationsReadByType('booking_request')
        .then(() => window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED)))
        .catch(() => {});
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [tab, user?.id]);



  const decide = async (id: number, action: 'approve' | 'reject') => {

    setActing(id);

    setError(null);

    try {

      const res = await staysApi.respondToBooking(id, action === 'approve' ? 'accept' : 'reject');

      const updated = res.data;

      setRows((prev) =>

        prev.map((b) => (b.id === id ? { ...b, ...updated, status: updated.status } : b)),

      );

      window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));

    } catch (e: unknown) {

      setError(e instanceof Error ? e.message : 'Action failed');

      await reload();

    } finally {

      setActing(null);

    }

  };



  if (!user) {

    return (

      <div className="container page">

        <Link to="/login">Log in</Link>

      </div>

    );

  }



  const serviceRows = rows.filter((b) => b.booking_kind === 'service' || b.offering_type === 'service');

  const stayRows = rows.filter((b) => b.booking_kind !== 'service' && b.offering_type !== 'service');

  const pendingStays = stayRows.filter((b) => isAwaitingApproval(b.status));
  const pendingServices = serviceRows.filter((b) => isAwaitingApproval(b.status));

  const visible =

    tab === 'service' ? serviceRows : tab === 'stays' ? stayRows : pendingStays;



  return (

    <div className="container page detail-page">

      <h1>{tab === 'service' ? en.reservations.serviceTab : en.reservations.title}</h1>

      {error && <p className="error">{error}</p>}

      <div className="host-tabs" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>

        <button

          type="button"

          className={`btn ${tab === 'requests' ? 'btn-primary' : 'btn-outline'}`}

          onClick={() => setTab('requests')}

        >

          {en.reservations.requestsTab} ({pendingStays.length})

        </button>

        <button

          type="button"

          className={`btn ${tab === 'service' ? 'btn-primary' : 'btn-outline'}`}

          onClick={() => setTab('service')}

        >

          {en.reservations.serviceTab} ({pendingServices.length})

        </button>

        <button

          type="button"

          className={`btn ${tab === 'stays' ? 'btn-primary' : 'btn-outline'}`}

          onClick={() => setTab('stays')}

        >

          {en.reservations.staysTab}

        </button>

      </div>



      {visible.length === 0 && (
        <p className="muted">
          {tab === 'requests' ? en.reservations.noPending : en.reservations.noInQueue}
        </p>
      )}

      {visible.map((b) => {

        const isPending = isAwaitingApproval(b.status);

        const decided = ['confirmed', 'rejected', 'paid', 'cancelled', 'refunded'].includes(b.status);

        const busy = acting === b.id;

        const compact = tab === 'requests';

        return (

          <div key={b.id} className="reservation-row">

            <div>

              <strong>{b.listing_title}</strong>

              <p className="muted">{bookingSummaryLine(b)}</p>

              {!compact && b.service_address && (

                <p className="muted">

                  Address: {b.service_address}

                  {b.service_type ? ` · ${b.service_type}` : ''}

                </p>

              )}

              {!compact && (

                <p className="reservation-row__status">

                  {en.reservations.status}: <strong>{b.status}</strong>

                </p>

              )}

            </div>

            {isPending && (

              <div className="reservation-row__actions">

                <button

                  type="button"

                  className="btn btn-primary"

                  disabled={busy}

                  onClick={() => decide(b.id, 'approve')}

                >

                  {en.reservations.approve}

                </button>

                <button

                  type="button"

                  className="btn btn-ghost"

                  disabled={busy}

                  onClick={() => decide(b.id, 'reject')}

                >

                  {en.reservations.reject}

                </button>

              </div>

            )}

            {!compact && decided && !isPending && (

              <p className="muted reservation-row__decided">{en.reservations.decided}</p>

            )}

          </div>

        );

      })}

    </div>

  );

}



export function HostSessionsPage() {

  const { user } = useAuth();

  const [sessions, setSessions] = useState<Awaited<ReturnType<typeof staysApi.hostSessions>>['data']>([]);

  const [listings, setListings] = useState<Awaited<ReturnType<typeof staysApi.myListings>>['data']>([]);

  const [listingId, setListingId] = useState<number | ''>('');

  const [label, setLabel] = useState('Morning session');

  const [startsAt, setStartsAt] = useState('');

  const [capacity, setCapacity] = useState(8);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);



  const reload = () => {

    staysApi.hostSessions('experience').then((r) => setSessions(r.data));

    staysApi.myListings().then((r) => {

      const exp = r.data.filter((l) => l.offering_type === 'experience');

      setListings(exp);

      if (!listingId && exp[0]) setListingId(exp[0].id);

    });

  };



  useEffect(() => {

    if (!user) return;

    reload();

  }, [user]);



  const addSession = async () => {

    if (!listingId || !startsAt) return;

    setSaving(true);

    setError(null);

    try {

      const start = new Date(startsAt);

      const end = new Date(start);

      end.setHours(end.getHours() + 3);

      await staysApi.createListingSession(Number(listingId), {

        starts_at: start.toISOString(),

        ends_at: end.toISOString(),

        capacity,

        label,

      });

      setStartsAt('');

      reload();

    } catch (e: unknown) {

      setError(e instanceof Error ? e.message : 'Failed to add session');

    } finally {

      setSaving(false);

    }

  };



  if (!user) {

    return (

      <div className="container page">

        <Link to="/login">Log in</Link>

      </div>

    );

  }



  return (

    <div className="container page detail-page">

      <h1>Session manager</h1>

      <p className="muted">Manage experience time slots and capacity.</p>



      {listings.length > 0 && (

        <div className="card" style={{ padding: 16, marginBottom: 24 }}>

          <h2>Add session</h2>

          <div style={{ display: 'grid', gap: 12, maxWidth: 480 }}>

            <label>

              Experience

              <select className="input" value={listingId} onChange={(e) => setListingId(Number(e.target.value))}>

                {listings.map((l) => (

                  <option key={l.id} value={l.id}>

                    {l.title}

                  </option>

                ))}

              </select>

            </label>

            <label>

              Label

              <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} />

            </label>

            <label>

              Starts at

              <input

                className="input"

                type="datetime-local"

                value={startsAt}

                onChange={(e) => setStartsAt(e.target.value)}

              />

            </label>

            <label>

              Max capacity

              <input

                className="input"

                type="number"

                min={1}

                value={capacity}

                onChange={(e) => setCapacity(Number(e.target.value))}

              />

            </label>

            {error && <p className="error">{error}</p>}

            <button type="button" className="btn btn-primary" disabled={saving} onClick={addSession}>

              {saving ? 'Saving…' : 'Add session'}

            </button>

          </div>

        </div>

      )}



      {sessions.length === 0 ? (

        <p className="muted">No upcoming sessions. Publish an experience listing first.</p>

      ) : (

        <table className="session-table" style={{ width: '100%', borderCollapse: 'collapse' }}>

          <thead>

            <tr>

              <th align="left">Experience</th>

              <th align="left">Session</th>

              <th align="left">When</th>

              <th align="left">Capacity</th>

              <th align="left">Status</th>

            </tr>

          </thead>

          <tbody>

            {sessions.map((s) => (

              <tr key={s.id} style={{ borderTop: '1px solid var(--border)' }}>

                <td>{s.listing_title}</td>

                <td>{s.label}</td>

                <td>

                  {new Date(s.starts_at).toLocaleString('en-US', {

                    weekday: 'short',

                    month: 'short',

                    day: 'numeric',

                    hour: 'numeric',

                    minute: '2-digit',

                  })}

                </td>

                <td>

                  {s.spots_booked}/{s.capacity} booked ({s.spots_left} left)

                </td>

                <td>{s.status}</td>

              </tr>

            ))}

          </tbody>

        </table>

      )}

    </div>

  );

}


