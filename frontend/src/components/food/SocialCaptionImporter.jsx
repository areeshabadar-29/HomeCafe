import { useState } from 'react';
import {
  SAMPLE_SOCIAL_CAPTION,
  parseSocialMenuCaption,
} from '../../utils/socialMenuParser';

function SocialCaptionImporter({ defaultQuantity = 10, onImportDishes, onClose }) {
  const [caption, setCaption] = useState('');
  const [drafts, setDrafts] = useState([]);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  function handleCaptionChange(nextValue) {
    setCaption(nextValue);
    setError('');
    setDrafts(parseSocialMenuCaption(nextValue, defaultQuantity));
  }

  function handleLoadSample() {
    handleCaptionChange(SAMPLE_SOCIAL_CAPTION);
  }

  function updateDraft(id, field, value) {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, [field]: value } : d)));
  }

  const selectedItems = drafts.filter(
    (d) => d.selected && d.name.trim().length >= 2 && Number(d.price) > 0
  );

  async function handleConfirmImport() {
    if (selectedItems.length === 0) {
      setError('Paste a menu post with at least one dish name and price.');
      return;
    }
    setImporting(true);
    setError('');
    try {
      await onImportDishes(
        selectedItems.map((item) => ({
          name: item.name.trim(),
          price: String(Number(item.price)),
          availableQuantity: String(Math.max(1, Number(item.availableQuantity) || defaultQuantity)),
        }))
      );
      setCaption('');
      setDrafts([]);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not import some dishes. Please try again.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="panel-card social-importer-card" role="region" aria-label="Import menu from social caption">
      <div className="section-header" style={{ marginBottom: '6px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.02rem' }}>
            Import menu from Instagram, Facebook, or WhatsApp
          </h3>
          <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
            Paste your usual social post — we extract every dish name, price, and plate count automatically.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <button
            type="button"
            className="button--secondary btn-compact"
            onClick={handleLoadSample}
          >
            Load example post
          </button>
          {onClose && (
            <button
              type="button"
              className="notif-panel__close"
              aria-label="Close social menu importer"
              onClick={onClose}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <textarea
        rows={4}
        className="social-importer__textarea"
        placeholder={'Paste your menu post here, e.g.\nChicken Biryani - Rs 450 (10 plates)\nDaal Chawal - 280 PKR'}
        value={caption}
        onChange={(e) => handleCaptionChange(e.target.value)}
      />

      {drafts.length > 0 && (
        <div className="social-importer__preview">
          <div className="section-header" style={{ marginBottom: '6px' }}>
            <strong style={{ fontSize: '0.88rem' }}>
              Detected dishes ({selectedItems.length} of {drafts.length} selected)
            </strong>
            <button
              type="button"
              className="btn-forest btn-compact"
              disabled={importing || selectedItems.length === 0}
              onClick={handleConfirmImport}
            >
              {importing
                ? 'Importing…'
                : `Add ${selectedItems.length} ${selectedItems.length === 1 ? 'dish' : 'dishes'} to menu`}
            </button>
          </div>

          <ul className="social-importer__list">
            {drafts.map((item) => (
              <li
                key={item.id}
                className={`social-importer__row ${!item.selected ? 'social-importer__row--skipped' : ''}`}
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.selected}
                  className={`filter-pill ${item.selected ? 'filter-pill--active' : ''}`}
                  onClick={() => updateDraft(item.id, 'selected', !item.selected)}
                >
                  {item.selected ? '✓ Keep' : 'Skipped'}
                </button>
                <input
                  type="text"
                  aria-label="Dish name"
                  value={item.name}
                  onChange={(e) => updateDraft(item.id, 'name', e.target.value)}
                />
                <input
                  type="number"
                  min="1"
                  aria-label="Price PKR"
                  className="social-importer__num tabular-nums"
                  value={item.price}
                  onChange={(e) => updateDraft(item.id, 'price', e.target.value)}
                />
                <input
                  type="number"
                  min="1"
                  aria-label="Plates"
                  className="social-importer__qty tabular-nums"
                  value={item.availableQuantity}
                  onChange={(e) => updateDraft(item.id, 'availableQuantity', e.target.value)}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {caption.trim() && drafts.length === 0 && (
        <p className="cafe-card__meta" style={{ marginTop: '8px' }}>
          No dish prices detected yet. Put each dish on its own line with a price like{' '}
          <code>Chicken Biryani - Rs 450</code>.
        </p>
      )}

      {error && (
        <p role="alert" className="form-error" style={{ marginTop: '8px' }}>
          {error}
        </p>
      )}
    </div>
  );
}

export default SocialCaptionImporter;
