import { Link } from 'react-router-dom';
import { hasAuthSession } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

/** Shown on wizard photo steps when the user must sign in before /media/sign works. */
export function WizardUploadAuthNotice() {
  const { user, loading } = useAuth();

  if (loading || user || hasAuthSession()) return null;

  return (
    <div
      role="alert"
      className="wizard-upload-auth-notice"
      style={{
        margin: '0 0 16px',
        padding: '12px 16px',
        borderRadius: 12,
        background: '#FFF8E6',
        border: '1px solid #F5D90A',
        color: '#222',
        fontSize: 14,
        lineHeight: 1.6,
      }}
    >
      برای آپلود عکس باید وارد حساب کاربری شوید.{' '}
      <Link to="/login" style={{ color: '#004CC4', fontWeight: 600 }}>
        ورود به حساب
      </Link>
    </div>
  );
}
