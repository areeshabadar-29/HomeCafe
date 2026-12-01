import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import CafeForm from '../components/cafe/CafeForm.jsx';
import useCafe from '../hooks/useCafe';

function CafeDashboardPage() {
  const { cafe, hasCafe, loading, updateCafe, setActiveState } = useCafe();
  const [editing, setEditing] = useState(false);

  if (loading) return <p className="container">Loading your café…</p>;
  if (!hasCafe) return <Navigate to="/cafe/create" replace />;

  async function handleUpdate(fields) {
    await updateCafe(cafe.id, fields);
    setEditing(false);
  }

  return (
    <div className="container" style={{ paddingTop: '2rem' }}>
      {cafe.bannerImageUrl && (
        <img
          src={cafe.bannerImageUrl}
          alt=""
          style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 10 }}
        />
      )}

      <header style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginTop: '1rem' }}>
        {cafe.profileImageUrl && (
          <img
            src={cafe.profileImageUrl}
            alt=""
            width={72}
            height={72}
            style={{ borderRadius: '50%', objectFit: 'cover' }}
          />
        )}
        <div>
          <h1 style={{ margin: 0 }}>{cafe.name}</h1>
          <p style={{ margin: 0, color: '#6b7280' }}>
            {cafe.locationText || 'No location set'}
            {!cafe.isActive && ' · Currently closed to customers'}
          </p>
        </div>
      </header>

      {cafe.description && <p>{cafe.description}</p>}

      <dl>
        <dt>Hours</dt>
        <dd>
          {cafe.openingTime && cafe.closingTime
            ? `${cafe.openingTime} – ${cafe.closingTime}`
            : 'Not set'}
        </dd>
        <dt>Fulfillment</dt>
        <dd>
          {[cafe.supportsPickup && 'Pickup', cafe.supportsDelivery && 'Delivery']
            .filter(Boolean)
            .join(' · ')}
        </dd>
      </dl>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button onClick={() => setEditing((v) => !v)}>
          {editing ? 'Cancel edit' : 'Edit café'}
        </button>
        <button onClick={() => setActiveState(cafe.id, !cafe.isActive)}>
          {cafe.isActive ? 'Close café' : 'Reopen café'}
        </button>
        <Link to="/cafe/menu">Manage menu</Link>
        <Link to="/">Back home</Link>
      </div>

      {editing && (
        <section style={{ marginTop: '2rem' }}>
          <h2>Edit café details</h2>
          <CafeForm
            initialValues={{
              name: cafe.name,
              description: cafe.description || '',
              locationText: cafe.locationText || '',
              openingTime: cafe.openingTime || '',
              closingTime: cafe.closingTime || '',
              supportsDelivery: cafe.supportsDelivery,
              supportsPickup: cafe.supportsPickup,
            }}
            onSubmit={handleUpdate}
            submitLabel="Save changes"
          />
        </section>
      )}

      <p style={{ color: '#6b7280', marginTop: '2rem' }}>
        Incoming orders arrive in Phase 7.
      </p>
    </div>
  );
}

export default CafeDashboardPage;
