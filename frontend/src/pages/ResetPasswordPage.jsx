import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import authApi from '../api/auth.api';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';

function ResetPasswordPage() {
  const { lang, t } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!token.trim() || token.trim().length < 16) {
      setError(t('resetTokenMissingError'));
      return;
    }
    if (newPassword.length < 8) {
      setError(t('resetTooShortError'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('resetMismatchError'));
      return;
    }

    setSubmitting(true);
    try {
      await authApi.resetPassword({ token: token.trim(), newPassword });
      setDone(true);
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container auth-page">
      <div className="auth-card">
        <h1>{t('resetTitle')}</h1>
        <p className="muted-copy">{t('resetSub')}</p>

        {done ? (
          <div className="auth-reset-notice">
            <h2 className="auth-reset-notice__title">{t('resetSuccessTitle')}</h2>
            <p className="muted-copy">{t('resetSuccessBody')}</p>
            <Link to="/login" className="btn-primary-link btn-full">
              {t('resetGoLogin')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {!initialToken && (
              <>
                <label htmlFor="reset-token">{t('resetTokenLabel')}</label>
                <input
                  id="reset-token"
                  name="token"
                  type="text"
                  placeholder="Paste your reset code"
                  value={token}
                  onChange={(e) => {
                    setToken(e.target.value);
                    if (error) setError('');
                  }}
                />
              </>
            )}

            <label htmlFor="new-password">{t('resetNewPasswordLabel')}</label>
            <input
              id="new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (error) setError('');
              }}
            />

            <label htmlFor="confirm-password">{t('resetConfirmPasswordLabel')}</label>
            <input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError('');
              }}
            />

            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}

            <button type="submit" disabled={submitting} className="btn-full">
              {submitting ? t('resetBusy') : t('resetSubmit')}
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

export default ResetPasswordPage;
