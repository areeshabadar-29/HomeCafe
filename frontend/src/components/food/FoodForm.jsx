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

/**
 * Shared by the "add dish" and "edit dish" flows so field rules live in one
 * place. onSubmit receives a flat object; `image` is a File when the user
 * picked one.
 */
function FoodForm({ initialValues, categories = [], onSubmit, onCancel, submitLabel = 'Save' }) {
  const [form, setForm] = useState({ ...EMPTY, ...(initialValues || {}) });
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
      await onSubmit({
        ...form,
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
      <small style={{ color: '#6b7280' }}>Separate with commas.</small>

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
        <p role="alert" style={{ color: 'crimson' }}>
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
