import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import addressApi from '../api/address.api';
import useAuth from '../hooks/useAuth';
import { ListRowSkeleton } from '../components/common/ListState.jsx';
import {
  ADDRESS_LABEL_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  formatAddressLabel,
} from '../utils/savedDetails';

const AddressMapPicker = lazy(() => import('../components/address/AddressMapPicker.jsx'));

const EMPTY_FORM = {
  label: 'HOME',
  addressText: '',
  lat: '',
  lng: '',
  deliveryNote: '',
  isDefault: false,
};

function AddressesPage() {
  const { user, updatePreferences } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await addressApi.listAddresses();
      setAddresses(list);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load your saved addresses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  function openAddForm() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      isDefault: addresses.length === 0,
    });
    setShowForm(true);
    setError('');
    setNotice('');
  }

  function openEditForm(addr) {
    setEditingId(addr.id);
    setForm({
      label: addr.label || 'HOME',
      addressText: addr.addressText || '',
      lat: addr.lat !== null && addr.lat !== undefined ? String(addr.lat) : '',
      lng: addr.lng !== null && addr.lng !== undefined ? String(addr.lng) : '',
      deliveryNote: addr.deliveryNote || '',
      isDefault: Boolean(addr.isDefault),
    });
    setShowForm(true);
    setError('');
    setNotice('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        label: form.label,
        addressText: form.addressText.trim(),
        lat: form.lat !== '' ? Number(form.lat) : null,
        lng: form.lng !== '' ? Number(form.lng) : null,
        deliveryNote: form.deliveryNote.trim() || null,
        isDefault: Boolean(form.isDefault),
      };

      if (editingId) {
        await addressApi.updateAddress(editingId, payload);
        setNotice('Address updated.');
      } else {
        await addressApi.createAddress(payload);
        setNotice('Address saved.');
      }

      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadAddresses();
    } catch (err) {
      const details = err.response?.data?.details;
      setError(details?.[0]?.message || err.response?.data?.message || 'Could not save address.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(addressId) {
    setError('');
    setNotice('');
    try {
      await addressApi.setDefaultAddress(addressId);
      setNotice('Default delivery address updated.');
      await loadAddresses();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not set default address.');
    }
  }

  async function handleDelete(addressId) {
    setError('');
    setNotice('');
    try {
      await addressApi.deleteAddress(addressId);
      setNotice('Address removed.');
      await loadAddresses();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete address.');
    }
  }

  async function handlePaymentMethodSelect(methodValue) {
    setSavingPayment(true);
    setError('');
    setNotice('');
    try {
      await updatePreferences({ defaultPaymentMethod: methodValue });
      setNotice('Default payment method saved for one-tap checkout.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save payment preference.');
    } finally {
      setSavingPayment(false);
    }
  }

  const currentPayment = user?.defaultPaymentMethod || 'CASH_ON_DELIVERY';

  return (
    <div className="container storefront" style={{ maxWidth: 820 }}>
      <div className="section-header">
        <div>
          <h1>Saved addresses &amp; payment</h1>
          <p className="cafe-card__meta">
            Save your delivery spot once so checkout takes one tap.
          </p>
        </div>
        <Link to="/cart" className="text-link">
          Go to tiffin →
        </Link>
      </div>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="form-notice">
          {notice}
        </p>
      )}

      {/* Default Payment Method Preference */}
      <section className="panel-card" style={{ marginBottom: '1.25rem' }}>
        <h2 style={{ marginTop: 0 }}>Default payment method</h2>
        <p className="cafe-card__meta">
          Preselected automatically on checkout. Card numbers and CVV are never stored here.
        </p>
        <div className="payment-choice-grid" role="group" aria-label="Default payment method">
          {PAYMENT_METHOD_OPTIONS.map((opt) => {
            const selected = currentPayment === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                disabled={savingPayment}
                onClick={() => handlePaymentMethodSelect(opt.value)}
                className={`payment-choice-card ${selected ? 'payment-choice-card--active' : ''}`}
              >
                <strong>{opt.label}</strong>
                <span>{opt.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Saved Addresses List & Form */}
      <section className="panel-card">
        <div className="section-header">
          <h2 style={{ margin: 0 }}>Your addresses ({addresses.length})</h2>
          {!showForm && (
            <button type="button" className="btn-primary" onClick={openAddForm}>
              + Add new address
            </button>
          )}
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="address-form" style={{ marginTop: '1rem' }}>
            <div className="checkout-block">
              <span className="checkout-block__label">Label</span>
              <div className="segmented-tabs" role="group" aria-label="Address label">
                {ADDRESS_LABEL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={form.label === opt.value}
                    className={`segmented-tab ${
                      form.label === opt.value ? 'segmented-tab--active' : ''
                    }`}
                    onClick={() => setForm((p) => ({ ...p, label: opt.value }))}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label htmlFor="addr-text">Full delivery address</label>
            <textarea
              id="addr-text"
              rows={2}
              required
              minLength={5}
              placeholder="House/Flat #, Street, Block, Area"
              value={form.addressText}
              onChange={(e) => setForm((p) => ({ ...p, addressText: e.target.value }))}
            />

            <label>Map pin (optional — helps drivers find you faster)</label>
            <Suspense
              fallback={
                <div className="lazy-scene-skeleton" style={{ height: 220 }}>
                  Loading map…
                </div>
              }
            >
              <AddressMapPicker
                lat={form.lat}
                lng={form.lng}
                onChange={(pickedLat, pickedLng) =>
                  setForm((p) => ({ ...p, lat: String(pickedLat), lng: String(pickedLng) }))
                }
              />
            </Suspense>

            <label htmlFor="addr-note">Delivery note (optional)</label>
            <input
              id="addr-note"
              placeholder="e.g. Ring the green gate bell, call on arrival"
              value={form.deliveryNote}
              onChange={(e) => setForm((p) => ({ ...p, deliveryNote: e.target.value }))}
            />

            <label style={{ fontWeight: 400, marginTop: '0.5rem' }}>
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
              />{' '}
              Use as my default delivery address
            </label>

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
              <button type="submit" className="btn-forest" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Update address' : 'Save address'}
              </button>
              <button
                type="button"
                className="button--secondary"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <ListRowSkeleton count={3} />
        ) : addresses.length === 0 && !showForm ? (
          <div className="empty-panel" style={{ marginTop: '1rem' }}>
            <p className="cafe-card__meta">No saved addresses yet.</p>
            <button
              type="button"
              className="btn-primary"
              style={{ marginTop: '0.75rem' }}
              onClick={openAddForm}
            >
              Add your first address
            </button>
          </div>
        ) : (
          <div className="address-card-list" style={{ marginTop: '1rem' }}>
            {addresses.map((addr) => (
              <article
                key={addr.id}
                className={`address-card ${addr.isDefault ? 'address-card--default' : ''}`}
              >
                <div className="address-card__head">
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="address-label-pill">{formatAddressLabel(addr.label)}</span>
                    {addr.isDefault && <span className="address-default-pill">Default</span>}
                  </div>
                  {addr.lat !== null && addr.lng !== null && (
                    <span className="cafe-card__meta tabular-nums">
                      Pin: {Number(addr.lat).toFixed(4)}, {Number(addr.lng).toFixed(4)}
                    </span>
                  )}
                </div>

                <p className="address-card__text">{addr.addressText}</p>
                {addr.deliveryNote && (
                  <p className="cafe-card__meta">Note: {addr.deliveryNote}</p>
                )}

                <div className="address-card__actions">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      className="btn-forest btn-compact"
                      onClick={() => handleSetDefault(addr.id)}
                    >
                      Set default
                    </button>
                  )}
                  <button
                    type="button"
                    className="button--secondary btn-compact"
                    onClick={() => openEditForm(addr)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button--danger btn-compact"
                    onClick={() => handleDelete(addr.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default AddressesPage;
