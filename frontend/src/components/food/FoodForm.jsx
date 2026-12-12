import { useState, useCallback } from 'react';
import useFormDraft from '../../hooks/useFormDraft';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getFriendlyError } from '../../utils/friendlyError';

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
}) {
  const { lang, t } = useLanguage();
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
    <form onSubmit={handleSubmit} className="food-form">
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
        id="food-name"
        name="name"
        required
        placeholder={t('dishNamePlaceholder')}
        value={form.name}
        onChange={handleChange}
      />

      {quickMode && !isEditing ? (
        <>
          <label htmlFor="food-price">{t('dishPriceLabel')}</label>
          <input
            id="food-price"
            name="price"
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder={t('dishPricePlaceholder')}
            value={form.price}
            onChange={handleChange}
          />
        </>
      ) : (
        <>
          <label htmlFor="food-description">Description</label>
          <textarea
            id="food-description"
            name="description"
            rows={3}
            value={form.description}
            onChange={handleChange}
          />

          <label htmlFor="food-ingredients">Ingredients</label>
          <input
            id="food-ingredients"
            name="ingredients"
            placeholder="chicken, rice, onions, tomatoes"
            value={form.ingredients}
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
                id="food-price"
                name="price"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder={t('dishPricePlaceholder')}
                value={form.price}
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
                value={form.preparationTimeMinutes}
                onChange={handleChange}
              />
            </div>
          </div>

          <label htmlFor="food-qty">Available quantity today</label>
          <input
            id="food-qty"
            name="availableQuantity"
            type="number"
            min="0"
            value={form.availableQuantity}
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
