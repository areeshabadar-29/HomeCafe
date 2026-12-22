import { useState, useEffect } from 'react';
import { FORBIDDEN_EVENT } from '../../utils/storageCleanup';

function ForbiddenNotice() {
  const [message, setMessage] = useState('');

  useEffect(() => {
    let timer = null;
    function handleForbidden(event) {
      const nextMsg =
        event?.detail?.message ||
        'Access denied (403): you do not have permission to access that resource.';
      setMessage(nextMsg);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setMessage(''), 7000);
    }

    window.addEventListener(FORBIDDEN_EVENT, handleForbidden);
    return () => {
      window.removeEventListener(FORBIDDEN_EVENT, handleForbidden);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!message) return null;

  return (
    <div className="container" style={{ paddingTop: '0.75rem' }}>
      <div
        className="alert-banner alert-banner--danger"
        role="alert"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}
      >
        <span>{message}</span>
        <button
          type="button"
          className="notif-dropdown__close"
          aria-label="Dismiss access denied notice"
          onClick={() => setMessage('')}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export default ForbiddenNotice;
