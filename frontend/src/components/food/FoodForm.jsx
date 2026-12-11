import { useState } from 'react';

const EMPTY = {
  name: '',
  description: '',
  ingredients: '',
  categoryId: '',
  price: '',
  preparationTimeMinutes: '',
  availableQuantity: '0',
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
 * place. onSubmit receives a flat object; `image` is a File when the user
 * picked one.
 */
function FoodForm({
  initialValues,
  cafeDefaults,
  categories = [],
  onSubmit,
  onCancel,
  submitLabel = 'Save',
}) {
  const initialCustom = initialValues?.customizationOptions || {};
  const defaultPrefills = !initialValues
    ? {
        preparationTimeMinutes:
          cafeDefaults?.defaultPrepTimeMinutes != null
            ? String(cafeDefaults.defaultPrepTimeMinutes)
            : '',
        availableQuantity:
          cafeDefaults?.defaultQuantity != null ? String(cafeDefaults.defaultQuantity) : '10',
      }
    : {};
  const [form, setForm] = useState({
    ...EMPTY,
    ...defaultPrefills,
    ...(initialValues || {}),
    spiceText: (initialCustom.spiceLevels || []).join(', '),
    extrasText: formatExtrasText(initialCustom.extras || []),
    removalsText: (initialCustom.removals || []).join(', '),
  });
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function handleChange(e) {
    const { name, type, value, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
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
    } catch (err) {
      const details = err.response?.data?.details;
      setError(details?.[0]?.message || err.response?.data?.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="food-form">
      <label htmlFor="food-name">Dish name</label>
      <input id="food-name" name="name" required value={form.name} onChange={handleChange} />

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
          <label htmlFor="food-price">Price</label>
          <input
            id="food-price"
            name="price"
            type="number"
            step="0.01"
            min="0.01"
            required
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

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="button--secondary">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default FoodForm;
