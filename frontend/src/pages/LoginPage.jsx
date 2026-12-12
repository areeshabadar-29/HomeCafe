import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';

function LoginPage() {
  const { login } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const explicitRedirect = location.state?.from;

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login(form);
      if (explicitRedirect) {
        navigate(explicitRedirect, { replace: true });
      } else if (loggedInUser.role === 'SUPER_ADMIN') {
        navigate('/admin', { replace: true });
      } else if (loggedInUser.role === 'CAFE_OWNER') {
        navigate('/owner/orders', { replace: true });
      } else if (loggedInUser.role === 'DRIVER') {
        navigate('/driver', { replace: true });
      } else {
        navigate('/browse', { replace: true });
      }
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container auth-page">
      <div className="auth-card">
        <h1>{t('loginTitle')}</h1>
        <p className="muted-copy">{t('loginSub')}</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">{t('emailLabel')}</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            value={form.email}
            onChange={handleChange}
          />

          <label htmlFor="password">{t('passwordLabel')}</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            value={form.password}
            onChange={handleChange}
          />

          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className="btn-full">
            {submitting ? t('loginBusy') : t('loginButton')}
          </button>
        </form>

        <div className="auth-card__footer">
          <p>
            {t('loginNewHere')} <Link to="/register">{t('loginCreateAccount')}</Link> ·{' '}
            <Link to="/driver/signup">{t('loginDriveWithUs')}</Link>
          </p>
          <p>
            <Link to="/admin">{t('loginAdminLink')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
