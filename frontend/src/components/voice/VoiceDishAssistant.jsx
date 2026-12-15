import { useState } from 'react';
import aiApi from '../../api/ai.api';
import VoiceMicButton from './VoiceMicButton.jsx';
import FoodForm from '../food/FoodForm.jsx';

/**
 * Voice-to-Dish helper: speaks or types a dish, parses structured JSON via
 * POST /api/ai/parse-dish, and opens a PREVIEW form for review before saving.
 * Never saves automatically.
 */
function VoiceDishAssistant({ categories = [], cafeDefaults, onSaveDish }) {
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null); // { dish, transcript, provider, key }

  async function handleTranscript({ transcript, language }) {
    setParsing(true);
    setError('');
    try {
      const result = await aiApi.parseDish({ transcript, language });
      setPreview({
        dish: result.dish,
        provider: result.provider,
        transcript,
        key: Date.now(),
      });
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
  }

  return (
    <div className="voice-assistant-card">
      <div className="section-header" style={{ marginBottom: '6px' }}>
        <div>
          <h3 style={{ margin: 0 }}>Add a dish by voice (English &amp; Urdu)</h3>
          <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
            Say e.g. &ldquo;Add Chicken Biryani 5 plates 450 Rs&rdquo;, &ldquo;New dish Chicken
            Pulao price add krdo 500 Rs&rdquo;, or &ldquo;چکن کڑاہی 1200 روپے 6 پلیٹ&rdquo;. You
            will review a preview before anything is saved.
          </p>
        </div>
      </div>

      <VoiceMicButton
        buttonLabel="Speak new dish"
        placeholder='e.g. "Chicken Biryani 450 rupees 12 plates"'
        submitLabel="Fill preview"
        busy={parsing}
        onTranscript={handleTranscript}
      />

      {error && (
        <p role="alert" className="form-error" style={{ marginTop: '8px' }}>
          {error}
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
