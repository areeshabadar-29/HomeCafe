import { Navigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';

// Wrap a route element: <ProtectedRoute roles={['CAFE_OWNER']}><Page /></ProtectedRoute>
// `roles` omitted = any authenticated user is allowed.
function ProtectedRoute({ children, roles }) {
  const { user, isAuthenticated, initializing } = useAuth();

  if (initializing) {
    return null; // or a spinner component once one exists
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default ProtectedRoute;
