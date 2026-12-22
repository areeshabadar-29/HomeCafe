import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import { EMAIL_HTML_PATTERN, BOUNDS, validateEmailAddress } from '../utils/validation';

function LoginPage() {
  const { login } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const explicitRedirect = location.state?.from;

  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validateEmailValue(value) {
    if (!validateEmailAddress(value)) {
      return t('invalidEmailError');
    }
    return '';
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (error) setError('');
  }

  function handleEmailBlur() {
    if (!form.email.trim()) return;
    setFieldErrors((prev) => ({ ...prev, email: validateEmailValue(form.email) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const emailErr = validateEmailValue(form.email);
    const passwordErr = form.password ? '' : t('passwordRequiredError');
    if (emailErr || passwordErr) {
      setFieldErrors({ email: emailErr, password: passwordErr });
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({
        email: form.email.trim(),
        password: form.password,
      });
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

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="email">{t('emailLabel')}</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            pattern={EMAIL_HTML_PATTERN}
            maxLength={BOUNDS.EMAIL_MAX}
            placeholder="name@example.com"
            className={fieldErrors.email ? 'input-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.email)}
            value={form.email}
            onChange={handleChange}
            onBlur={handleEmailBlur}
          />
          {fieldErrors.email && (
            <p role="alert" className="field-inline-error">
              {fieldErrors.email}
            </p>
          )}

          <div className="auth-label-row">
            <label htmlFor="password">{t('passwordLabel')}</label>
            <Link to="/forgot-password" className="auth-forgot-link">
              {t('loginForgotLink')}
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            minLength={1}
            maxLength={BOUNDS.PASSWORD_MAX}
            className={fieldErrors.password ? 'input-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.password)}
            value={form.password}
            onChange={handleChange}
          />
          {fieldErrors.password && (
            <p role="alert" className="field-inline-error">
              {fieldErrors.password}
            </p>
          )}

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
