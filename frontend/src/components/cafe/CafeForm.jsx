import { useState } from 'react';

const EMPTY = {
  name: '',
  description: '',
  locationText: '',
  openingTime: '',
  closingTime: '',
  supportsDelivery: false,
  supportsPickup: true,
};

/**
 * Shared by CreateCafePage and the edit panel on CafeDashboardPage so the
 * field list and validation live in one place.
 *
 * onSubmit receives a flat object of changed fields, including File objects
 * for `profileImage` / `bannerImage` when the user picked new ones.
 */
function CafeForm({ initialValues, onSubmit, submitLabel = 'Save', error }) {
  const [form, setForm] = useState({ ...EMPTY, ...(initialValues || {}) });
  const [files, setFiles] = useState({ profileImage: null, bannerImage: null });
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  function handleChange(e) {
    const { name, type, value, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  }

  function handleFileChange(e) {
    const { name, files: selected } = e.target;
    setFiles((prev) => ({ ...prev, [name]: selected?.[0] || null }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');

    if (!form.supportsDelivery && !form.supportsPickup) {
      setLocalError('Choose at least one of delivery or pickup.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        profileImage: files.profileImage || undefined,
        bannerImage: files.bannerImage || undefined,
      });
    } catch (err) {
      const details = err.response?.data?.details;
      setLocalError(details?.[0]?.message || err.response?.data?.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  const shownError = error || localError;

  return (
    <form onSubmit={handleSubmit} className="cafe-form">
      <label htmlFor="name">Café name</label>
      <input id="name" name="name" required value={form.name} onChange={handleChange} />

      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        name="description"
        rows={4}
        value={form.description}
        onChange={handleChange}
      />

      <label htmlFor="locationText">Location</label>
      <input
        id="locationText"
        name="locationText"
        placeholder="e.g. Model Town, Lahore"
        value={form.locationText}
        onChange={handleChange}
      />

      <div className="cafe-form__row">
        <div>
          <label htmlFor="openingTime">Opens</label>
          <input id="openingTime" name="openingTime" type="time" value={form.openingTime} onChange={handleChange} />
        </div>
        <div>
          <label htmlFor="closingTime">Closes</label>
          <input id="closingTime" name="closingTime" type="time" value={form.closingTime} onChange={handleChange} />
        </div>
      </div>

      <fieldset>
        <legend>How do you serve customers?</legend>
        <label>
          <input
            type="checkbox"
            name="supportsPickup"
            checked={form.supportsPickup}
            onChange={handleChange}
          />{' '}
          Pickup
        </label>
        <label>
          <input
            type="checkbox"
            name="supportsDelivery"
            checked={form.supportsDelivery}
            onChange={handleChange}
          />{' '}
          Delivery
        </label>
      </fieldset>

      <label htmlFor="profileImage">Profile image</label>
      <input id="profileImage" name="profileImage" type="file" accept="image/*" onChange={handleFileChange} />

      <label htmlFor="bannerImage">Banner image</label>
      <input id="bannerImage" name="bannerImage" type="file" accept="image/*" onChange={handleFileChange} />

      {shownError && (
        <p role="alert" style={{ color: 'crimson' }}>
          {shownError}
        </p>
      )}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}

export default CafeForm;
