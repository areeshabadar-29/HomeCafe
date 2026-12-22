import { useState, useCallback, useEffect, useRef } from 'react';
import useFormDraft from '../../hooks/useFormDraft';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getFriendlyError } from '../../utils/friendlyError';

const START_TYPING_RE = /\b(start\s+typing|start\s+writing|begin\s+typing|begin\s+writing|likhna\s+shuru\s+karo|type\s+karo)\b/i;
const STOP_WRITING_RE = /\b(stop\s+writing|stop\s+typing|end\s+typing|end\s+writing|likhna\s+band\s+karo|band\s+karo|ruko)\b/i;
const SAVE_DISH_RE = /\b(save\s+dish|save\s+now|add\s+this\s+dish|submit\s+dish|submit\s+form)\b/i;

const FIELD_LABELS = {
  name: 'Dish name',
  price: 'Price (PKR)',
  description: 'Description',
  ingredients: 'Ingredients',
  availableQuantity: 'Plates available',
};

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function extractNumericSpeech(text) {
  const digits = String(text || '').match(/\d+(?:\.\d{1,2})?/);
  if (digits) return digits[0];
  return '';
}

const EMPTY = {
  name: '',
  description: '',
  ingredients: '',
  categoryId: '',
  price: '',
  preparationTimeMinutes: '',
  availableQuantity: '10',
  isEnabled: true,
};

function formatExtrasText(extras = []) {
  return extras
    .map((ex) => `${ex.label}:${ex.priceDelta || 0}`)
    .join(', ');
}

