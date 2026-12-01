import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';

function ProtectedRoute({ children, roles }) {
  const { user, isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <p className="container" style={{ paddingTop: '2rem' }}>Checking session…</p>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default ProtectedRoute;
