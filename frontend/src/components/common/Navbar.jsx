import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useCafe from '../../hooks/useCafe';
import useCart from '../../hooks/useCart';
import notificationApi from '../../api/notification.api';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useOwnerSidebar } from '../../context/OwnerSidebarContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';

function TopbarIcon({ name }) {
  const props = {
    width: 15,
    height: 15,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    style: { flexShrink: 0 },
  };

  switch (name) {
    case 'kitchens':
      return (
        <svg {...props}>
          <path d="M3 10h18" />
          <path d="M5 10v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
          <path d="M4 10l2-5h12l2 5" />
        </svg>
      );
    case 'cart':
      return (
        <svg {...props}>
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case 'orders':
      return (
        <svg {...props}>
          <path d="M4 2h16v20l-3-2-2.5 2L12 20l-2.5 2L7 20l-3 2V2z" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <line x1="8" y1="12" x2="14" y2="12" />
        </svg>
      );
    case 'addresses':
      return (
        <svg {...props}>
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      );
    case 'deliveries':
      return (
        <svg {...props}>
          <rect x="1" y="3" width="15" height="13" rx="2" />
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      );
    case 'myKitchen':
      return (
        <svg {...props}>
          <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" />
          <line x1="6" y1="17" x2="18" y2="17" />
        </svg>
      );
    case 'globe':
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
  }
}

function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { hasCafe } = useCafe();
  const { itemCount } = useCart();
  const { theme, toggleTheme } = useTheme();
  const { toggleLang, t } = useLanguage();
  const { mobileOpen, toggleMobile } = useOwnerSidebar();
  const { unreadChatCount } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const [notifOpen, setNotifOpen] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifWrapRef = useRef(null);

  useEffect(() => {
    setNotifOpen(false);
    setNavMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notifOpen) return undefined;
    function handlePointerDown(e) {
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setNotifOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isDriver = user?.role === 'DRIVER';
  const isOwnerWorkspace =
    isAuthenticated && hasCafe && location.pathname.startsWith('/owner');

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const data = await notificationApi.listNotifications(15);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Non-fatal
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchNotifications();
    if (!isAuthenticated) return undefined;
    const timer = setInterval(fetchNotifications, 15000);
    return () => clearInterval(timer);
  }, [isAuthenticated, fetchNotifications]);

  async function handleMarkAllRead() {
    try {
      await notificationApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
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
            {t('appName')}
          </Link>
        </div>

        <nav
          id="primary-nav-links"
          className={`topbar__nav ${navMenuOpen ? 'topbar__nav--open' : ''}`}
          aria-label="Main navigation"
        >
          <NavLink to="/browse" className="topbar__link">
            <TopbarIcon name="kitchens" /> <span>{t('navKitchens')}</span>
          </NavLink>
          <NavLink to="/cart" className="topbar__link">
            <TopbarIcon name="cart" /> <span>{t('navCart')}{itemCount > 0 ? ` (${itemCount})` : ''}</span>
          </NavLink>
          {isAuthenticated && (
            <>
              <NavLink to="/orders" className="topbar__link">
                <TopbarIcon name="orders" /> <span>{t('navOrders')}</span>
                {!hasCafe && !isDriver && unreadChatCount > 0 && (
                  <span className="topbar-badge tabular-nums" style={{ marginLeft: '5px' }}>
                    {unreadChatCount}
                  </span>
                )}
              </NavLink>
              <NavLink to="/addresses" className="topbar__link">
                <TopbarIcon name="addresses" /> <span>{t('navAddresses')}</span>
              </NavLink>
            </>
          )}
          {isAuthenticated && isDriver && (
            <NavLink to="/driver" className="topbar__link">
              <TopbarIcon name="deliveries" /> <span>{t('navDeliveries')}</span>
              {unreadChatCount > 0 && (
                <span className="topbar-badge tabular-nums" style={{ marginLeft: '5px' }}>
                  {unreadChatCount}
                </span>
              )}
            </NavLink>
          )}
          {isAuthenticated && hasCafe && (
            <NavLink
              to="/owner/orders"
              className={() =>
                `topbar__link ${location.pathname.startsWith('/owner') ? 'active' : ''}`
              }
            >
              <TopbarIcon name="myKitchen" /> <span>{t('navMyKitchen')}</span>
              {unreadChatCount > 0 && (
                <span className="topbar-badge tabular-nums" style={{ marginLeft: '5px' }}>
                  {unreadChatCount}
                </span>
              )}
            </NavLink>
          )}
          {isSuperAdmin && (
            <NavLink to="/admin" className="topbar__link">
              {t('navAdmin')}
            </NavLink>
          )}
          <NavLink to="/feedback" className="topbar__link">
            {t('navFeedback')}
          </NavLink>
        </nav>

        <div className="topbar__action">
          <button
            type="button"
            onClick={toggleLang}
            className="topbar__theme-btn topbar__lang-btn"
            aria-label={t('langToggleAria')}
            title={t('langToggleAria')}
          >
            <TopbarIcon name="globe" />
            <span>{t('langToggleLabel')}</span>
          </button>

          {isAuthenticated && (
            <div className="topbar-notif-wrap" ref={notifWrapRef}>
              <button
                type="button"
                className="topbar__theme-btn"
                aria-label={t('navNotifications')}
                aria-expanded={notifOpen}
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) fetchNotifications();
                }}
              >
                <span>{t('navAlerts')}</span>
                {unreadCount > 0 && (
                  <span className="topbar-badge tabular-nums">{unreadCount}</span>
                )}
              </button>
              {notifOpen && (
                <div className="notif-dropdown" role="region" aria-label={t('navNotifications')}>
                  <div className="notif-dropdown__head">
                    <strong>{t('navNotifications')}</strong>
                    <div className="notif-dropdown__head-actions">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={handleMarkAllRead}
                        >
                          {t('navMarkAllRead')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="notif-dropdown__close"
                        aria-label={t('dismiss')}
                        title={t('dismiss')}
                        onClick={() => setNotifOpen(false)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="cafe-card__meta" style={{ margin: '8px 0 0' }}>
                      {t('navNoNotifications')}
                    </p>
                  ) : (
                    <ul className="notif-dropdown__list">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className={`notif-dropdown__item ${
                            n.isRead ? '' : 'notif-dropdown__item--unread'
                          }`}
                        >
                          <strong>{n.title}</strong>
                          <span>{n.message}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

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
                <span>{t('themeLight')}</span>
              </>
            ) : (
              <>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
                <span>{t('themeDark')}</span>
              </>
            )}
          </button>

          {!isAuthenticated ? (
            <Link to="/login" className="topbar__cta">
              {t('navSignIn')}
            </Link>
          ) : (
            <>
              {!hasCafe && !isSuperAdmin && !isDriver && (
                <Link to="/cafe/create" className="topbar__cta">
                  {t('navOpenKitchen')}
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="topbar__cta topbar__cta--ghost"
              >
                {t('navLogOut')}
              </button>
            </>
          )}

          <button
            type="button"
            className="topbar__mobile-toggle"
            aria-label={navMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={navMenuOpen}
            aria-controls="primary-nav-links"
            onClick={() => setNavMenuOpen((v) => !v)}
          >
            {navMenuOpen ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
