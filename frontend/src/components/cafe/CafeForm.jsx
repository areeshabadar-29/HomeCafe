import { useState } from 'react';
import { LOCATION_PRESETS } from '../../context/LocationContext.jsx';
import useFormDraft from '../../hooks/useFormDraft';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getFriendlyError } from '../../utils/friendlyError';

const AWNING_COLORS = [
  { hex: '#C84B31', label: 'Terracotta' },
  { hex: '#E5A93C', label: 'Saffron' },
  { hex: '#1B4D3E', label: 'Forest' },
  { hex: '#6B2D5C', label: 'Plum' },
];

const EMPTY = {
  name: '',
  slug: '',
  description: '',
  cuisineTags: '',
  awningColor: '#C84B31',
  locationText: '',
  latitude: '',
  longitude: '',
  openingTime: '10:00',
  closingTime: '22:00',
  cutoffTime: '21:30',
  supportsDelivery: false,
  supportsPickup: true,
  defaultPrepTimeMinutes: '30',
  defaultQuantity: '10',
  defaultDeliveryFee: '0',
  autoAcceptOrders: false,
  dailyOrderLimit: '',
};

function CafeForm({ initialValues, onSubmit, submitLabel = 'Save', error, draftKey = 'hc_draft_cafe_settings' }) {
  const { lang, t } = useLanguage();
  const baseValues = { ...EMPTY, ...(initialValues || {}) };
  const [form, setForm] = useState(baseValues);
  const [files, setFiles] = useState({ profileImage: null, bannerImage: null });
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  const { restored, clearDraft } = useFormDraft(
    draftKey,
    form,
    (saved) => setForm((prev) => ({ ...prev, ...saved })),
    Boolean(draftKey)
  );

  function handleChange(e) {
    const { name, type, value, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  }

  function handlePresetSelect(e) {
    const preset = LOCATION_PRESETS.find((p) => p.id === e.target.value);
    if (!preset || preset.id === 'all') return;
    setForm((prev) => ({
      ...prev,
      locationText: preset.label,
      latitude: String(preset.lat),
      longitude: String(preset.lng),
    }));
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
        name: form.name,
        slug: form.slug || undefined,
        description: form.description,
        cuisineTags: form.cuisineTags || undefined,
        awningColor: form.awningColor,
        locationText: form.locationText,
        latitude: form.latitude !== '' ? Number(form.latitude) : undefined,
        longitude: form.longitude !== '' ? Number(form.longitude) : undefined,
        openingTime: form.openingTime || undefined,
        closingTime: form.closingTime || undefined,
        cutoffTime: form.cutoffTime || null,
        supportsDelivery: form.supportsDelivery,
        supportsPickup: form.supportsPickup,
        defaultPrepTimeMinutes:
          form.defaultPrepTimeMinutes !== '' && form.defaultPrepTimeMinutes !== null
            ? Number(form.defaultPrepTimeMinutes)
            : null,
        defaultQuantity:
          form.defaultQuantity !== '' && form.defaultQuantity !== null
            ? Number(form.defaultQuantity)
            : null,
        defaultDeliveryFee:
          form.defaultDeliveryFee !== '' && form.defaultDeliveryFee !== null
            ? Number(form.defaultDeliveryFee)
            : 0,
        autoAcceptOrders: Boolean(form.autoAcceptOrders),
        dailyOrderLimit:
          form.dailyOrderLimit !== '' && form.dailyOrderLimit !== null
            ? Number(form.dailyOrderLimit)
            : null,
        profileImage: files.profileImage || undefined,
        bannerImage: files.bannerImage || undefined,
      });
      clearDraft();
    } catch (err) {
      setLocalError(getFriendlyError(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  const shownError = error || localError;

  return (
    <form onSubmit={handleSubmit} className="cafe-form">
      {restored && (
        <div className="draft-banner" role="status">
          <span>{t('draftRestored')}</span>
          <button
            type="button"
            className="text-link-btn"
            onClick={() => {
              clearDraft();
              setForm(baseValues);
            }}
          >
            {t('clearDraft')}
          </button>
        </div>
      )}

      <label htmlFor="name">Café name</label>
      <input id="name" name="name" required value={form.name} onChange={handleChange} />

      <label htmlFor="slug">Public URL slug (optional)</label>
      <input
        id="slug"
        name="slug"
        placeholder="e.g. sanas-kitchen"
        value={form.slug}
        onChange={handleChange}
      />

      <label>Awning colour</label>
      <div className="swatch-row">
        {AWNING_COLORS.map((swatch) => (
          <button
            key={swatch.hex}
            type="button"
            className={`swatch-btn ${form.awningColor === swatch.hex ? 'swatch-btn--active' : ''}`}
            style={{ backgroundColor: swatch.hex }}
            onClick={() => setForm((p) => ({ ...p, awningColor: swatch.hex }))}
            title={swatch.label}
            aria-label={swatch.label}
          />
        ))}
      </div>

      <label htmlFor="cuisineTags">Cuisines (comma-separated)</label>
      <input
        id="cuisineTags"
        name="cuisineTags"
        placeholder="e.g. Biryani, Pakistani, Desserts"
        value={form.cuisineTags}
        onChange={handleChange}
      />

      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        name="description"
        rows={3}
        value={form.description}
        onChange={handleChange}
      />

      <label htmlFor="location-preset">Quick neighborhood coordinates</label>
      <select id="location-preset" defaultValue="" onChange={handlePresetSelect}>
        <option value="">Pick a neighborhood to set coordinates…</option>
        {LOCATION_PRESETS.filter((p) => p.id !== 'all').map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.label}
          </option>
        ))}
      </select>

      <label htmlFor="locationText">Address / neighborhood</label>
      <input
        id="locationText"
        name="locationText"
        placeholder="e.g. Gulberg III, Lahore"
        value={form.locationText}
        onChange={handleChange}
      />

      <div className="cafe-form__row">
        <div>
          <label htmlFor="latitude">Latitude</label>
          <input
            id="latitude"
            name="latitude"
            type="number"
            step="any"
            value={form.latitude}
            onChange={handleChange}
          />
        </div>
        <div>
          <label htmlFor="longitude">Longitude</label>
          <input
            id="longitude"
            name="longitude"
            type="number"
            step="any"
            value={form.longitude}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="cafe-form__row">
        <div>
          <label htmlFor="openingTime">Opens</label>
          <input
            id="openingTime"
            name="openingTime"
            type="time"
            value={form.openingTime}
            onChange={handleChange}
          />
        </div>
        <div>
          <label htmlFor="closingTime">Closes</label>
          <input
            id="closingTime"
            name="closingTime"
            type="time"
            value={form.closingTime}
            onChange={handleChange}
          />
        </div>
        <div>
          <label htmlFor="cutoffTime">Order cutoff</label>
          <input
            id="cutoffTime"
            name="cutoffTime"
            type="time"
            value={form.cutoffTime}
            onChange={handleChange}
          />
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

      <fieldset>
        <legend>Kitchen defaults (auto-fill new dishes &amp; delivery orders)</legend>
        <div className="cafe-form__row">
          <div>
            <label htmlFor="defaultPrepTimeMinutes">Default prep time (min)</label>
            <input
              id="defaultPrepTimeMinutes"
              name="defaultPrepTimeMinutes"
              type="number"
              min="0"
              max="1440"
              placeholder="e.g. 30"
              value={form.defaultPrepTimeMinutes}
              onChange={handleChange}
            />
          </div>
          <div>
            <label htmlFor="defaultQuantity">Default plates per dish</label>
            <input
              id="defaultQuantity"
              name="defaultQuantity"
              type="number"
              min="0"
              max="100000"
              placeholder="e.g. 10"
              value={form.defaultQuantity}
              onChange={handleChange}
            />
          </div>
          <div>
            <label htmlFor="defaultDeliveryFee">Default delivery fee (PKR)</label>
            <input
              id="defaultDeliveryFee"
              name="defaultDeliveryFee"
              type="number"
              min="0"
              step="1"
              placeholder="e.g. 150"
              value={form.defaultDeliveryFee}
              onChange={handleChange}
            />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend>{t('ownerAutoAcceptLabel')}</legend>
        <label>
          <input
            type="checkbox"
            name="autoAcceptOrders"
            checked={Boolean(form.autoAcceptOrders)}
            onChange={handleChange}
          />{' '}
          {t('ownerAutoAcceptLabel')}
        </label>
        <small className="cafe-card__meta" style={{ display: 'block', marginBottom: '10px' }}>
          {t('ownerAutoAcceptHint')}
        </small>

        <label htmlFor="dailyOrderLimit">{t('ownerDailyLimitLabel')}</label>
        <input
          id="dailyOrderLimit"
          name="dailyOrderLimit"
          type="number"
          min="1"
          max="10000"
          placeholder={t('ownerDailyLimitPlaceholder')}
          value={form.dailyOrderLimit}
          onChange={handleChange}
        />
        <small className="cafe-card__meta">{t('ownerDailyLimitHint')}</small>
      </fieldset>

      <label htmlFor="profileImage">Profile image</label>
      <input
        id="profileImage"
        name="profileImage"
        type="file"
        accept="image/*"
        onChange={handleFileChange}
      />

      <label htmlFor="bannerImage">Banner image</label>
      <input
        id="bannerImage"
        name="bannerImage"
        type="file"
        accept="image/*"
        onChange={handleFileChange}
      />

      {shownError && (
        <p role="alert" className="form-error">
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
export { AWNING_COLORS };
