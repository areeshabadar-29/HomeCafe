import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'CUSTOMER',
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
        <h1>Create your account</h1>
        <p className="muted-copy">Choose how you want to use HomeCafe today.</p>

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

          <label htmlFor="phone">Phone (optional)</label>
          <input id="phone" name="phone" value={form.phone} onChange={handleChange} />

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
