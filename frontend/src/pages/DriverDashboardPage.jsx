import { useState, useEffect, useCallback } from 'react';
import driverApi from '../api/driver.api';
import orderApi from '../api/order.api';
import { useSocket } from '../context/SocketContext.jsx';
import OrderStatusBadge from '../components/order/OrderStatusBadge.jsx';
import OrderChatPanel from '../components/chat/OrderChatPanel.jsx';
import { formatCurrency, formatDate } from '../utils/format';
import { toSafePhoneHref } from '../utils/safeUrl';
import { formatPaymentMethod, formatPaymentStatus } from '../utils/savedDetails';

const VEHICLE_OPTIONS = [
  { value: 'BIKE', label: 'Motorbike' },
  { value: 'SCOOTER', label: 'Scooter' },
  { value: 'BICYCLE', label: 'Bicycle' },
  { value: 'CAR', label: 'Car' },
  { value: 'VAN', label: 'Van' },
];

function DriverDashboardPage() {
  const { socket, unreadByOrder } = useSocket();
  const [profile, setProfile] = useState(null);
  const [pool, setPool] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [openChatOrderId, setOpenChatOrderId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [proposedFees, setProposedFees] = useState({});
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({ vehicleType: 'BIKE', plateNumber: '' });
  const [savingVehicle, setSavingVehicle] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [me, myDeliveries] = await Promise.all([
        driverApi.getMyProfile(),
        driverApi.listMyDeliveries(),
      ]);
      setProfile(me);
      setDeliveries(myDeliveries);

      if (me.canDeliver) {
        const available = await driverApi.listPool();
        setPool(available);
      } else {
        setPool([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load driver dashboard.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  // Live Socket.IO updates for assigned deliveries
  useEffect(() => {
    if (!socket) return undefined;
    function handleOrderStatus() {
      loadAll(true);
    }
    socket.on('order:status', handleOrderStatus);
    return () => {
      socket.off('order:status', handleOrderStatus);
    };
  }, [socket, loadAll]);

  // Poll pool & active deliveries every 8s while approved and online
  useEffect(() => {
    if (!profile?.isOnline) return undefined;
    const timer = setInterval(() => loadAll(true), 8000);
    return () => clearInterval(timer);
  }, [profile?.isOnline, loadAll]);

  async function handleToggleOnline() {
    if (!profile) return;
    setTogglingOnline(true);
    setError('');
    setNotice('');
    try {
      const updated = await driverApi.setOnlineStatus(!profile.isOnline);
      setProfile(updated);
      setNotice(
        updated.isOnline
          ? 'You are online — ready orders are now visible.'
          : 'You are now offline.'
      );
      if (updated.isOnline) {
        const available = await driverApi.listPool();
        setPool(available);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not change online status.');
    } finally {
      setTogglingOnline(false);
    }
  }

  async function handleUpdateLocation() {
    if (!navigator.geolocation) {
      setError('GPS location is not supported on this browser.');
      return;
    }
    setUpdatingLocation(true);
    setError('');
    setNotice('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          await driverApi.updateLocation(lat, lng);
          setProfile((prev) => (prev ? { ...prev, lastLat: lat, lastLng: lng } : prev));
          setNotice(`Location updated (${lat.toFixed(4)}, ${lng.toFixed(4)}).`);
        } catch (err) {
          setError(err.response?.data?.message || 'Could not update location.');
        } finally {
          setUpdatingLocation(false);
        }
      },
      () => {
        setError('Could not read GPS location. Check browser location permissions.');
        setUpdatingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleAcceptPoolOrder(orderId) {
    setBusyOrderId(orderId);
    setError('');
    setNotice('');
    try {
      const proposed = proposedFees[orderId];
      await driverApi.acceptOrder(orderId, {
        ...(proposed !== undefined && proposed !== '' ? { proposedFee: proposed } : {}),
      });
      setNotice('Delivery accepted! Customer address and phone are now unlocked below.');
      await loadAll(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not accept order.');
      await loadAll(true);
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleDeliveryStatus(orderId, nextStatus) {
    setBusyOrderId(orderId);
    setError('');
    setNotice('');
    try {
      await driverApi.updateDeliveryStatus(orderId, nextStatus);
      setNotice(
        nextStatus === 'PICKED_UP'
          ? 'Marked as Picked Up! Customer has been notified.'
          : 'Marked as Delivered! Great job.'
      );
      await loadAll(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update delivery status.');
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleProposeFee(orderId) {
    const val = proposedFees[orderId];
    if (val === undefined || val === '' || Number(val) < 0) {
      setError('Enter a valid proposed delivery fee amount.');
      return;
    }
    setBusyOrderId(orderId);
    setError('');
    setNotice('');
    try {
      await driverApi.proposeFee(orderId, Number(val));
      setNotice(`Proposed delivery fee of PKR ${val} sent to customer and kitchen.`);
      await loadAll(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not propose fee.');
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleConfirmCashCollected(orderId) {
    setBusyOrderId(orderId);
    setError('');
    setNotice('');
    try {
      await orderApi.confirmPaymentCollected(orderId);
      setNotice('Cash payment marked as collected.');
      await loadAll(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not confirm payment collection.');
    } finally {
      setBusyOrderId(null);
    }
  }

  function openVehicleEditor() {
    setVehicleForm({
      vehicleType: profile?.vehicleType || 'BIKE',
      plateNumber: profile?.plateNumber || '',
    });
    setEditingVehicle(true);
    setError('');
    setNotice('');
  }

  async function handleSaveVehicle(e) {
    e.preventDefault();
    const plate = vehicleForm.plateNumber.trim();
    if (plate.length < 2) {
      setError('Please enter a valid vehicle plate number.');
      return;
    }
    setSavingVehicle(true);
    setError('');
    setNotice('');
    try {
      const updated = await driverApi.updateMyProfile({
        vehicleType: vehicleForm.vehicleType,
        plateNumber: plate.toUpperCase(),
      });
      setProfile(updated);
      setEditingVehicle(false);
      setNotice('Vehicle details updated.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update vehicle details.');
    } finally {
      setSavingVehicle(false);
    }
  }

  if (loading) {
    return <p className="container storefront">Loading driver dashboard…</p>;
  }

  const activeDeliveries = deliveries.filter((d) => d.status !== 'DELIVERED');
  const completedDeliveries = deliveries.filter((d) => d.status === 'DELIVERED');

  return (
    <div className="container storefront" style={{ maxWidth: 920 }}>
      <div className="section-header">
        <div>
          <p className="cafe-card__meta">
            Driver Workspace · {profile?.vehicleType} · {profile?.plateNumber}
          </p>
          <h1>Delivery dashboard</h1>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="button--secondary"
            onClick={() => (editingVehicle ? setEditingVehicle(false) : openVehicleEditor())}
          >
            {editingVehicle ? 'Close vehicle' : 'Edit vehicle'}
          </button>
          <button
            type="button"
            className="button--secondary"
            disabled={updatingLocation}
            onClick={handleUpdateLocation}
          >
            {updatingLocation ? 'Updating GPS…' : 'Update GPS'}
          </button>
          <button type="button" className="button--secondary" onClick={() => loadAll(true)}>
            Refresh
          </button>
        </div>
      </div>

      {editingVehicle && (
        <form
          className="panel-card driver-vehicle-form"
          onSubmit={handleSaveVehicle}
          style={{ marginTop: '0.85rem' }}
        >
          <div className="driver-vehicle-form__fields">
            <div>
              <label htmlFor="driver-vehicle-type">Vehicle type</label>
              <select
                id="driver-vehicle-type"
                value={vehicleForm.vehicleType}
                onChange={(e) =>
                  setVehicleForm((prev) => ({ ...prev, vehicleType: e.target.value }))
                }
              >
                {VEHICLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="driver-plate-number">Number plate</label>
              <input
                id="driver-plate-number"
                type="text"
                maxLength={40}
                placeholder="e.g. LEB-2735"
                value={vehicleForm.plateNumber}
                onChange={(e) =>
                  setVehicleForm((prev) => ({ ...prev, plateNumber: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="driver-vehicle-form__actions">
            <button type="submit" disabled={savingVehicle}>
              {savingVehicle ? 'Saving…' : 'Save vehicle'}
            </button>
            <button
              type="button"
              className="button--secondary"
              disabled={savingVehicle}
              onClick={() => setEditingVehicle(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Approval status banner */}
      {profile && !profile.canDeliver && (
        <div
          className={`alert-banner ${
            profile.approvalStatus === 'REJECTED' ? 'alert-banner--danger' : ''
          }`}
          role="status"
          style={{ marginTop: '1rem' }}
        >
          {profile.approvalStatus === 'REJECTED' ? (
            <strong>Your driver account is currently rejected by administration.</strong>
          ) : (
            <>
              <strong>Account pending approval.</strong> Ask a HomeCafe Super Admin (for all
              kitchens) or a Café Owner (for their kitchen) to approve your profile before you can
              go online and accept deliveries.
            </>
          )}
        </div>
      )}

      {profile?.canDeliver && (
        <section className="panel-card driver-status-bar" style={{ marginTop: '1rem' }}>
          <div>
            <strong>
              {profile.isGloballyApproved
                ? 'Approved for all HomeCafe kitchens'
                : `Approved for ${profile.approvedCafes.length} kitchen${
                    profile.approvedCafes.length === 1 ? '' : 's'
                  }`}
            </strong>
            <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
              {profile.isGloballyApproved
                ? 'Super Admin global approval active.'
                : profile.approvedCafes.map((c) => c.cafeName).filter(Boolean).join(', ')}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={profile.isOnline}
            disabled={togglingOnline}
            onClick={handleToggleOnline}
            className={`driver-online-btn ${
              profile.isOnline ? 'btn-forest' : 'button--secondary'
            }`}
          >
            {togglingOnline
              ? 'Updating…'
              : profile.isOnline
                ? 'Online · Accepting deliveries'
                : 'Offline · Tap to go online'}
          </button>
        </section>
      )}

      {error && (
        <p role="alert" className="form-error" style={{ marginTop: '0.75rem' }}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="form-notice" style={{ marginTop: '0.75rem' }}>
          {notice}
        </p>
      )}

      {/* Active Assigned Deliveries */}
      <section className="panel-card" style={{ marginTop: '1.25rem' }}>
        <h2 style={{ marginTop: 0 }}>My active deliveries ({activeDeliveries.length})</h2>
        {activeDeliveries.length === 0 ? (
          <p className="cafe-card__meta">No active deliveries right now.</p>
        ) : (
          <div className="driver-card-list">
            {activeDeliveries.map((d) => (
              <article key={d.assignmentId} className="driver-delivery-card">
                <div className="section-header">
                  <strong>
                    Order #{d.orderNumber} · {d.cafe?.name}
                  </strong>
                  <OrderStatusBadge status={d.orderStatus} />
                </div>

                <div className="driver-address-grid">
                  <div className="driver-address-box">
                    <span className="driver-address-box__label">Pickup (Kitchen)</span>
                    <strong>{d.cafe?.name}</strong>
                    <p>{d.cafe?.address || 'Kitchen address not specified'}</p>
                    {d.cafe?.ownerPhone && (
                      <a href={toSafePhoneHref(d.cafe.ownerPhone)} className="text-link">
                        Call kitchen: {d.cafe.ownerPhone}
                      </a>
                    )}
                  </div>

                  <div className="driver-address-box">
                    <span className="driver-address-box__label">Drop-off (Customer)</span>
                    <strong>{d.customer?.name}</strong>
                    <p>{d.customer?.deliveryAddress || 'Address provided'}</p>
                    {d.customer?.deliveryNote && (
                      <p className="cafe-card__meta">Note: {d.customer.deliveryNote}</p>
                    )}
                    {d.customer?.phone && (
                      <a href={toSafePhoneHref(d.customer.phone)} className="text-link">
                        Call customer: {d.customer.phone}
                      </a>
                    )}
                  </div>
                </div>

                <p className="cafe-card__meta" style={{ marginTop: '0.5rem' }}>
                  Items: {d.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')} ·{' '}
                  {formatPaymentMethod(d.paymentMethod)} (
                  <strong>{formatPaymentStatus(d.paymentStatus, d.paymentMethod)}</strong>) · Total{' '}
                  <strong className="tabular-nums">{formatCurrency(d.orderTotal)}</strong> · Fee{' '}
                  <strong className="tabular-nums">{formatCurrency(d.deliveryFee)}</strong>
                  {d.feeStatus === 'PROPOSED' && d.proposedFee != null
                    ? ` (Proposed: ${formatCurrency(d.proposedFee)} — awaiting approval)`
                    : ''}
                </p>

                {/* Optional delivery fee proposal */}
                <div className="driver-fee-row">
                  <input
                    type="number"
                    min="0"
                    step="10"
                    placeholder="Propose fee (PKR)"
                    aria-label={`Propose delivery fee for order ${d.orderNumber}`}
                    value={proposedFees[d.orderId] ?? ''}
                    onChange={(e) =>
                      setProposedFees((p) => ({ ...p, [d.orderId]: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="button--secondary btn-compact"
                    disabled={busyOrderId === d.orderId}
                    onClick={() => handleProposeFee(d.orderId)}
                  >
                    Propose fee
                  </button>
                </div>

                {/* Big one-tap status buttons */}
                <div className="driver-big-actions">
                  {d.orderStatus === 'ASSIGNED' && (
                    <button
                      type="button"
                      className="btn-primary driver-big-btn"
                      disabled={busyOrderId === d.orderId}
                      onClick={() => handleDeliveryStatus(d.orderId, 'PICKED_UP')}
                    >
                      {busyOrderId === d.orderId ? 'Updating…' : 'Mark Picked Up'}
                    </button>
                  )}
                  {d.orderStatus === 'PICKED_UP' && (
                    <button
                      type="button"
                      className="btn-forest driver-big-btn"
                      disabled={busyOrderId === d.orderId}
                      onClick={() => handleDeliveryStatus(d.orderId, 'DELIVERED')}
                    >
                      {busyOrderId === d.orderId ? 'Updating…' : 'Mark Delivered'}
                    </button>
                  )}
                  {d.paymentMethod === 'CASH_ON_DELIVERY' && d.paymentStatus !== 'PAID' && (
                    <button
                      type="button"
                      className="button--secondary driver-big-btn"
                      disabled={busyOrderId === d.orderId}
                      onClick={() => handleConfirmCashCollected(d.orderId)}
                    >
                      Confirm cash collected
                    </button>
                  )}
                  <button
                    type="button"
                    className="button--secondary driver-big-btn"
                    onClick={() =>
                      setOpenChatOrderId((prev) => (prev === d.orderId ? null : d.orderId))
                    }
                  >
                    {openChatOrderId === d.orderId ? 'Hide chat' : 'Chat with customer'}
                    {unreadByOrder[d.orderId] > 0 && (
                      <span className="topbar-badge tabular-nums" style={{ marginLeft: '6px' }}>
                        {unreadByOrder[d.orderId]}
                      </span>
                    )}
                  </button>
                </div>

                {openChatOrderId === d.orderId && (
                  <div style={{ marginTop: '12px' }}>
                    <OrderChatPanel
                      orderId={d.orderId}
                      defaultType="CUSTOMER_DRIVER"
                      title={`Chat · Order #${d.orderNumber} (${d.customer?.name || 'Customer'})`}
                      onClose={() => setOpenChatOrderId(null)}
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Ready Unassigned Orders Pool */}
      <section className="panel-card" style={{ marginTop: '1.25rem' }}>
        <div className="section-header">
          <div>
            <h2 style={{ margin: 0 }}>Ready orders pool ({pool.length})</h2>
            <p className="cafe-card__meta">
              Customer address and phone stay private until you accept a delivery.
            </p>
          </div>
        </div>

        {!profile?.canDeliver ? (
          <p className="cafe-card__meta">Waiting for approval before showing available orders.</p>
        ) : !profile?.isOnline ? (
          <p className="cafe-card__meta">Go online above to accept ready orders from the pool.</p>
        ) : pool.length === 0 ? (
          <p className="cafe-card__meta">No unassigned READY delivery orders right now.</p>
        ) : (
          <div className="driver-card-list" style={{ marginTop: '0.75rem' }}>
            {pool.map((o) => (
              <article key={o.id} className="driver-pool-card">
                <div className="section-header">
                  <div>
                    <strong>
                      Order #{o.orderNumber} · {o.cafe?.name}
                    </strong>
                    <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                      Pickup area: {o.cafe?.locationText || 'Kitchen'} · {o.itemCount}{' '}
                      {o.itemCount === 1 ? 'item' : 'items'}
                      {o.deliverySlot ? ` · ${o.deliverySlot}` : ''}
                    </p>
                  </div>
                  <strong className="tabular-nums">Fee: {formatCurrency(o.deliveryFee)}</strong>
                </div>

                <div className="driver-pool-card__actions">
                  <input
                    type="number"
                    min="0"
                    step="10"
                    placeholder="Optional fee offer (PKR)"
                    aria-label={`Optional delivery fee offer for order ${o.orderNumber}`}
                    value={proposedFees[o.id] ?? ''}
                    onChange={(e) => setProposedFees((p) => ({ ...p, [o.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="btn-forest driver-big-btn"
                    disabled={busyOrderId === o.id}
                    onClick={() => handleAcceptPoolOrder(o.id)}
                  >
                    {busyOrderId === o.id ? 'Accepting…' : 'Accept delivery'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Completed Deliveries */}
      {completedDeliveries.length > 0 && (
        <section className="panel-card" style={{ marginTop: '1.25rem' }}>
          <h2 style={{ marginTop: 0 }}>Completed deliveries ({completedDeliveries.length})</h2>
          <div className="order-list">
            {completedDeliveries.slice(0, 10).map((d) => (
              <div key={d.assignmentId} className="order-list__card" style={{ padding: '12px 14px' }}>
                <div>
                  <strong>
                    #{d.orderNumber} · {d.cafe?.name}
                  </strong>
                  <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                    Delivered {formatDate(d.deliveredAt || d.assignedAt)} · Fee{' '}
                    {formatCurrency(d.deliveryFee)}
                  </p>
                </div>
                <OrderStatusBadge status="DELIVERED" />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default DriverDashboardPage;
