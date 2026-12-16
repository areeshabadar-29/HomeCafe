import { useUndoSnackbar } from '../../context/UndoSnackbarContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

function UndoSnackbar() {
  const { toast, triggerUndo, dismissToast } = useUndoSnackbar();
  const { t } = useLanguage();

  if (!toast) return null;

  return (
    <div className="undo-snackbar-wrap" role="status" aria-live="polite">
      <div className="undo-snackbar">
        <span className="undo-snackbar__message">{toast.message}</span>
        <div className="undo-snackbar__actions">
          {typeof toast.onUndo === 'function' && (
            <button
              type="button"
              className="undo-snackbar__undo-btn"
              onClick={triggerUndo}
            >
              {toast.undoLabel || t('undo')}
            </button>
          )}
          <button
            type="button"
            className="undo-snackbar__close-btn"
            onClick={dismissToast}
            aria-label={t('dismiss')}
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

export default UndoSnackbar;
