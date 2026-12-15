import { useState } from 'react';
import aiApi from '../../api/ai.api';
import VoiceMicButton from './VoiceMicButton.jsx';

/**
 * Hands-free voice command bar for busy home cooks.
 * Supports natural English, Roman Urdu, and Urdu commands and ALWAYS
 * requires an explicit confirmation tap before executing.
 */
function VoiceCommandBar({
  onExecuteMarkSoldOut,
  onExecuteMarkOrderReady,
  onExecuteAddDish,
  onExecuteUpdatePrice,
  onExecuteRepeatMenu,
  onExecuteSetKitchenActive,
}) {
  const [parsing, setParsing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [pending, setPending] = useState(null); // { command, transcript }
  const [confirmPrice, setConfirmPrice] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleTranscript({ transcript, language }) {
    setParsing(true);
    setError('');
    setNotice('');
    setPending(null);
    setConfirmPrice('');
    try {
      const result = await aiApi.parseCommand({ transcript, language });
      setPending({ command: result.command, transcript });
      if (result.command?.action === 'ADD_NEW_DISH') {
        setConfirmPrice(
          result.command.dish?.price != null ? String(result.command.dish.price) : ''
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Command not understood. Try "Add Chicken Biryani 450 Rs 5 plates", "Previous menu ko add krdo", or "Order 101 ready".'
      );
    } finally {
      setParsing(false);
    }
  }

  async function handleConfirm() {
    if (!pending?.command || executing) return;
    const cmd = pending.command;

    if (cmd.action === 'ADD_NEW_DISH') {
      const numericPrice = Number(confirmPrice);
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        setError('Please enter a valid price in PKR before adding this dish.');
        return;
      }
    }

    setExecuting(true);
    setError('');
    try {
      if (cmd.action === 'MARK_DISH_SOLD_OUT' && onExecuteMarkSoldOut) {
        await onExecuteMarkSoldOut(cmd.foodId, cmd.dishName);
        setNotice(`Done: "${cmd.dishName}" marked sold out.`);
      } else if (cmd.action === 'MARK_ORDER_READY' && onExecuteMarkOrderReady) {
        await onExecuteMarkOrderReady(cmd.orderId, cmd.orderNumber);
        setNotice(`Done: Order #${cmd.orderNumber} marked READY.`);
      } else if (cmd.action === 'ADD_NEW_DISH' && onExecuteAddDish) {
        await onExecuteAddDish({
          name: cmd.dish.name,
          price: String(Number(confirmPrice)),
          availableQuantity: String(cmd.dish.availableQuantity ?? 10),
          categoryId: cmd.dish.categoryId || '',
          isEnabled: true,
        });
        setNotice(
          `Done: Added "${cmd.dish.name}" (PKR ${Number(confirmPrice)}, ${cmd.dish.availableQuantity ?? 10} plates) to your menu.`
        );
      } else if (cmd.action === 'UPDATE_DISH_PRICE' && onExecuteUpdatePrice) {
        await onExecuteUpdatePrice(cmd.foodId, cmd.price, cmd.dishName);
        setNotice(`Done: Updated "${cmd.dishName}" price to PKR ${cmd.price}.`);
      } else if (cmd.action === 'REPEAT_YESTERDAY_MENU' && onExecuteRepeatMenu) {
        await onExecuteRepeatMenu();
        setNotice('Done: Previous menu restored for today.');
      } else if (cmd.action === 'SET_KITCHEN_ACTIVE' && onExecuteSetKitchenActive) {
        await onExecuteSetKitchenActive(cmd.isActive);
        setNotice(
          cmd.isActive
            ? 'Done: Kitchen reopened for new orders.'
            : 'Done: Kitchen orders paused (Vacation mode).'
        );
      }
      setPending(null);
      setConfirmPrice('');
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
          <h2 style={{ margin: 0 }}>Quick voice commands (English &amp; Urdu)</h2>
          <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
            Try: &ldquo;Add Chicken Biryani 450 Rs 5 plates&rdquo; · &ldquo;Previous menu ko add
            krdo&rdquo; · &ldquo;Biryani ki price 500 Rs krdo&rdquo; · &ldquo;Biryani khatam ho
            gayi&rdquo; · &ldquo;Order 101 ready&rdquo;. Nothing changes until you tap Confirm.
          </p>
        </div>
      </div>

      <VoiceMicButton
        buttonLabel="Speak command"
        placeholder='e.g. "Add Chicken Biryani 450 Rs 5 plates" or "Previous menu ko add krdo"'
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

          {pending.command.action === 'ADD_NEW_DISH' && (
            <div style={{ maxWidth: 260 }}>
              <label htmlFor="voice-cmd-price" style={{ marginTop: 0 }}>
                Price (PKR)
              </label>
              <input
                id="voice-cmd-price"
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 500"
                value={confirmPrice}
                onChange={(e) => setConfirmPrice(e.target.value)}
              />
            </div>
          )}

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
              onClick={() => {
                setPending(null);
                setConfirmPrice('');
              }}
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
