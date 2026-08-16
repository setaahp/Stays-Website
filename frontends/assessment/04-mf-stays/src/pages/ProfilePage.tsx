import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { staysApi, type GuestReview } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';
import { IconBriefcase, IconChevronLeft, IconUser } from '../design-system/icons';
import { TripsPanel } from './TripsPage';

type Tab = 'about' | 'trips' | 'connections';

const AVATAR_COLORS = ['#E5677C', '#6A8D73', '#5B7C99', '#C47B5A', '#7B6B8A', '#B08D57'];

function avatarBg(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h + name.charCodeAt(i) * (i + 1)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h] ?? AVATAR_COLORS[0];
}

function AvatarCircle({
  name,
  url,
  onClick,
  label,
  size = 'md',
}: {
  name: string;
  url?: string | null;
  onClick?: () => void;
  label?: string;
  size?: 'md' | 'nav' | 'lg';
}) {
  const initial = (name || '?').charAt(0).toUpperCase();
  const sizeClass =
    size === 'nav' ? ' zw-prof__avatar--nav' : size === 'lg' ? ' zw-prof__avatar--lg' : '';
  const className = `zw-prof__avatar${sizeClass}${onClick ? ' zw-prof__avatar--btn' : ''}`;
  const style = url ? undefined : { background: avatarBg(name) };
  const inner = url ? <img src={url} alt="" /> : <span>{initial}</span>;
  if (onClick) {
    return (
      <button type="button" className={className} style={style} onClick={onClick} aria-label={label}>
        {inner}
      </button>
    );
  }
  return (
    <div className={className} style={style} aria-hidden>
      {inner}
    </div>
  );
}

export function ProfilePage() {
  const { user } = useAuth();
  const { m } = useI18n();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('about');
  const [reviews, setReviews] = useState<GuestReview[]>([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  useEffect(() => {
    if (!user) return;
    staysApi.myGuestReviews().then((r) => {
      setReviews(r.data);
      setReviewsLoaded(true);
    }).catch(() => setReviewsLoaded(true));
  }, [user]);

  if (!user) {
    return (
      <div className="container page zw-prof">
        <div className="zw-prof__empty">
          <h1>{m.profile.title}</h1>
          <p className="muted">{m.profile.loginPrompt}</p>
          <Link to="/login" className="btn btn-primary">{m.nav.login}</Link>
        </div>
      </div>
    );
  }

  const prompts = user.profile_prompts ?? {};
  const hasPrompts = Object.values(prompts).some((v) => typeof v === 'string' && v.trim());
  // Previously required ALL fields empty (AND) so one filled field hid the whole CTA.
  const profileIncomplete =
    !hasPrompts || !user.avatar_url || !user.preferred_first_name?.trim() || !user.phone?.trim();

  const goEdit = () => navigate('/profile/edit');

  const tabs: { id: Tab; label: string }[] = [
    { id: 'about', label: m.profile.tabAboutMe },
    { id: 'trips', label: m.profile.tabPastTrips },
    { id: 'connections', label: m.profile.tabConnections },
  ];

  return (
    <div className="container page zw-prof">
      <div className="zw-prof__layout">
        <nav className="zw-prof__sidebar" aria-label={m.profile.title}>
          <div className="zw-prof__sidebar-avatar">
            <AvatarCircle
              name={user.full_name}
              url={user.avatar_url}
              onClick={goEdit}
              label={m.profile.myProfile}
              size="nav"
            />
            <span className="zw-prof__sidebar-name">{user.full_name}</span>
          </div>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`zw-prof__sidebar-btn${tab === t.id ? ' is-active' : ''}`}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setTab(t.id)}
            >
              <span className={`zw-prof__nav-icon zw-prof__nav-icon--${t.id}`} aria-hidden>
                {t.id === 'about' ? (
                  user.avatar_url ? (
                    <img src={user.avatar_url} alt="" />
                  ) : (
                    <span
                      className="zw-prof__nav-icon-initial"
                      style={{ background: avatarBg(user.full_name) }}
                    >
                      {(user.full_name || '?').charAt(0).toUpperCase()}
                    </span>
                  )
                ) : null}
                {t.id === 'trips' ? <IconBriefcase size={20} /> : null}
                {t.id === 'connections' ? (
                  <span className="zw-prof__nav-duo" aria-hidden>
                    <span className="zw-prof__nav-duo-a"><IconUser size={14} /></span>
                    <span className="zw-prof__nav-duo-b"><IconUser size={14} /></span>
                  </span>
                ) : null}
              </span>
              <span className="zw-prof__sidebar-label">{t.label}</span>
            </button>
          ))}
        </nav>

        <div className="zw-prof__content">
          {tab === 'about' && (
            <AboutTab
              user={user}
              profileIncomplete={profileIncomplete}
              reviews={reviews}
              reviewsLoaded={reviewsLoaded}
              onEdit={goEdit}
            />
          )}
          {tab === 'trips' && <TripsPanel embedded initialTab="past" />}
          {tab === 'connections' && <ConnectionsTab />}
        </div>
      </div>
    </div>
  );
}

