import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useCafe from '../../hooks/useCafe';
import useCart from '../../hooks/useCart';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useOwnerSidebar } from '../../context/OwnerSidebarContext.jsx';

function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { hasCafe } = useCafe();
  const { itemCount } = useCart();
  const { theme, toggleTheme } = useTheme();
  const { mobileOpen, toggleMobile } = useOwnerSidebar();
  const navigate = useNavigate();
  const location = useLocation();

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isOwnerWorkspace =
    isAuthenticated && hasCafe && location.pathname.startsWith('/owner');

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <header className="topbar">
      <div className="topbar__inner container">
        <div className="topbar__left">
          {isOwnerWorkspace && (
            <button
              type="button"
              className="topbar__hamburger"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              aria-controls="owner-sidebar-nav"
              onClick={toggleMobile}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          )}
          <Link to="/" className="topbar__brand">
            HomeCafe
          </Link>
        </div>

        <nav className="topbar__nav" aria-label="Main navigation">
          <NavLink to="/browse" className="topbar__link">
            Kitchens
          </NavLink>
          <NavLink to="/cart" className="topbar__link">
            Tiffin{itemCount > 0 ? ` (${itemCount})` : ''}
          </NavLink>
          {isAuthenticated && (
            <>
              <NavLink to="/orders" className="topbar__link">
                Orders
              </NavLink>
              <NavLink to="/addresses" className="topbar__link">
                Addresses
              </NavLink>
            </>
          )}
          {isAuthenticated && hasCafe && (
            <NavLink
              to="/owner/orders"
              className={() =>
                `topbar__link ${location.pathname.startsWith('/owner') ? 'active' : ''}`
              }
            >
              Owner Rail
            </NavLink>
          )}
          {isSuperAdmin && (
            <NavLink to="/admin" className="topbar__link">
              Admin
            </NavLink>
          )}
          <NavLink to="/feedback" className="topbar__link">
            Feedback
          </NavLink>
        </nav>

        <div className="topbar__action">
          <button
            type="button"
            onClick={toggleTheme}
            className="topbar__theme-btn"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
                <span>Light</span>
              </>
            ) : (
              <>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
                <span>Dark</span>
              </>
            )}
          </button>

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
