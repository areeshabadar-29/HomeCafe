import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

function LoginPage() {
  const { login } = useAuth();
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
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container auth-page">
      <div className="auth-card">
        <h1>Sign in to HomeCafe</h1>
        <p className="muted-copy">Order from nearby home kitchens or manage your own café.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            value={form.email}
            onChange={handleChange}
          />

          <label htmlFor="password">Password</label>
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
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="auth-card__footer">
          <p>
            New to HomeCafe? <Link to="/register">Create an account</Link> ·{' '}
            <Link to="/driver/signup">Drive with us</Link>
          </p>
          <p>
            Platform operator? <Link to="/admin">Super Admin Console</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
