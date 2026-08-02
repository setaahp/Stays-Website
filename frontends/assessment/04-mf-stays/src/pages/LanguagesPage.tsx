import { Link } from 'react-router-dom';
import { LanguagesPanel } from '../components/LanguagesPanel';
import { useI18n } from '../i18n/LocaleContext';

export function LanguagesPage() {
  const { m } = useI18n();

  return (
    <div className="container page languages-page">
      <LanguagesPanel />
      <p className="languages-page__foot">
        <Link to="/account-settings/languages" className="btn btn-outline">
          {m.settings.title}
        </Link>
        {' · '}
        <Link to="/" className="btn btn-outline">
          {m.placeholder.backHome}
        </Link>
      </p>
    </div>
  );
}
