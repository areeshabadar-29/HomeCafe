import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import useCafe from '../hooks/useCafe';
import useCart from '../hooks/useCart';

function HomePage() {
  const { user, isAuthenticated, initializing, logout } = useAuth();
  const { hasCafe } = useCafe();
  const { itemCount } = useCart();

  return (
    <div className="container" style={{ paddingTop: '3rem' }}>
      <h1>HomeCafe</h1>
      <p>Homemade food, cooked by people near you.</p>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <Link to="/browse">
          <button>Browse cafés &amp; dishes</button>
        </Link>
        <Link to="/cart">
          <button className="button--secondary">Cart{itemCount > 0 ? ` (${itemCount})` : ''}</button>
        </Link>
        {isAuthenticated && (
          <Link to="/orders">
            <button className="button--secondary">Your orders</button>
          </Link>
        )}
      </div>

      {initializing ? (
        <p style={{ marginTop: '1.5rem' }}>Checking session…</p>
      ) : isAuthenticated ? (
        <div style={{ marginTop: '1.5rem' }}>
          <p>
            Logged in as <strong>{user.name}</strong> ({user.email}) — role: {user.role}
          </p>

          <p>
            {hasCafe ? (
              <Link to="/cafe/dashboard">Go to your café dashboard</Link>
            ) : (
              <Link to="/cafe/create">Open your own café</Link>
            )}
          </p>

          <button onClick={logout} className="button--secondary">
            Log out
          </button>
        </div>
      ) : (
        <p style={{ marginTop: '1.5rem' }}>
          <Link to="/login">Log in</Link> or <Link to="/register">create an account</Link> to order
          and to open your own café.
        </p>
      )}
    </div>
  );
}

export default HomePage;
