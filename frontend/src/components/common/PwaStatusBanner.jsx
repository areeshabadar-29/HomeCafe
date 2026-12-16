import { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';

const INSTALL_DISMISSED_KEY = 'hc_pwa_install_dismissed';

function isRunningStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function PwaStatusBanner() {
  const { t } = useLanguage();
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [installEvent, setInstallEvent] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(INSTALL_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    function handleOnline() {
      setIsOffline(false);
    }
    function handleOffline() {
      setIsOffline(true);
    }
    function handleBeforeInstallPrompt(e) {
      e.preventDefault();
      if (!isRunningStandalone()) {
        setInstallEvent(e);
      }
    }
    function handleAppInstalled() {
      setInstallEvent(null);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (!installEvent || installing) return;
    setInstalling(true);
    try {
      installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstallEvent(null);
      }
    } catch {
      // Non-fatal
    } finally {
      setInstalling(false);
    }
  }

  function handleDismissInstall() {
    setDismissed(true);
    try {
      sessionStorage.setItem(INSTALL_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  if (!isOffline && (!installEvent || dismissed)) {
    return null;
  }

  return (
    <div className="pwa-banner-stack container">
      {isOffline && (
        <div className="pwa-banner pwa-banner--offline" role="alert">
          <div className="pwa-banner__text">
            <strong>{t('offlineTitle')}</strong>
            <span>{t('offlineDesc')}</span>
          </div>
          <button
            type="button"
            className="pwa-banner__btn"
            onClick={() => window.location.reload()}
          >
            {t('tryAgain')}
          </button>
        </div>
      )}

      {!isOffline && installEvent && !dismissed && (
        <div className="pwa-banner pwa-banner--install" role="region" aria-label={t('installPromptTitle')}>
          <div className="pwa-banner__text">
            <strong>{t('installPromptTitle')}</strong>
            <span>{t('installPromptDesc')}</span>
          </div>
          <div className="pwa-banner__actions">
            <button
              type="button"
              className="btn-primary pwa-banner__btn"
              disabled={installing}
              onClick={handleInstallClick}
            >
              {t('installBtn')}
            </button>
            <button
              type="button"
              className="button--secondary pwa-banner__btn"
              onClick={handleDismissInstall}
            >
              {t('installDismiss')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default PwaStatusBanner;
