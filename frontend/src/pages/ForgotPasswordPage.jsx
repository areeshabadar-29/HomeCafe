import { useState } from 'react';
import { Link } from 'react-router-dom';
import authApi from '../api/auth.api';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function ForgotPasswordPage() {
  const { lang, t } = useLanguage();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  function validateEmail(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed || !EMAIL_PATTERN.test(trimmed)) {
      return t('invalidEmailError');
    }
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const errMsg = validateEmail(email);
    if (errMsg) {
      setEmailError(errMsg);
      return;
    }

    setSubmitting(true);
    try {
      const data = await authApi.forgotPassword({ email: email.trim() });
      setResult(data);
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container auth-page">
      <div className="auth-card">
        <h1>{t('forgotTitle')}</h1>
        <p className="muted-copy">{t('forgotSub')}</p>

        {result ? (
          <div className="auth-reset-notice">
            <h2 className="auth-reset-notice__title">{t('forgotSentTitle')}</h2>
            <p className="muted-copy">{t('forgotSentBody')}</p>
            <div className="auth-dev-reset-box">
              <span className="auth-dev-reset-box__label">
                In local development, check your backend server terminal for the reset link/token.
              </span>
              <Link to="/reset-password" className="btn-primary-link btn-full">
                {t('forgotOpenReset')}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="forgot-email">{t('emailLabel')}</label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              className={emailError ? 'input-invalid' : undefined}
              aria-invalid={Boolean(emailError)}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError('');
                if (error) setError('');
              }}
              onBlur={() => {
                if (email.trim()) setEmailError(validateEmail(email));
              }}
            />
            {emailError && (
              <p role="alert" className="field-inline-error">
                {emailError}
              </p>
            )}

            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}

            <button type="submit" disabled={submitting} className="btn-full">
              {submitting ? t('forgotBusy') : t('forgotSubmit')}
            </button>
          </form>
        )}

        <div className="auth-card__footer">
          <p>
            <Link to="/login">{t('forgotBackLogin')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
