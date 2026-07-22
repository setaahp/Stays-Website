import { Link } from 'react-router-dom';
import { SabatLogo, SabatMark } from './SabatLogo';
import { useAuth } from '../context/AuthContext';
import { fa } from '../i18n/fa';

export function Footer() {
  const { user } = useAuth();
  const isHost = Boolean(user?.is_host);

  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div className="site-footer__brand">
          <SabatLogo to="/" variant="full" className="site-footer__logo" />
          <p>{fa.footer.aboutBody}</p>
        </div>
        <div>
          <h4>{fa.footer.explore}</h4>
          <ul>
            <li>
              <Link to="/search?offering_type=home">{fa.nav.destinations}</Link>
            </li>
            <li>
              <Link to="/search?offering_type=experience">{fa.nav.experiences}</Link>
            </li>
            <li>
              <Link to="/search?offering_type=service">{fa.nav.services}</Link>
            </li>
            <li>
              <Link to="/wishlist">{fa.nav.wishlists}</Link>
            </li>
          </ul>
        </div>
        <div>
          <h4>{fa.footer.host}</h4>
          <ul>
            {!isHost && (
              <li>
                <Link to="/host/new-listing?demo=1">{fa.nav.becomeHost}</Link>
              </li>
            )}
            {isHost && (
              <>
                <li>
                  <Link to="/host/listings">{fa.nav.myListings}</Link>
                </li>
                <li>
                  <Link to="/host/reservations">{fa.nav.reservations}</Link>
                </li>
                <li>
                  <Link to="/host/new-listing?demo=1">{fa.nav.listPlace}</Link>
                </li>
              </>
            )}
          </ul>
        </div>
        <div>
          <h4>{fa.footer.support}</h4>
          <ul>
            <li>
              <Link to="/help">{fa.footer.help}</Link>
            </li>
            <li>
              <Link to="/account/settings">{fa.footer.trust}</Link>
            </li>
            <li>
              <Link to="/profile">{fa.nav.profile}</Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="container site-footer__bottom">
        <span className="site-footer__bottom-mark">
          <SabatMark size={22} />
        </span>
        <span>{fa.footer.rights}</span>
        <span>{fa.brand.tagline}</span>
      </div>
    </footer>
  );
}
