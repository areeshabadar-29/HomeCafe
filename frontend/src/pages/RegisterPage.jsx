import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

const VEHICLE_OPTIONS = [
  { value: 'BIKE', label: 'Motorbike' },
  { value: 'SCOOTER', label: 'Scooter' },
  { value: 'BICYCLE', label: 'Bicycle' },
  { value: 'CAR', label: 'Car' },
  { value: 'VAN', label: 'Van' },
];

function RegisterPage({ defaultRole = 'CUSTOMER' }) {
  const { register } = useAuth();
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
      const user = await register(form);
      if (user.role === 'CAFE_OWNER') {
        navigate('/cafe/create', { replace: true });
      } else if (user.role === 'DRIVER') {
        navigate('/driver', { replace: true });
      } else {
        navigate('/browse', { replace: true });
      }
    } catch (err) {
      const details = err.response?.data?.details;
      setError(details?.[0]?.message || err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container auth-page">
      <div className="auth-card">
        <h1>{form.role === 'DRIVER' ? 'Sign up as a driver' : 'Create your account'}</h1>
        <p className="muted-copy">
          {form.role === 'DRIVER'
            ? 'Deliver fresh home-cooked meals in your neighborhood. Accounts activate once approved.'
            : 'Choose how you want to use HomeCafe today.'}
        </p>

        <div className="segmented-tabs" role="group" aria-label="Account role">
          <button
            type="button"
            className={`segmented-tab ${form.role === 'CUSTOMER' ? 'segmented-tab--active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, role: 'CUSTOMER' }))}
          >
            Customer
          </button>
          <button
            type="button"
            className={`segmented-tab ${form.role === 'CAFE_OWNER' ? 'segmented-tab--active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, role: 'CAFE_OWNER' }))}
          >
            Home Café Owner
          </button>
          <button
            type="button"
            className={`segmented-tab ${form.role === 'DRIVER' ? 'segmented-tab--active' : ''}`}
            onClick={() => setForm((p) => ({ ...p, role: 'DRIVER' }))}
          >
            Driver
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="name">Full name</label>
          <input id="name" name="name" required value={form.name} onChange={handleChange} />

          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            value={form.email}
            onChange={handleChange}
          />

          <label htmlFor="password">Password (min 8 characters)</label>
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
            Phone {form.role === 'DRIVER' ? '(recommended for delivery calls)' : '(optional)'}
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
              <label htmlFor="vehicleType">Vehicle type</label>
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

              <label htmlFor="plateNumber">Vehicle plate number</label>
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
              ? 'Creating account…'
              : form.role === 'CAFE_OWNER'
                ? 'Continue to open your café'
                : form.role === 'DRIVER'
                  ? 'Create driver account'
                  : 'Create customer account'}
          </button>
        </form>

        <div className="auth-card__footer">
          <p>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;
