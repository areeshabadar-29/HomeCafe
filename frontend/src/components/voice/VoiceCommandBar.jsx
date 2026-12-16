import { useState } from 'react';
import aiApi from '../../api/ai.api';
import { useUndoSnackbar } from '../../context/UndoSnackbarContext.jsx';
import VoiceMicButton from './VoiceMicButton.jsx';

function speakConfirmation(text) {
  try {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  } catch {
    // Non-fatal if speech synthesis is unavailable
  }
}

const OPEN_ADD_DISH_RE =
  /^(?:please\s+)?(?:open\s+|click\s+|press\s+)?(?:add|create|new)\s+(?:a\s+)?(?:new\s+)?(?:dish|item|food)(?:\s+form|\s+button)?$|^(?:dish\s+add\s+karo|nai\s+dish\s+add\s+karo|nayi\s+dish|dish\s+shamil\s+karo)$/i;

/**
 * Kitchen voice command bar for busy home cooks.
 * - Saying "add dish" opens the Add Dish form with live voice dictation ready.
 * - Normal mode: asks for a quick Confirm tap before executing.
 * - Hands-Free mode: stays listening continuously and automatically runs
 *   complete commands (e.g. adding a dish with price) with spoken feedback + Undo.
 */
function VoiceCommandBar({
  onOpenAddDishForm,
  onExecuteMarkSoldOut,
  onUndoMarkSoldOut,
  onExecuteMarkOrderReady,
  onExecuteAddDish,
  onUndoAddDish,
  onExecuteUpdatePrice,
  onExecuteRepeatMenu,
  onExecuteSetKitchenActive,
}) {
  const { showUndo } = useUndoSnackbar();
  const [handsFree, setHandsFree] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [pending, setPending] = useState(null); // { command, transcript }
  const [confirmPrice, setConfirmPrice] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function runCommand(cmd, priceOverride, isAutoHandsFree = false) {
    setExecuting(true);
    setError('');
    try {
      let doneMsg = '';

      if (cmd.action === 'MARK_DISH_SOLD_OUT' && onExecuteMarkSoldOut) {
        await onExecuteMarkSoldOut(cmd.foodId, cmd.dishName);
        doneMsg = `Marked "${cmd.dishName}" as sold out.`;
        if (onUndoMarkSoldOut) {
          showUndo({
            message: doneMsg,
            onUndo: () => onUndoMarkSoldOut(cmd.foodId),
          });
        }
      } else if (cmd.action === 'MARK_ORDER_READY' && onExecuteMarkOrderReady) {
        await onExecuteMarkOrderReady(cmd.orderId, cmd.orderNumber);
        doneMsg = `Order #${cmd.orderNumber} marked ready.`;
      } else if (cmd.action === 'ADD_NEW_DISH' && onExecuteAddDish) {
        const finalPrice = Number(priceOverride ?? cmd.dish?.price);
        const createdFood = await onExecuteAddDish({
          name: cmd.dish.name,
          price: String(finalPrice),
          availableQuantity: String(cmd.dish.availableQuantity ?? 10),
          categoryId: cmd.dish.categoryId || '',
          isEnabled: true,
        });
        doneMsg = `Added "${cmd.dish.name}" for PKR ${finalPrice} (${cmd.dish.availableQuantity ?? 10} plates) to your menu.`;
        if (createdFood?.id && onUndoAddDish) {
          showUndo({
            message: doneMsg,
            onUndo: () => onUndoAddDish(createdFood.id),
          });
        }
      } else if (cmd.action === 'UPDATE_DISH_PRICE' && onExecuteUpdatePrice) {
        await onExecuteUpdatePrice(cmd.foodId, cmd.price, cmd.dishName);
        doneMsg = `Updated "${cmd.dishName}" price to PKR ${cmd.price}.`;
      } else if (cmd.action === 'REPEAT_YESTERDAY_MENU' && onExecuteRepeatMenu) {
        await onExecuteRepeatMenu();
        doneMsg = 'Previous menu restored for today.';
      } else if (cmd.action === 'SET_KITCHEN_ACTIVE' && onExecuteSetKitchenActive) {
        await onExecuteSetKitchenActive(cmd.isActive);
        doneMsg = cmd.isActive
          ? 'Kitchen reopened for new orders.'
          : 'Kitchen orders paused.';
        showUndo({
          message: doneMsg,
          onUndo: () => onExecuteSetKitchenActive(!cmd.isActive),
        });
      }

      if (doneMsg) {
        setNotice(doneMsg);
        if (isAutoHandsFree) {
          speakConfirmation(doneMsg);
        }
      }
      setPending(null);
      setConfirmPrice('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not run that action.');
    } finally {
      setExecuting(false);
    }
  }

  async function handleTranscript({ transcript, language }) {
    const cleaned = String(transcript || '').trim();
    if (OPEN_ADD_DISH_RE.test(cleaned) && onOpenAddDishForm) {
      setError('');
      setPending(null);
      setNotice('Opening Add Dish form… Say "start typing" to dictate and "stop writing" to stop.');
      speakConfirmation('Opening Add Dish form. Say start typing to write.');
      onOpenAddDishForm();
      return;
    }

    setParsing(true);
    setError('');
    setNotice('');
    setPending(null);
    setConfirmPrice('');
    try {
      const result = await aiApi.parseCommand({ transcript, language });
      const cmd = result.command;

      // In Hands-Free mode, auto-execute immediately when all required info is present
      const needsPriceInput =
        cmd?.action === 'ADD_NEW_DISH' && !(Number(cmd.dish?.price) > 0);

      if (handsFree && !needsPriceInput) {
        setParsing(false);
        await runCommand(cmd, cmd.dish?.price, true);
        return;
      }

      setPending({ command: cmd, transcript });
      if (cmd?.action === 'ADD_NEW_DISH') {
        setConfirmPrice(cmd.dish?.price != null ? String(cmd.dish.price) : '');
        if (handsFree && needsPriceInput) {
          speakConfirmation(`Heard ${cmd.dish.name}. Please enter the price.`);
        }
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
      await runCommand(cmd, numericPrice, handsFree);
      return;
    }

    await runCommand(cmd, undefined, handsFree);
  }

  return (
    <section className="panel-card voice-command-bar" aria-label="Kitchen voice commands">
      <div className="section-header" style={{ marginBottom: '6px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Quick voice commands (English &amp; Urdu)</h2>
          <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
            {handsFree
              ? 'Hands-Free is ON — say "Add dish" to open the form, or "Add Chicken Biryani 450 Rs 5 plates" to add immediately.'
              : 'Try: "Add dish" (opens Add Dish form) · "Start typing" / "Stop writing" · "Add Chicken Biryani 450 Rs 5 plates" · "Previous menu ko add krdo".'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={handsFree}
          className={`kitchen-switch ${handsFree ? 'kitchen-switch--handsfree' : ''}`}
          onClick={() => {
            const next = !handsFree;
            setHandsFree(next);
            setError('');
            if (next) {
              setNotice('Hands-Free Voice Mode is ON. Speak anytime — dishes add automatically.');
            } else {
              setNotice('Hands-Free Voice Mode turned OFF.');
            }
          }}
        >
          <span className="kitchen-switch__track" aria-hidden="true">
            <span className="kitchen-switch__thumb" />
          </span>
          <span>{handsFree ? 'Hands-Free: ON' : 'Hands-Free: OFF'}</span>
        </button>
      </div>

      <VoiceMicButton
        buttonLabel={handsFree ? 'Hands-Free Active' : 'Speak command'}
        placeholder='e.g. "Add Chicken Biryani 450 Rs 5 plates" or "Previous menu ko add krdo"'
        submitLabel={handsFree ? 'Run now' : 'Check command'}
        busy={parsing || executing}
        handsFree={handsFree}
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
