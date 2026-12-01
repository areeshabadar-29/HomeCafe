import { Link, NavLink, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useCafe from '../../hooks/useCafe';
import useCart from '../../hooks/useCart';

function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { hasCafe } = useCafe();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <header className="topbar">
      <div className="topbar__inner container">
        <Link to="/" className="topbar__brand">
          HomeCafe
        </Link>

        <nav className="topbar__nav" aria-label="Main navigation">
          <NavLink to="/browse" className="topbar__link">
            Kitchens
          </NavLink>
          <NavLink to="/cart" className="topbar__link">
            Tiffin{itemCount > 0 ? ` (${itemCount})` : ''}
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/orders" className="topbar__link">
              Orders
            </NavLink>
          )}
          {isAuthenticated && hasCafe && (
            <NavLink to="/cafe/dashboard" className="topbar__link">
              Owner Rail
            </NavLink>
          )}
          {isSuperAdmin && (
            <NavLink to="/admin" className="topbar__link">
              Admin
            </NavLink>
          )}
        </nav>

        <div className="topbar__action">
          {!isAuthenticated ? (
            <Link to="/login" className="topbar__cta">
              Sign in
            </Link>
          ) : !hasCafe && !isSuperAdmin ? (
            <Link to="/cafe/create" className="topbar__cta">
              Open a café
            </Link>
          ) : (
            <button type="button" onClick={handleLogout} className="topbar__cta topbar__cta--ghost">
              Log out
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
