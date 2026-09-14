import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '../../i18n/LocaleContext';
import { isWizardRoute } from './wizardRoutes';

/** Force Persian locale on wizard routes — incomplete EN copy must not appear in production wizards. */
export function WizardLocaleLock() {
  const { pathname } = useLocation();
  const { locale, setLocale } = useI18n();
  const locked = isWizardRoute(pathname);

  useEffect(() => {
    if (locked && locale !== 'fa') setLocale('fa');
  }, [locked, locale, setLocale]);

  return null;
}
