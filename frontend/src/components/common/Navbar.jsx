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
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifWrapRef = useRef(null);

  useEffect(() => {
    setNotifOpen(false);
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
            {t('appName')}
          </Link>
        </div>

        <nav className="topbar__nav" aria-label="Main navigation">
          <NavLink to="/browse" className="topbar__link">
            <span aria-hidden="true">🍲</span> {t('navKitchens')}
          </NavLink>
          <NavLink to="/cart" className="topbar__link">
            <span aria-hidden="true">🛍️</span> {t('navCart')}{itemCount > 0 ? ` (${itemCount})` : ''}
          </NavLink>
          {isAuthenticated && (
            <>
              <NavLink to="/orders" className="topbar__link">
                <span aria-hidden="true">🧾</span> {t('navOrders')}
                {!hasCafe && !isDriver && unreadChatCount > 0 && (
                  <span className="topbar-badge tabular-nums" style={{ marginLeft: '5px' }}>
                    {unreadChatCount}
                  </span>
                )}
              </NavLink>
              <NavLink to="/addresses" className="topbar__link">
                <span aria-hidden="true">📍</span> {t('navAddresses')}
              </NavLink>
            </>
          )}
          {isAuthenticated && isDriver && (
            <NavLink to="/driver" className="topbar__link">
              <span aria-hidden="true">🛵</span> {t('navDeliveries')}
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
              <span aria-hidden="true">👩‍🍳</span> {t('navMyKitchen')}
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
            <span aria-hidden="true">🌐</span>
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
        </div>
      </div>
    </header>
  );
}

export default Navbar;
