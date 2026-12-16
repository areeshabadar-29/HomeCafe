import { useState } from 'react';
import aiApi from '../../api/ai.api';
import VoiceMicButton from './VoiceMicButton.jsx';
import FoodForm from '../food/FoodForm.jsx';

function speakConfirmation(text) {
  try {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  } catch {
    // Non-fatal
  }
}

const OPEN_ADD_DISH_RE =
  /^(?:please\s+)?(?:open\s+|click\s+|press\s+)?(?:add|create|new)\s+(?:a\s+)?(?:new\s+)?(?:dish|item|food)(?:\s+form|\s+button)?$|^(?:dish\s+add\s+karo|nai\s+dish\s+add\s+karo|nayi\s+dish|dish\s+shamil\s+karo)$/i;

/**
 * Voice-to-Dish helper:
 * - Saying "add dish" opens the Add Dish form with live "start typing" / "stop writing" dictation.
 * - Normal mode: opens an editable preview form before saving.
 * - Hands-Free mode: stays listening continuously and automatically adds
 *   dishes to your menu as soon as you speak a name and price.
 */
function VoiceDishAssistant({ categories = [], cafeDefaults, onSaveDish, onOpenAddDishForm }) {
  const [handsFree, setHandsFree] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(null); // { dish, transcript, provider, key }

  async function handleTranscript({ transcript, language }) {
    const cleaned = String(transcript || '').trim();
    if (OPEN_ADD_DISH_RE.test(cleaned) && onOpenAddDishForm) {
      setError('');
      setPreview(null);
      setNotice('Opening Add Dish form… Say "start typing" to dictate and "stop writing" to stop.');
      speakConfirmation('Opening Add Dish form. Say start typing to write.');
      onOpenAddDishForm();
      return;
    }

    setParsing(true);
    setError('');
    setNotice('');
    try {
      const result = await aiApi.parseDish({ transcript, language });
      const dish = result.dish;

      if (handsFree && Number(dish?.price) > 0) {
        await onSaveDish({
          name: dish.name,
          description: dish.description || '',
          ingredients: '',
          categoryId: dish.categoryId || '',
          price: String(dish.price),
          preparationTimeMinutes:
            cafeDefaults?.defaultPrepTimeMinutes != null
              ? String(cafeDefaults.defaultPrepTimeMinutes)
              : '',
          availableQuantity: String(dish.availableQuantity ?? 10),
          isEnabled: true,
        });
        const msg = `Added "${dish.name}" for PKR ${dish.price} (${dish.availableQuantity ?? 10} plates) to your menu!`;
        setNotice(msg);
        setPreview(null);
        speakConfirmation(msg);
        return;
      }

      setPreview({
        dish,
        provider: result.provider,
        transcript,
        key: Date.now(),
      });
      if (handsFree && !(Number(dish?.price) > 0)) {
        speakConfirmation(`Heard ${dish.name}. Please enter the price to save.`);
      }
    } catch (err) {
      const details = err.response?.data?.details;
      setError(
        details?.[0]?.message ||
          err.response?.data?.message ||
          'Could not understand that dish. Try saying the name and price, e.g. "Chicken Biryani 450 rupees 10 plates".'
      );
    } finally {
      setParsing(false);
    }
  }

  async function handlePreviewSubmit(fields) {
    await onSaveDish(fields);
    setPreview(null);
    setNotice('Dish added to your menu.');
  }

  return (
    <div className="voice-assistant-card">
      <div className="section-header" style={{ marginBottom: '6px' }}>
        <div>
          <h3 style={{ margin: 0 }}>Add a dish by voice (English &amp; Urdu)</h3>
          <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
            {handsFree
              ? 'Hands-Free is ON — say e.g. "Add Chicken Biryani 450 Rs 5 plates" and it adds automatically to your menu.'
              : 'Say e.g. "Add Chicken Biryani 5 plates 450 Rs", "New dish Chicken Pulao price add krdo 500 Rs", or "چکن کڑاہی 1200 روپے 6 پلیٹ".'}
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
            setNotice(
              next
                ? 'Hands-Free Dish Mode is ON. Say dish name + price to add straight to your menu.'
                : 'Hands-Free Dish Mode turned OFF.'
            );
          }}
        >
          <span className="kitchen-switch__track" aria-hidden="true">
            <span className="kitchen-switch__thumb" />
          </span>
          <span>{handsFree ? 'Hands-Free: ON' : 'Hands-Free: OFF'}</span>
        </button>
      </div>

      <VoiceMicButton
        buttonLabel={handsFree ? 'Hands-Free Active' : 'Speak new dish'}
        placeholder='e.g. "Chicken Biryani 450 rupees 12 plates"'
        submitLabel={handsFree ? 'Add dish now' : 'Fill preview'}
        busy={parsing}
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

      {preview && (
        <div className="voice-preview-box" style={{ marginTop: '12px' }}>
          <div className="section-header" style={{ marginBottom: '8px' }}>
            <div>
              <strong>Preview — check details &amp; tap Save</strong>
              <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                Heard: &ldquo;{preview.transcript}&rdquo;
                {preview.dish.category ? ` · Suggested category: ${preview.dish.category}` : ''}
                {preview.provider === 'mock' ? ' · Local parser' : ''}
              </p>
            </div>
            <button
              type="button"
              className="button--secondary btn-compact"
              onClick={() => setPreview(null)}
            >
              Discard preview
            </button>
          </div>

          {preview.dish.price == null && (
            <p className="form-notice" style={{ marginBottom: '10px' }}>
              Dish name &amp; plates filled in! Enter the price (PKR) below and tap Confirm &amp;
              Save dish.
            </p>
          )}

          <FoodForm
            key={preview.key}
            categories={categories}
            cafeDefaults={cafeDefaults}
            initialValues={{
              name: preview.dish.name || '',
              description: preview.dish.description || '',
              ingredients: '',
              categoryId: preview.dish.categoryId || '',
              price: preview.dish.price != null ? String(preview.dish.price) : '',
              preparationTimeMinutes:
                cafeDefaults?.defaultPrepTimeMinutes != null
                  ? String(cafeDefaults.defaultPrepTimeMinutes)
                  : '',
              availableQuantity: String(preview.dish.availableQuantity ?? 10),
              isEnabled: true,
            }}
            onSubmit={handlePreviewSubmit}
            onCancel={() => setPreview(null)}
            submitLabel="Confirm & Save dish"
          />
        </div>
      )}
    </div>
  );
}

export default VoiceDishAssistant;
