import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

const VEHICLE_OPTIONS = [
  { value: 'BIKE', label: 'Motorbike' },
  { value: 'SCOOTER', label: 'Scooter' },
  { value: 'BICYCLE', label: 'Bicycle' },
  { value: 'CAR', label: 'Car' },
  { value: 'VAN', label: 'Van' },
];

function RegisterPage({ defaultRole = 'CUSTOMER' }) {
  const { register } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: defaultRole,
    vehicleType: 'BIKE',
    plateNumber: '',
  });
  const [emailError, setEmailError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validateEmail(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed || !EMAIL_PATTERN.test(trimmed)) {
      return t('invalidEmailError');
    }
    return '';
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === 'email' && emailError) {
      setEmailError('');
    }
    if (error) setError('');
  }

  function handleEmailBlur() {
    if (!form.email.trim()) return;
    setEmailError(validateEmail(form.email));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const nextEmailErr = validateEmail(form.email);
    if (nextEmailErr) {
      setEmailError(nextEmailErr);
      return;
    }

    if (form.password.length < 8) {
      setError(t('resetTooShortError'));
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        ...form,
        email: form.email.trim(),
      });
      if (user.role === 'CAFE_OWNER') {
        navigate('/cafe/create', { replace: true });
      } else if (user.role === 'DRIVER') {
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
        <h1>{form.role === 'DRIVER' ? t('registerDriverTitle') : t('registerTitle')}</h1>
        <p className="muted-copy">
          {form.role === 'DRIVER' ? t('registerDriverSub') : t('registerSub')}
        </p>

        <div className="segmented-tabs" role="group" aria-label="Account role">
          <button
            type="button"
            className={`segmented-tab ${form.role === 'CUSTOMER' ? 'segmented-tab--active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, role: 'CUSTOMER' }))}
          >
            {t('roleCustomer')}
          </button>
          <button
            type="button"
            className={`segmented-tab ${form.role === 'CAFE_OWNER' ? 'segmented-tab--active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, role: 'CAFE_OWNER' }))}
          >
            {t('roleOwner')}
          </button>
          <button
            type="button"
            className={`segmented-tab ${form.role === 'DRIVER' ? 'segmented-tab--active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, role: 'DRIVER' }))}
          >
            {t('roleDriver')}
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="name">{t('fullNameLabel')}</label>
          <input id="name" name="name" required value={form.name} onChange={handleChange} />

          <label htmlFor="email">{t('emailLabel')}</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            className={emailError ? 'input-invalid' : undefined}
            aria-invalid={Boolean(emailError)}
            required
            value={form.email}
            onChange={handleChange}
            onBlur={handleEmailBlur}
          />
          {emailError && (
            <p role="alert" className="field-inline-error">
              {emailError}
            </p>
          )}

          <label htmlFor="password">{t('passwordMinLabel')}</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={handleChange}
          />

          <label htmlFor="phone">
            {t('phoneLabel')} {form.role === 'DRIVER' ? t('phoneDriverHint') : t('phoneOptionalHint')}
          </label>
          <input
            id="phone"
            name="phone"
            required={form.role === 'DRIVER'}
            placeholder="03XX-XXXXXXX"
            value={form.phone}
            onChange={handleChange}
          />

          {form.role === 'DRIVER' && (
            <>
              <label htmlFor="vehicleType">{t('vehicleTypeLabel')}</label>
              <select
                id="vehicleType"
                name="vehicleType"
                value={form.vehicleType}
                onChange={handleChange}
              >
                {VEHICLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <label htmlFor="plateNumber">{t('plateNumberLabel')}</label>
              <input
                id="plateNumber"
                name="plateNumber"
                required
                placeholder="e.g. LEB-4821"
                value={form.plateNumber}
                onChange={handleChange}
              />
            </>
          )}

          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className="btn-full">
            {submitting
              ? t('registerBusy')
              : form.role === 'CAFE_OWNER'
                ? t('registerSubmitOwner')
                : form.role === 'DRIVER'
                  ? t('registerSubmitDriver')
                  : t('registerSubmitCustomer')}
          </button>
        </form>

        <div className="auth-card__footer">
          <p>
            {t('registerHaveAccount')} <Link to="/login">{t('loginButton')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;
