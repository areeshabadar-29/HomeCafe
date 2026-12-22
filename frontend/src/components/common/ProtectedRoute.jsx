import { Link, Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';

function ProtectedRoute({ children, roles }) {
  const { user, isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <p className="container" style={{ paddingTop: '2rem' }}>
        Checking session…
      </p>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container storefront" style={{ maxWidth: 560, paddingTop: '2.5rem' }}>
        <div className="state-panel state-panel--error" role="alert">
          <p className="cafe-card__meta" style={{ margin: '0 0 6px', fontWeight: 700 }}>
            403 · Access Restricted
          </p>
          <h3>You do not have permission to view this page</h3>
          <p>
            Your account role (<strong>{user.role}</strong>) cannot open this section. Return to
            your workspace or sign in with an authorized account.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/" className="btn-primary">
              Go to Home
            </Link>
            <Link to="/browse" className="button--secondary">
              Browse Kitchens
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
