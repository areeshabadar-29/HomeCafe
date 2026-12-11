import { useState } from 'react';
import aiApi from '../../api/ai.api';
import VoiceMicButton from './VoiceMicButton.jsx';

/**
 * Hands-free voice command bar for busy home cooks.
 * Supports only fixed commands ("<dish> is finished", "mark order <n> ready")
 * and ALWAYS requires an explicit confirmation tap before executing.
 */
function VoiceCommandBar({ onExecuteMarkSoldOut, onExecuteMarkOrderReady }) {
  const [parsing, setParsing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [pending, setPending] = useState(null); // { command, transcript }
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleTranscript({ transcript, language }) {
    setParsing(true);
    setError('');
    setNotice('');
    setPending(null);
    try {
      const result = await aiApi.parseCommand({ transcript, language });
      setPending({ command: result.command, transcript });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Command not understood. Say "<dish> is finished" or "mark order 101 ready".'
      );
    } finally {
      setParsing(false);
    }
  }

  async function handleConfirm() {
    if (!pending?.command || executing) return;
    setExecuting(true);
    setError('');
    try {
      const cmd = pending.command;
      if (cmd.action === 'MARK_DISH_SOLD_OUT') {
        await onExecuteMarkSoldOut(cmd.foodId, cmd.dishName);
        setNotice(`Done: "${cmd.dishName}" marked sold out.`);
      } else if (cmd.action === 'MARK_ORDER_READY') {
        await onExecuteMarkOrderReady(cmd.orderId, cmd.orderNumber);
        setNotice(`Done: Order #${cmd.orderNumber} marked READY.`);
      }
      setPending(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not run that action.');
    } finally {
      setExecuting(false);
    }
  }

  return (
    <section className="panel-card voice-command-bar" aria-label="Kitchen voice commands">
      <div className="section-header" style={{ marginBottom: '6px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Quick voice commands</h2>
          <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
            Try: &ldquo;Biryani is finished&rdquo; · &ldquo;Mark order 101 ready&rdquo; ·
            &ldquo;بریانی ختم ہو گئی&rdquo; · &ldquo;آرڈر 101 تیار ہے&rdquo;. Nothing changes until
            you tap Confirm.
          </p>
        </div>
      </div>

      <VoiceMicButton
        buttonLabel="Speak command"
        placeholder='e.g. "Biryani is finished" or "Mark order 101 ready"'
        submitLabel="Check command"
        busy={parsing}
        onTranscript={handleTranscript}
      />

      {error && (
        <p role="alert" className="form-error" style={{ marginTop: '8px' }}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="form-notice" style={{ marginTop: '8px' }}>
          {notice}
        </p>
      )}

      {pending && (
        <div className="voice-confirm-box" role="alertdialog" aria-label="Confirm voice command">
          <div>
            <strong>Confirm action</strong>
            <p style={{ margin: '4px 0 0' }}>{pending.command.summary}?</p>
            <small className="cafe-card__meta">Heard: &ldquo;{pending.transcript}&rdquo;</small>
          </div>
          <div className="voice-confirm-box__actions">
            <button
              type="button"
              className="btn-forest driver-big-btn"
              disabled={executing}
              onClick={handleConfirm}
            >
              {executing ? 'Running…' : 'Confirm'}
            </button>
            <button
              type="button"
              className="button--secondary"
              disabled={executing}
              onClick={() => setPending(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default VoiceCommandBar;
