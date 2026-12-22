import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import {
  EMAIL_HTML_PATTERN,
  PHONE_HTML_PATTERN,
  PLATE_REGEX,
  PLATE_HTML_PATTERN,
  BOUNDS,
  validateEmailAddress,
  validatePhoneNumber,
} from '../utils/validation';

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
  const [fieldErrors, setFieldErrors] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    plateNumber: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validateField(fieldName, value, role = form.role) {
    const trimmed = String(value || '').trim();
    if (fieldName === 'name') {
      if (trimmed.length < BOUNDS.NAME_MIN || trimmed.length > BOUNDS.NAME_MAX) {
        return `Name must be between ${BOUNDS.NAME_MIN} and ${BOUNDS.NAME_MAX} characters.`;
      }
      return '';
    }
    if (fieldName === 'email') {
      return validateEmailAddress(trimmed) ? '' : t('invalidEmailError');
    }
    if (fieldName === 'password') {
      if (value.length < BOUNDS.PASSWORD_MIN) {
        return t('resetTooShortError');
      }
      if (value.length > BOUNDS.PASSWORD_MAX) {
        return `Password must be at most ${BOUNDS.PASSWORD_MAX} characters.`;
      }
      return '';
    }
    if (fieldName === 'phone') {
      const isDriver = role === 'DRIVER';
      if (!validatePhoneNumber(trimmed, { required: isDriver })) {
        return 'Enter a valid phone number (e.g. 0300-1234567 or +92 300 1234567).';
      }
      return '';
    }
    if (fieldName === 'plateNumber' && role === 'DRIVER') {
      if (!PLATE_REGEX.test(trimmed)) {
        return 'Enter a valid vehicle plate number (e.g. LEB-4821).';
      }
      return '';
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

  function handleFieldBlur(fieldName) {
    if (!form[fieldName] && fieldName !== 'email') return;
    setFieldErrors((prev) => ({
      ...prev,
      [fieldName]: validateField(fieldName, form[fieldName]),
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const nextErrors = {
      name: validateField('name', form.name),
      email: validateField('email', form.email),
      password: validateField('password', form.password),
      phone: validateField('phone', form.phone),
      plateNumber: validateField('plateNumber', form.plateNumber),
    };
    setFieldErrors(nextErrors);

    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        plateNumber: form.plateNumber.trim(),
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
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            minLength={BOUNDS.NAME_MIN}
            maxLength={BOUNDS.NAME_MAX}
            className={fieldErrors.name ? 'input-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.name)}
            value={form.name}
            onChange={handleChange}
            onBlur={() => handleFieldBlur('name')}
          />
          {fieldErrors.name && (
            <p role="alert" className="field-inline-error">
              {fieldErrors.name}
            </p>
          )}

          <label htmlFor="email">{t('emailLabel')}</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            pattern={EMAIL_HTML_PATTERN}
            maxLength={BOUNDS.EMAIL_MAX}
            className={fieldErrors.email ? 'input-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.email)}
            required
            value={form.email}
            onChange={handleChange}
            onBlur={() => handleFieldBlur('email')}
          />
          {fieldErrors.email && (
            <p role="alert" className="field-inline-error">
              {fieldErrors.email}
            </p>
          )}

          <label htmlFor="password">{t('passwordMinLabel')}</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={BOUNDS.PASSWORD_MIN}
            maxLength={BOUNDS.PASSWORD_MAX}
            className={fieldErrors.password ? 'input-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.password)}
            value={form.password}
            onChange={handleChange}
            onBlur={() => handleFieldBlur('password')}
          />
          {fieldErrors.password && (
            <p role="alert" className="field-inline-error">
              {fieldErrors.password}
            </p>
          )}

          <label htmlFor="phone">
            {t('phoneLabel')} {form.role === 'DRIVER' ? t('phoneDriverHint') : t('phoneOptionalHint')}
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required={form.role === 'DRIVER'}
            pattern={PHONE_HTML_PATTERN}
            minLength={BOUNDS.PHONE_MIN}
            maxLength={BOUNDS.PHONE_MAX}
            placeholder="03XX-XXXXXXX"
            className={fieldErrors.phone ? 'input-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.phone)}
            value={form.phone}
            onChange={handleChange}
            onBlur={() => handleFieldBlur('phone')}
          />
          {fieldErrors.phone && (
            <p role="alert" className="field-inline-error">
              {fieldErrors.phone}
            </p>
          )}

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
                type="text"
                required
                minLength={3}
                maxLength={20}
                pattern={PLATE_HTML_PATTERN}
                placeholder="e.g. LEB-4821"
                className={fieldErrors.plateNumber ? 'input-invalid' : undefined}
                aria-invalid={Boolean(fieldErrors.plateNumber)}
                value={form.plateNumber}
                onChange={handleChange}
                onBlur={() => handleFieldBlur('plateNumber')}
              />
              {fieldErrors.plateNumber && (
                <p role="alert" className="field-inline-error">
                  {fieldErrors.plateNumber}
                </p>
              )}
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