function AboutTab({
  user,
  profileIncomplete,
  reviews,
  reviewsLoaded,
  onEdit,
}: {
  user: NonNullable<ReturnType<typeof useAuth>['user']>;
  profileIncomplete: boolean;
  reviews: GuestReview[];
  reviewsLoaded: boolean;
  onEdit: () => void;
}) {
  const { m } = useI18n();

  return (
    <>
      <div className="zw-prof__header-row">
        <h2 className="zw-prof__heading">{m.profile.tabAboutMe}</h2>
      </div>

      <div className="zw-prof__about-card">
        <div className="zw-prof__card">
          <AvatarCircle
            name={user.full_name}
            url={user.avatar_url}
            onClick={onEdit}
            label={m.profile.myProfile}
            size="lg"
          />
          <h3 className="zw-prof__card-name">{user.full_name}</h3>
          <span className="zw-prof__card-role muted">
            {user.is_host ? m.profile.roleHost : m.profile.roleGuest}
          </span>
        </div>

        {profileIncomplete ? (
          <div className="zw-prof__complete">
            <h3 className="zw-prof__complete-heading">{m.profile.completeHeading}</h3>
            <p className="zw-prof__complete-sub muted">{m.profile.completeSub}</p>
            <button type="button" className="btn btn-primary zw-prof__complete-cta" onClick={onEdit}>
              {m.profile.getStarted}
            </button>
          </div>
        ) : null}
      </div>

      <hr className="zw-prof__divider" />

      <Link to="#reviews" className="zw-prof__reviews-link" onClick={(e) => {
        e.preventDefault();
        const el = document.getElementById('profile-reviews');
        el?.scrollIntoView({ behavior: 'smooth' });
      }}>
        <span className="zw-prof__reviews-icon" aria-hidden>📝</span>
        <span>{m.profile.showReviews}</span>
        <span className="zw-prof__chevron" aria-hidden>
          <IconChevronLeft size={16} />
        </span>
      </Link>

      <section id="profile-reviews" className="zw-prof__reviews">
        {!reviewsLoaded && <p className="muted">…</p>}
        {reviewsLoaded && reviews.length === 0 && (
          <p className="muted">{m.profile.noReviews}</p>
        )}
        {reviews.map((r) => (
          <div key={r.id} className="zw-prof__review-item">
            <div className="zw-prof__review-head">
              <strong>{r.listing_title ?? `Listing #${r.listing_id}`}</strong>
              <span className="zw-prof__review-rating">{'★'.repeat(r.rating)}</span>
            </div>
            <p>{r.comment}</p>
          </div>
        ))}
      </section>
    </>
  );
}

function ConnectionsTab() {
  const { m } = useI18n();
  return (
    <div className="zw-prof__placeholder">
      <span className="zw-prof__placeholder-icon" aria-hidden>
        <IconUser size={28} />
      </span>
      <h2 className="zw-prof__heading">{m.profile.tabConnections}</h2>
      <p className="muted">{m.profile.connectionsSoon}</p>
    </div>
  );
}
