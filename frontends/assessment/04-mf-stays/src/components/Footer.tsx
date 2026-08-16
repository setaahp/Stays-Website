import { Link } from 'react-router-dom';
import { SabatLogo, SabatMark } from './SabatLogo';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleContext';

/** Airbnb-like multi-column footer (grey band). */
export function Footer() {
  const { user, isHostMode } = useAuth();
  const { m } = useI18n();
  /** Capability (published host) — not UI mode. */
  const canHost = Boolean(user?.is_host);

  return (
    <footer className="site-footer">
      <div className="site-footer__grid">
        <div className="site-footer__brand">
          <SabatLogo to={isHostMode ? '/host/today' : '/'} variant="full" className="site-footer__logo" />
          <p>{m.footer.aboutBody}</p>
        </div>
        <div>
          <h4>{m.footer.support}</h4>
          <ul>
            <li>
              <Link to="/help">{m.footer.help}</Link>
            </li>
            <li>
              <Link to="/account-settings/personal-info">{m.footer.trust}</Link>
            </li>
            <li>
              <Link to="/profile">{m.nav.profile}</Link>
            </li>
          </ul>
        </div>
        <div>
          <h4>{m.footer.host}</h4>
          <ul>
            {!canHost && (
              <li>
                <Link to="/host/become">{m.nav.becomeHost}</Link>
              </li>
            )}
            {canHost && (
              <>
                <li>
                  <Link to="/host/listings">{m.nav.myListings}</Link>
                </li>
                <li>
                  <Link to="/host/reservations">{m.nav.reservations}</Link>
                </li>
              </>
            )}
            <li>
              <Link to="/host/become">{m.nav.listPlace}</Link>
            </li>
          </ul>
        </div>
        <div>
          <h4>{m.footer.explore}</h4>
          <ul>
            <li>
              <Link to="/search?offering_type=home">{m.nav.destinations}</Link>
            </li>
            <li>
              <Link to="/search?offering_type=experience">{m.nav.experiences}</Link>
            </li>
            <li>
              <Link to="/search?offering_type=service">{m.nav.services}</Link>
            </li>
            <li>
              <Link to="/wishlist">{m.nav.wishlists}</Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="site-footer__bottom">
        <span className="site-footer__bottom-mark">
          <SabatMark size={18} />
          {m.footer.rights}
        </span>
        <span>{m.brand.tagline}</span>
      </div>
    </footer>
  );
}
