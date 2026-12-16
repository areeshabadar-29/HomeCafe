import { useState } from 'react';
import { formatCurrency } from '../../utils/format';
import { formatCustomizationSummary, getLocalDateKey } from '../../utils/storefront';
import {
  formatPaymentMethod,
  formatPaymentStatus,
  getPaymentStatusTone,
} from '../../utils/savedDetails';
import { useLanguage } from '../../context/LanguageContext.jsx';

function formatClock(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatOrderSchedule(order, todayKey) {
  const parts = [];
  parts.push(order.fulfillmentType === 'DELIVERY' ? 'Delivery' : 'Pickup');
  if (order.scheduledDate) {
    parts.push(order.scheduledDate === todayKey ? 'Today' : order.scheduledDate);
  }
  if (order.deliverySlot) {
    parts.push(order.deliverySlot);
  }
  return parts.join(' · ');
}

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function printKitchenTicket(cafeName, order, todayKey) {
  const win = window.open('', '_blank', 'width=380,height=600');
  if (!win) return;

  const itemsHtml = (order.items || [])
    .map((item) => {
      const custom = formatCustomizationSummary(item.customizations);
      return `<tr>
        <td style="padding:4px 0;vertical-align:top;"><strong>${Number(item.quantity)}×</strong> ${escapeHtml(
        item.name || 'Dish'
      )}${custom ? `<div style="font-size:11px;color:#444;">${escapeHtml(custom)}</div>` : ''}</td>
        <td style="padding:4px 0;text-align:right;white-space:nowrap;">${escapeHtml(
          formatCurrency(item.lineTotal ?? Number(item.unitPrice || 0) * Number(item.quantity || 1))
        )}</td>
      </tr>`;
    })
    .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Kitchen Ticket #${escapeHtml(order.orderNumber)}</title>
  <style>
    body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; margin: 16px; color: #111; max-width: 320px; }
    h1 { font-size: 16px; margin: 0 0 4px; text-transform: uppercase; }
    p { margin: 3px 0; font-size: 12px; }
    hr { border: none; border-top: 1px dashed #666; margin: 10px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .total { font-size: 14px; font-weight: 700; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <h1>${escapeHtml(cafeName || 'HomeCafe Kitchen')}</h1>
  <p><strong>ORDER #${escapeHtml(order.orderNumber)}</strong> · ${escapeHtml(formatClock(order.createdAt))}</p>
  <p>Customer: ${escapeHtml(order.customer?.name || 'Customer')}</p>
  <p>${escapeHtml(formatOrderSchedule(order, todayKey))}</p>
  ${
    order.fulfillmentType === 'DELIVERY' && order.deliveryAddress
      ? `<p>Address: ${escapeHtml(order.deliveryAddress)}</p>`
      : ''
  }
  ${order.notes ? `<p><strong>Note:</strong> ${escapeHtml(order.notes)}</p>` : ''}
  <hr />
  <table><tbody>${itemsHtml}</tbody></table>
  <hr />
  <div class="total"><span>TOTAL</span><span>${escapeHtml(formatCurrency(order.total))}</span></div>
  <p style="margin-top:6px;">Payment: ${escapeHtml(formatPaymentMethod(order.paymentMethod))} (${escapeHtml(
    formatPaymentStatus(order.paymentStatus, order.paymentMethod)
  )})</p>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

function canDropToColumn(orderStatus, columnKey) {
  if (columnKey === 'cooking') {
    return orderStatus === 'PLACED' || orderStatus === 'ACCEPTED';
  }
  if (columnKey === 'ready') {
    return orderStatus === 'PLACED' || orderStatus === 'ACCEPTED' || orderStatus === 'COOKING';
  }
  if (columnKey === 'delivered') {
    return orderStatus === 'READY';
  }
  return false;
}

const COLUMN_TARGET_STATUS = {
  cooking: 'COOKING',
  ready: 'READY',
  delivered: 'DELIVERED',
};

function OwnerOrderBoard({
  cafe,
  orders,
  drivers = [],
  unreadByOrder = {},
  analytics,
  planName,
  busyId,
  onTransitionOrder,
  onConfirmPayment,
  onAssignDriver,
  onRespondProposedFee,
  onOpenChat,
  onRefresh,
  onOpenSubscription,
  onTogglePauseOrders,
  togglingPause,
  soundEnabled,
  onToggleSound,
  onTestSound,
  flashActive,
  newOrderBanner,
  onDismissNewOrderBanner,
  newlyArrivedIds,
}) {
  const [dragOrderId, setDragOrderId] = useState(null);
  const [dragOrderStatus, setDragOrderStatus] = useState(null);
  const [hoverCol, setHoverCol] = useState(null);
  const [dragHint, setDragHint] = useState('');
  const [selectedDriverByOrder, setSelectedDriverByOrder] = useState({});
  const { t } = useLanguage();

  const todayKey = getLocalDateKey();

  const assignableDrivers = drivers.filter((d) => d.approvedForThisCafe);

  const newOrders = orders.filter((o) => o.status === 'PLACED' || o.status === 'ACCEPTED');
  const cookingOrders = orders.filter((o) => o.status === 'COOKING');
  const readyOrders = orders.filter(
    (o) => o.status === 'READY' || o.status === 'ASSIGNED' || o.status === 'PICKED_UP'
  );
  const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');
  const closedOrders = orders.filter(
    (o) => o.status === 'REJECTED' || o.status === 'CANCELLED'
  );

  function handleDragStart(e, order) {
    setDragHint('');
    setDragOrderId(order.id);
    setDragOrderStatus(order.status);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', order.id);
    }
  }

  function handleDragEnd() {
    setDragOrderId(null);
    setDragOrderStatus(null);
    setHoverCol(null);
  }

  function handleDragOver(e, columnKey) {
    e.preventDefault();
    if (hoverCol !== columnKey) {
      setHoverCol(columnKey);
    }
  }

  function handleDragLeave(e, columnKey) {
    if (!e.currentTarget.contains(e.relatedTarget) && hoverCol === columnKey) {
      setHoverCol(null);
    }
  }

  async function handleDrop(e, columnKey) {
    e.preventDefault();
    setHoverCol(null);
    const droppedId = e.dataTransfer?.getData('text/plain') || dragOrderId;
    setDragOrderId(null);
    setDragOrderStatus(null);

    if (!droppedId) return;
    const order = orders.find((o) => o.id === droppedId);
    if (!order) return;

    const targetStatus = COLUMN_TARGET_STATUS[columnKey];
    if (!targetStatus || !canDropToColumn(order.status, columnKey)) {
      setDragHint(
        `Ticket #${order.orderNumber} (${order.status}) cannot skip straight to ${columnKey}. Move it step by step.`
      );
      return;
    }

    setDragHint('');
    await onTransitionOrder(order.id, targetStatus);
  }

  function renderTicket(o, columnKey) {
    const isFresh = newlyArrivedIds.includes(o.id);
    const isDraggable = columnKey !== 'delivered' && busyId !== o.id;
    const isDragging = dragOrderId === o.id;

    return (
      <article
        key={o.id}
        draggable={isDraggable}
        onDragStart={(e) => handleDragStart(e, o)}
        onDragEnd={handleDragEnd}
        className={`rail-card ${isFresh ? 'rail-card--new' : ''} ${
          isDragging ? 'rail-card--dragging' : ''
        }`}
      >
        <div className="rail-card__accent" />
        <div className="rail-card__body">
          <div className="rail-card__top">
            <strong className="tabular-nums">
              #{o.orderNumber} {o.customer?.name || 'Customer'}
            </strong>
            <span className="tabular-nums">
              {isDraggable ? '⋮⋮ ' : ''}
              {formatClock(o.createdAt)}
            </span>
          </div>

          <p className="rail-card__slot">{formatOrderSchedule(o, todayKey)}</p>

          <ul className="rail-card__item-list">
            {(o.items || []).map((item) => {
              const customSummary = formatCustomizationSummary(item.customizations);
              return (
                <li key={item.id}>
                  <span>
                    <strong className="tabular-nums">{item.quantity}×</strong> {item.name || 'Dish'}
                  </span>
                  {customSummary && <small className="rail-card__custom">{customSummary}</small>}
                </li>
              );
            })}
          </ul>

          {o.fulfillmentType === 'DELIVERY' && o.deliveryAddress && (
            <p className="rail-card__meta">Deliver to: {o.deliveryAddress}</p>
          )}
          {o.notes && <p className="rail-card__note">Note: {o.notes}</p>}

          <div className="rail-card__payment-row">
            <p className="rail-card__total tabular-nums">{formatCurrency(o.total)}</p>
            <span
              className={`payment-status-pill payment-status-pill--${getPaymentStatusTone(
                o.paymentStatus
              )}`}
            >
              {formatPaymentMethod(o.paymentMethod)} ·{' '}
              {formatPaymentStatus(o.paymentStatus, o.paymentMethod)}
            </span>
          </div>

          {onConfirmPayment &&
            o.paymentMethod === 'CASH_ON_DELIVERY' &&
            String(o.paymentStatus || 'PENDING').toUpperCase() !== 'PAID' &&
            o.status !== 'CANCELLED' &&
            o.status !== 'REJECTED' && (
              <div style={{ marginBottom: '6px' }}>
                <button
                  type="button"
                  className="rail-btn-secondary"
                  disabled={busyId === o.id}
                  onClick={() => onConfirmPayment(o.id)}
                >
                  {busyId === o.id ? 'Updating…' : 'Mark cash paid'}
                </button>
              </div>
            )}

          <div className="rail-card__utility-row">
            {onOpenChat && (
              <button
                type="button"
                className="rail-btn-secondary"
                onClick={() => onOpenChat(o)}
              >
                Chat
                {unreadByOrder[o.id] > 0 && (
                  <span className="topbar-badge tabular-nums" style={{ marginLeft: '6px' }}>
                    {unreadByOrder[o.id]}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              className="rail-btn-secondary"
              onClick={() => printKitchenTicket(cafe?.name, o, todayKey)}
            >
              Print ticket
            </button>
          </div>

          {columnKey === 'new' && (
            <div className="rail-card__actions">
              <button
                type="button"
                className="rail-btn-primary"
                disabled={busyId === o.id}
                onClick={() => onTransitionOrder(o.id, 'COOKING')}
              >
                Accept &amp; cook
              </button>
              {o.status === 'PLACED' && (
                <button
                  type="button"
                  className="rail-btn-secondary"
                  disabled={busyId === o.id}
                  onClick={() => onTransitionOrder(o.id, 'ACCEPTED')}
                >
                  Accept
                </button>
              )}
              <button
                type="button"
                className="rail-btn-reject"
                disabled={busyId === o.id}
                onClick={() => onTransitionOrder(o.id, 'REJECTED')}
              >
                Reject
              </button>
            </div>
          )}

          {columnKey === 'cooking' && (
            <div className="rail-card__actions">
              <button
                type="button"
                className="rail-btn-primary"
                disabled={busyId === o.id}
                onClick={() => onTransitionOrder(o.id, 'READY')}
              >
                {busyId === o.id ? 'Updating…' : 'Mark ready'}
              </button>
            </div>
          )}

          {columnKey === 'ready' && (
            <div className="rail-card__actions" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              {o.delivery?.driver ? (
                <div className="rail-driver-box">
                  <strong>
                    Driver: {o.delivery.driver.name} ({o.status === 'PICKED_UP' ? 'Picked up' : 'Assigned'})
                  </strong>
                  <small>
                    {o.delivery.driver.vehicleType} · {o.delivery.driver.plateNumber}
                  </small>
                  {o.delivery.feeStatus === 'PROPOSED' && o.delivery.proposedFee != null && onRespondProposedFee && (
                    <div style={{ marginTop: '6px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <small style={{ width: '100%' }}>
                        Proposed fee: {formatCurrency(o.delivery.proposedFee)}
                      </small>
                      <button
                        type="button"
                        className="rail-btn-primary"
                        disabled={busyId === o.id}
                        onClick={() => onRespondProposedFee(o.id, 'ACCEPT')}
                      >
                        Accept fee
                      </button>
                      <button
                        type="button"
                        className="rail-btn-secondary"
                        disabled={busyId === o.id}
                        onClick={() => onRespondProposedFee(o.id, 'REJECT')}
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {o.fulfillmentType === 'DELIVERY' && onAssignDriver && (
                    <div className="rail-assign-row">
                      <select
                        aria-label={`Select driver for order ${o.orderNumber}`}
                        value={selectedDriverByOrder[o.id] || ''}
                        onChange={(e) =>
                          setSelectedDriverByOrder((prev) => ({
                            ...prev,
                            [o.id]: e.target.value,
                          }))
                        }
                      >
                        <option value="">
                          {assignableDrivers.length > 0
                            ? 'Pick approved driver…'
                            : 'No approved drivers yet'}
                        </option>
                        {assignableDrivers.map((d) => (
                          <option key={d.userId} value={d.userId}>
                            {d.name} ({d.vehicleType}
                            {d.isOnline ? ' · Online' : ' · Offline'})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="rail-btn-secondary"
                        disabled={busyId === o.id || !selectedDriverByOrder[o.id]}
                        onClick={() => onAssignDriver(o.id, selectedDriverByOrder[o.id])}
                      >
                        Assign driver
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    className="rail-btn-primary"
                    disabled={busyId === o.id}
                    onClick={() => onTransitionOrder(o.id, 'DELIVERED')}
                  >
                    {busyId === o.id ? 'Updating…' : 'Mark delivered'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }

  const columns = [
    { key: 'new', title: 'New', items: newOrders, emptyText: 'No incoming orders' },
    { key: 'cooking', title: 'Cooking', items: cookingOrders, emptyText: 'Nothing on the stove' },
    { key: 'ready', title: 'Ready / Out', items: readyOrders, emptyText: 'No orders waiting' },
    {
      key: 'delivered',
      title: 'Delivered',
      items: deliveredOrders.slice(0, 10),
      emptyText: 'None completed yet',
    },
  ];

  return (
    <section className={`order-rail ${flashActive ? 'order-rail--flash' : ''}`}>
      <div className="order-rail__header">
        <div>
          <h2>{t('ownerOrders')}</h2>
          <p>
            {cafe.name}
            {cafe.autoAcceptOrders ? ' · Auto-accept ON' : ''}
            {cafe.dailyOrderLimit ? ` · Daily limit: ${cafe.dailyOrderLimit}` : ''}
          </p>
        </div>

        <div className="order-rail__stats">
          <button
            type="button"
            role="switch"
            aria-checked={!cafe.isActive}
            disabled={togglingPause}
            onClick={onTogglePauseOrders}
            className={`kitchen-switch ${!cafe.isActive ? 'kitchen-switch--paused' : ''}`}
          >
            <span className="kitchen-switch__track" aria-hidden="true">
              <span className="kitchen-switch__thumb" />
            </span>
            <span>{cafe.isActive ? t('ownerPauseBtn') : t('ownerResumeBtn')}</span>
          </button>

          <button
            type="button"
            aria-pressed={soundEnabled}
            className="rail-refresh-btn"
            onClick={onToggleSound}
          >
            🔔 {soundEnabled ? t('ownerSoundOn') : t('ownerSoundOff')}
          </button>

          <button
            type="button"
            className="rail-refresh-btn"
            onClick={onTestSound}
            title={t('ownerTestBell')}
          >
            🔊 {t('ownerTestBell')}
          </button>

          <div className="rail-stat">
            <span>Today:</span>
            <strong className="tabular-nums">{analytics?.today?.orderCount ?? 0}</strong>
          </div>
          <div className="rail-stat">
            <span>Sales:</span>
            <strong className="tabular-nums">{formatCurrency(analytics?.today?.sales ?? 0)}</strong>
          </div>
          <button type="button" className="rail-plan-btn" onClick={onOpenSubscription}>
            {planName} plan
          </button>
          <button type="button" className="rail-refresh-btn" onClick={onRefresh}>
            Refresh
          </button>
        </div>
      </div>

      {newOrderBanner && (
        <div className="new-order-banner" role="status" aria-live="assertive">
          <strong>{newOrderBanner}</strong>
          <button
            type="button"
            className="rail-refresh-btn"
            onClick={onDismissNewOrderBanner}
          >
            Dismiss
          </button>
        </div>
      )}

      {dragHint && (
        <p className="rail-drag-hint" role="status">
          {dragHint}
        </p>
      )}

      <div className="order-rail__divider" />

      <div className="order-rail__columns">
        {columns.map((col) => {
          const isValidTarget = dragOrderStatus
            ? canDropToColumn(dragOrderStatus, col.key)
            : false;
          const isDropHovered = hoverCol === col.key;

          return (
            <div
              key={col.key}
              className={`rail-col ${
                isDropHovered && isValidTarget
                  ? 'rail-col--drop-target'
                  : isDropHovered && dragOrderStatus
                    ? 'rail-col--drop-invalid'
                    : ''
              }`}
              onDragOver={(e) => handleDragOver(e, col.key)}
              onDragLeave={(e) => handleDragLeave(e, col.key)}
              onDrop={(e) => handleDrop(e, col.key)}
            >
              <h3 className="tabular-nums">
                {col.title} ({col.key === 'delivered' ? deliveredOrders.length : col.items.length})
              </h3>
              {col.items.length === 0 ? (
                <p className="rail-empty">{col.emptyText}</p>
              ) : (
                col.items.map((o) => renderTicket(o, col.key))
              )}
            </div>
          );
        })}
      </div>

      {closedOrders.length > 0 && (
        <p className="rail-closed-note tabular-nums">
          Rejected / Cancelled orders on record: {closedOrders.length}
        </p>
      )}
    </section>
  );
}

export default OwnerOrderBoard;