function parseExtrasText(raw) {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(',')
    .map((part, idx) => {
      const [labelPart, pricePart] = part.split(':');
      const label = (labelPart || '').trim();
      if (!label) return null;
      const priceDelta = Math.max(0, Number(pricePart || 0) || 0);
      return {
        id: `extra-${idx}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        label,
        priceDelta,
      };
    })
    .filter(Boolean);
}

/**
 * Shared by the "add dish" and "edit dish" flows so field rules live in one
 * place. Supports "Quick add" mode (only Name & Price required; everything else
 * defaults) and autosaves unfinished new-dish drafts to localStorage.
 */
function FoodForm({
  initialValues,
  cafeDefaults,
  categories = [],
  onSubmit,
  onCancel,
  submitLabel = 'Save',
  defaultQuickMode,
  autoStartVoice = false,
}) {
  const { lang, isUrdu, t } = useLanguage();
  const isEditing = Boolean(initialValues);
  const initialCustom = initialValues?.customizationOptions || {};
  const defaultPrefills = !isEditing
    ? {
        preparationTimeMinutes:
          cafeDefaults?.defaultPrepTimeMinutes != null
            ? String(cafeDefaults.defaultPrepTimeMinutes)
            : '',
        availableQuantity:
          cafeDefaults?.defaultQuantity != null ? String(cafeDefaults.defaultQuantity) : '10',
      }
    : {};

  const buildBaseForm = useCallback(
    () => ({
      ...EMPTY,
      ...defaultPrefills,
      ...(initialValues || {}),
      spiceText: (initialCustom.spiceLevels || []).join(', '),
      extrasText: formatExtrasText(initialCustom.extras || []),
      removalsText: (initialCustom.removals || []).join(', '),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [quickMode, setQuickMode] = useState(
    defaultQuickMode !== undefined ? defaultQuickMode : !isEditing
  );
  const [form, setForm] = useState(buildBaseForm);
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Interactive Voice Dictation ("start typing" / "stop writing")
  const voiceSupported = Boolean(getSpeechRecognitionCtor());
  const [voiceActive, setVoiceActive] = useState(false);
  const [writingMode, setWritingMode] = useState(false);
  const [activeField, setActiveField] = useState('name');
  const [voiceHeard, setVoiceHeard] = useState('');
  const [voiceNote, setVoiceNote] = useState('');

  const formRef = useRef(null);
  const nameInputRef = useRef(null);
  const priceInputRef = useRef(null);
  const descInputRef = useRef(null);
  const ingredientsInputRef = useRef(null);
  const qtyInputRef = useRef(null);

  const recognitionRef = useRef(null);
  const restartTimerRef = useRef(null);
  const voiceActiveRef = useRef(false);
  const writingModeRef = useRef(false);
  const activeFieldRef = useRef('name');
  const processedIdxRef = useRef(0);

  voiceActiveRef.current = voiceActive;
  writingModeRef.current = writingMode;
  activeFieldRef.current = activeField;

  function focusField(fieldKey) {
    setActiveField(fieldKey);
    activeFieldRef.current = fieldKey;
    const map = {
      name: nameInputRef,
      price: priceInputRef,
      description: descInputRef,
      ingredients: ingredientsInputRef,
      availableQuantity: qtyInputRef,
    };
    setTimeout(() => map[fieldKey]?.current?.focus(), 40);
  }

  function stopFormVoice() {
    voiceActiveRef.current = false;
    writingModeRef.current = false;
    setVoiceActive(false);
    setWritingMode(false);
    setVoiceHeard('');
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  }

  function startFormVoice() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceNote('Voice dictation is not supported in this browser.');
      return;
    }
    if (recognitionRef.current) return;

    voiceActiveRef.current = true;
    setVoiceActive(true);
    setVoiceNote('Listening… say "start typing" to write, or "price" / "name" to switch fields.');
    processedIdxRef.current = 0;

    try {
      const recognition = new Ctor();
      recognition.lang = isUrdu ? 'ur-PK' : 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        let interim = '';
        let finalized = '';
        for (let i = processedIdxRef.current; i < event.results.length; i++) {
          const r = event.results[i];
          const txt = r?.[0]?.transcript || '';
          if (r.isFinal) {
            finalized += `${txt} `;
            processedIdxRef.current = i + 1;
          } else {
            interim += txt;
          }
        }

        const displayHeard = `${finalized}${interim}`.trim();
        if (displayHeard) setVoiceHeard(displayHeard);

        const phrase = finalized.trim();
        if (!phrase) return;

        // 1. Stop writing command
        if (STOP_WRITING_RE.test(phrase)) {
          const before = phrase.split(STOP_WRITING_RE)[0].trim();
          if (writingModeRef.current && before) {
            applyDictatedText(before);
          }
          writingModeRef.current = false;
          setWritingMode(false);
          setVoiceNote('Stopped writing. Say "start typing" to resume, "price" to switch, or "save dish".');
          return;
        }

        // 2. Start typing command
        if (START_TYPING_RE.test(phrase)) {
          const after = phrase.replace(START_TYPING_RE, '').trim();
          writingModeRef.current = true;
          setWritingMode(true);
          setVoiceNote(`Writing into ${FIELD_LABELS[activeFieldRef.current] || 'field'}… say "stop writing" when done.`);
          focusField(activeFieldRef.current);
          if (after) applyDictatedText(after);
          return;
        }

        // 3. Save dish command
        if (SAVE_DISH_RE.test(phrase)) {
          stopFormVoice();
          setVoiceNote('Saving dish…');
          formRef.current?.requestSubmit?.();
          return;
        }

        // 4. Field switch commands (work whether writing or waiting)
        if (/^(?:switch\s+to\s+|go\s+to\s+)?(?:dish\s+)?name$/i.test(phrase)) {
          focusField('name');
          setVoiceNote(`Focused Dish name. ${writingModeRef.current ? 'Writing live…' : 'Say "start typing" to write.'}`);
          return;
        }
        if (/^(?:switch\s+to\s+|go\s+to\s+)?(?:price|keemat|rate)$/i.test(phrase)) {
          focusField('price');
          setVoiceNote(`Focused Price (PKR). ${writingModeRef.current ? 'Writing live…' : 'Say "start typing" to write.'}`);
          return;
        }
        if (/^(?:switch\s+to\s+|go\s+to\s+)?(?:description|details)$/i.test(phrase)) {
          setQuickMode(false);
          focusField('description');
          setVoiceNote(`Focused Description. ${writingModeRef.current ? 'Writing live…' : 'Say "start typing" to write.'}`);
          return;
        }
        if (/^(?:switch\s+to\s+|go\s+to\s+)?ingredients$/i.test(phrase)) {
          setQuickMode(false);
          focusField('ingredients');
          setVoiceNote(`Focused Ingredients. ${writingModeRef.current ? 'Writing live…' : 'Say "start typing" to write.'}`);
          return;
        }
        if (/^(?:switch\s+to\s+|go\s+to\s+)?(?:plates|quantity)$/i.test(phrase)) {
          setQuickMode(false);
          focusField('availableQuantity');
          setVoiceNote(`Focused Plates available. ${writingModeRef.current ? 'Writing live…' : 'Say "start typing" to write.'}`);
          return;
        }
        if (/^clear(?:\s+field)?$/i.test(phrase)) {
          const f = activeFieldRef.current;
          setForm((prev) => ({ ...prev, [f]: '' }));
          setVoiceNote(`Cleared ${FIELD_LABELS[f] || f}.`);
          return;
        }

        // 5. While writing mode is ON, write spoken text directly into the focused field
        if (writingModeRef.current) {
          applyDictatedText(phrase);
        }
      };

      recognition.onerror = (event) => {
        recognitionRef.current = null;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          stopFormVoice();
          setVoiceNote('Microphone blocked in browser. Allow mic access in the address bar.');
        } else if (event.error === 'audio-capture') {
          stopFormVoice();
          setVoiceNote('No microphone detected on this device.');
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (voiceActiveRef.current) {
          restartTimerRef.current = setTimeout(() => {
            if (voiceActiveRef.current && !recognitionRef.current) {
              startFormVoice();
            }
          }, 350);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      stopFormVoice();
      setVoiceNote('Could not start voice dictation.');
    }
  }

  function applyDictatedText(spoken) {
    const field = activeFieldRef.current;
    if (field === 'price' || field === 'availableQuantity') {
      const num = extractNumericSpeech(spoken);
      if (num) {
        setForm((prev) => ({ ...prev, [field]: num }));
      }
      return;
    }
    setForm((prev) => {
      const existing = String(prev[field] || '').trim();
      const nextVal = existing ? `${existing} ${spoken}` : spoken;
      return { ...prev, [field]: nextVal };
    });
  }

  useEffect(() => {
    if (autoStartVoice && voiceSupported) {
      focusField('name');
      startFormVoice();
    }
    return () => {
      stopFormVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartVoice]);

  const { restored, clearDraft } = useFormDraft(
    'hc_draft_new_dish',
    form,
    (saved) => {
      setForm((prev) => ({ ...prev, ...saved }));
      if (saved.description || saved.ingredients || saved.categoryId) {
        setQuickMode(false);
      }
    },
    !isEditing
  );

  function handleChange(e) {
    const { name, type, value, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  }

  function handleResetDraft() {
    clearDraft();
    setForm(buildBaseForm());
    setImageFile(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const trimmedName = form.name.trim();
    const numericPrice = Number(form.price);
    const numericQty = form.availableQuantity !== '' ? Number(form.availableQuantity) : 0;
    const numericPrep = form.preparationTimeMinutes !== '' ? Number(form.preparationTimeMinutes) : 0;

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError('Dish name must be between 2 and 100 characters.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 1 || numericPrice > 500000) {
      setError('Price must be between PKR 1 and PKR 500,000.');
      return;
    }
    if (!quickMode && (!Number.isFinite(numericQty) || numericQty < 0 || numericQty > 10000)) {
      setError('Available quantity must be between 0 and 10,000.');
      return;
    }
    if (!quickMode && (!Number.isFinite(numericPrep) || numericPrep < 0 || numericPrep > 480)) {
      setError('Preparation time must be between 0 and 480 minutes.');
      return;
    }

    setSubmitting(true);
    try {
      if (quickMode && !isEditing) {
        await onSubmit({
          name: form.name.trim(),
          price: form.price,
          availableQuantity:
            cafeDefaults?.defaultQuantity != null ? String(cafeDefaults.defaultQuantity) : '10',
          preparationTimeMinutes:
            cafeDefaults?.defaultPrepTimeMinutes != null
              ? String(cafeDefaults.defaultPrepTimeMinutes)
              : undefined,
          isEnabled: true,
        });
        clearDraft();
        return;
      }

      const spiceLevels = form.spiceText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const extras = parseExtrasText(form.extrasText);
      const removals = form.removalsText
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      const hasCustom = spiceLevels.length > 0 || extras.length > 0 || removals.length > 0;
      const { spiceText: _s, extrasText: _e, removalsText: _r, customizationOptions: _co, ...rest } =
        form;

      await onSubmit({
        ...rest,
        customizationConfig: hasCustom
          ? JSON.stringify({ spiceLevels, extras, removals })
          : '',
        image: imageFile || undefined,
      });
      if (!isEditing) clearDraft();
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="food-form">
      {voiceSupported && (
        <div className="form-voice-bar" role="region" aria-label="Voice typing for dish form">
          <div className="form-voice-bar__top">
            <button
              type="button"
              className={`filter-pill ${voiceActive ? 'filter-pill--active' : ''}`}
              onClick={() => (voiceActive ? stopFormVoice() : startFormVoice())}
            >
              {voiceActive
                ? writingMode
                  ? `● Writing into ${FIELD_LABELS[activeField]}`
                  : '● Voice listening (click to turn off)'
                : 'Voice typing: OFF'}
            </button>

            {voiceActive && (
              <button
                type="button"
                className="filter-pill"
                onClick={() => {
                  const next = !writingMode;
                  writingModeRef.current = next;
                  setWritingMode(next);
                  setVoiceNote(
                    next
                      ? `Writing into ${FIELD_LABELS[activeField]}… say "stop writing" when done.`
                      : 'Stopped writing.'
                  );
                  if (next) focusField(activeField);
                }}
              >
                {writingMode ? 'Stop writing' : 'Start typing'}
              </button>
            )}

            <span className="cafe-card__meta" style={{ margin: 0 }}>
              Say <strong>&ldquo;start typing&rdquo;</strong>, <strong>&ldquo;price&rdquo;</strong>,{' '}
              <strong>&ldquo;stop writing&rdquo;</strong>, or <strong>&ldquo;save dish&rdquo;</strong>
            </span>
          </div>

          {(voiceNote || voiceHeard) && (
            <p className="cafe-card__meta" style={{ margin: '6px 0 0', fontWeight: 600 }}>
              {voiceHeard ? `Heard: “${voiceHeard}” · ` : ''}
              {voiceNote}
            </p>
          )}
        </div>
      )}

      {!isEditing && (
        <div className="quick-mode-bar">
          <div className="segmented-tabs" role="group" aria-label="Dish entry mode">
            <button
              type="button"
              aria-pressed={quickMode}
              className={`segmented-tab ${quickMode ? 'segmented-tab--active' : ''}`}
              onClick={() => setQuickMode(true)}
            >
              ⚡ {t('quickAddMode')}
            </button>
            <button
              type="button"
              aria-pressed={!quickMode}
              className={`segmented-tab ${!quickMode ? 'segmented-tab--active' : ''}`}
              onClick={() => setQuickMode(false)}
            >
              {t('fullDetailsMode')}
            </button>
          </div>
          {quickMode && <p className="cafe-card__meta" style={{ margin: '6px 0 0' }}>{t('quickAddHint')}</p>}
        </div>
      )}

      {!isEditing && restored && (
        <div className="draft-banner" role="status">
          <span>{t('draftRestored')}</span>
          <button type="button" className="text-link-btn" onClick={handleResetDraft}>
            {t('clearDraft')}
          </button>
        </div>
      )}

      <label htmlFor="food-name">{t('dishNameLabel')}</label>
      <input
        ref={nameInputRef}
        id="food-name"
        name="name"
        required
        minLength={2}
        maxLength={100}
        placeholder={t('dishNamePlaceholder')}
        value={form.name}
        onFocus={() => setActiveField('name')}
        onChange={handleChange}
      />

      {quickMode && !isEditing ? (
        <>
          <label htmlFor="food-price">{t('dishPriceLabel')}</label>
          <input
            ref={priceInputRef}
            id="food-price"
            name="price"
            type="number"
            step="0.01"
            min="1"
            max="500000"
            required
            placeholder={t('dishPricePlaceholder')}
            value={form.price}
            onFocus={() => setActiveField('price')}
            onChange={handleChange}
          />
        </>
      ) : (
        <>
          <label htmlFor="food-description">Description</label>
          <textarea
            ref={descInputRef}
            id="food-description"
            name="description"
            rows={3}
            maxLength={1000}
            value={form.description}
            onFocus={() => setActiveField('description')}
            onChange={handleChange}
          />

          <label htmlFor="food-ingredients">Ingredients</label>
          <input
            ref={ingredientsInputRef}
            id="food-ingredients"
            name="ingredients"
            maxLength={500}
            placeholder="chicken, rice, onions, tomatoes"
            value={form.ingredients}
            onFocus={() => setActiveField('ingredients')}
            onChange={handleChange}
          />
          <small className="cafe-card__meta">Separate with commas.</small>

          <label htmlFor="food-category">Category</label>
          <select id="food-category" name="categoryId" value={form.categoryId} onChange={handleChange}>
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="form-row">
            <div>
              <label htmlFor="food-price">{t('dishPriceLabel')}</label>
              <input
                ref={priceInputRef}
                id="food-price"
                name="price"
                type="number"
                step="0.01"
                min="1"
                max="500000"
                required
                placeholder={t('dishPricePlaceholder')}
                value={form.price}
                onFocus={() => setActiveField('price')}
                onChange={handleChange}
              />
            </div>
            <div>
              <label htmlFor="food-prep">Prep time (minutes)</label>
              <input
                id="food-prep"
                name="preparationTimeMinutes"
                type="number"
                min="0"
                max="480"
                value={form.preparationTimeMinutes}
                onChange={handleChange}
              />
            </div>
          </div>

          <label htmlFor="food-qty">Available quantity today</label>
          <input
            ref={qtyInputRef}
            id="food-qty"
            name="availableQuantity"
            type="number"
            min="0"
            max="10000"
            value={form.availableQuantity}
            onFocus={() => setActiveField('availableQuantity')}
            onChange={handleChange}
          />

          <details className="food-custom-details" style={{ marginTop: '0.75rem' }}>
            <summary>Dish customisation chips (optional)</summary>
            <div style={{ marginTop: '0.5rem' }}>
              <label htmlFor="food-spice">Spice levels (comma-separated)</label>
              <input
                id="food-spice"
                name="spiceText"
                placeholder="Mild, Medium, Spicy"
                value={form.spiceText}
                onChange={handleChange}
              />

              <label htmlFor="food-extras">Paid extras (Label:Price, comma-separated)</label>
              <input
                id="food-extras"
                name="extrasText"
                placeholder="Mint Raita:60, Extra Naan:80"
                value={form.extrasText}
                onChange={handleChange}
              />

              <label htmlFor="food-removals">Removable ingredients (comma-separated)</label>
              <input
                id="food-removals"
                name="removalsText"
                placeholder="No cilantro, No fried onions"
                value={form.removalsText}
                onChange={handleChange}
              />
            </div>
          </details>

          <label htmlFor="food-image">Photo</label>
          <input
            id="food-image"
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
          />

          <label style={{ fontWeight: 400 }}>
            <input type="checkbox" name="isEnabled" checked={form.isEnabled} onChange={handleChange} />{' '}
            Show this dish on my menu
          </label>
        </>
      )}

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
        <button type="submit" disabled={submitting} className="btn-primary">
          {submitting
            ? t('saving')
            : quickMode && !isEditing
              ? t('dishSaveQuick')
              : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="button--secondary">
            {t('cancel')}
          </button>
        )}
      </div>
    </form>
  );
}

export default FoodForm;
