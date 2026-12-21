import menuApi from '../../api/menu.api';
import PlanMeter from '../subscription/PlanMeter.jsx';
import VoiceCommandBar from '../voice/VoiceCommandBar.jsx';
import OwnerOrderBoard from '../order/OwnerOrderBoard.jsx';
import KitchenPrepList from '../order/KitchenPrepList.jsx';
import OrderChatPanel from '../chat/OrderChatPanel.jsx';

export default function OwnerOrdersTab({ dashboard }) {
  const {
    cafe,
    cafeId,
    t,
    navigateTab,
    unreadByOrder,
    orders,
    analytics,
    foods,
    setFoods,
    drivers,
    chatOrder,
    setChatOrder,
    busyId,
    soundEnabled,
    setSoundEnabled,
    flashActive,
    newOrderBanner,
    setNewOrderBanner,
    newlyArrivedIds,
    togglingPause,
    resettingStock,
    quickCutoff,
    setQuickCutoff,
    quickPickup,
    setQuickPickup,
    quickDelivery,
    setQuickDelivery,
    quickAutoAccept,
    setQuickAutoAccept,
    quickDailyLimit,
    setQuickDailyLimit,
    savingQuickSettings,
    planTier,
    planName,
    usage,
    setActiveState,
    loadDashboardData,
    handleOrderTransition,
    handleConfirmPayment,
    handleAssignDriver,
    handleRespondProposedFee,
    handleCafeDriverApproval,
    handleCreateFood,
    handleVoiceOpenAddDish,
    handleFoodQuantityChange,
    handleRepeatYesterday,
    handleTogglePauseOrders,
    handleResetDailyStock,
    handleQuickControlsSave,
    handleTestBell,
    openCheckoutForTier,
  } = dashboard;

  return (
    <div className="kitchen-ops-stack">
      <PlanMeter
        usage={usage}
        planName={planName}
        compact
        onUpgradeClick={() =>
          openCheckoutForTier(planTier === 'FREE' ? 'BASIC' : 'PRO', { switchToSubTab: true })
        }
      />

      <VoiceCommandBar
        onOpenAddDishForm={handleVoiceOpenAddDish}
        onExecuteMarkSoldOut={async (foodId) => {
          const updated = await menuApi.setFoodAvailableToday(cafeId, foodId, false);
          setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
        }}
        onUndoMarkSoldOut={async (foodId) => {
          const restored = await menuApi.setFoodAvailableToday(cafeId, foodId, true);
          setFoods((prev) => prev.map((f) => (f.id === restored.id ? restored : f)));
        }}
        onExecuteMarkOrderReady={async (orderId) => {
          await handleOrderTransition(orderId, 'READY');
        }}
        onExecuteAddDish={async (fields) => handleCreateFood(fields)}
        onUndoAddDish={async (foodId) => {
          await menuApi.deleteFood(cafeId, foodId);
          setFoods((prev) => prev.filter((f) => f.id !== foodId));
        }}
        onExecuteUpdatePrice={async (foodId, nextPrice) => {
          const updated = await menuApi.updateFood(cafeId, foodId, { price: String(nextPrice) });
          setFoods((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
        }}
        onExecuteRepeatMenu={async () => {
          await handleRepeatYesterday();
        }}
        onExecuteSetKitchenActive={async (nextActive) => {
          await setActiveState(cafe.id, nextActive);
        }}
      />

      {!cafe.isActive && (
        <div className="alert-banner alert-banner--danger" role="status">
          All orders are currently paused. Flip the &ldquo;All orders paused&rdquo; switch below
          when you are ready to accept new orders again.
        </div>
      )}

      <OwnerOrderBoard
        cafe={cafe}
        orders={orders}
        drivers={drivers}
        unreadByOrder={unreadByOrder}
        analytics={analytics}
        planName={planName}
        busyId={busyId}
        onTransitionOrder={handleOrderTransition}
        onConfirmPayment={handleConfirmPayment}
        onAssignDriver={handleAssignDriver}
        onRespondProposedFee={handleRespondProposedFee}
        onOpenChat={setChatOrder}
        onRefresh={loadDashboardData}
        onOpenSubscription={() => navigateTab('subscription')}
        onTogglePauseOrders={handleTogglePauseOrders}
        togglingPause={togglingPause}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onTestSound={handleTestBell}
        flashActive={flashActive}
        newOrderBanner={newOrderBanner}
        onDismissNewOrderBanner={() => setNewOrderBanner('')}
        newlyArrivedIds={newlyArrivedIds}
      />

      {chatOrder && (
        <OrderChatPanel
          orderId={chatOrder.id}
          defaultType="CUSTOMER_OWNER"
          title={`Chat · Order #${chatOrder.orderNumber} (${chatOrder.customer?.name || 'Customer'})`}
          onClose={() => setChatOrder(null)}
        />
      )}

      <KitchenPrepList orders={orders} />

      <section className="panel-card" aria-labelledby="owner-drivers-heading">
        <div className="section-header">
          <div>
            <h2 id="owner-drivers-heading" style={{ margin: 0 }}>
              Delivery drivers ({drivers.length})
            </h2>
            <p className="cafe-card__meta">
              Approve drivers for <strong>{cafe.name}</strong> only (Super Admin approvals apply
              across all kitchens).
            </p>
          </div>
        </div>
        {drivers.length === 0 ? (
          <p className="cafe-card__meta" style={{ marginTop: '0.5rem' }}>
            No drivers have signed up yet. Drivers can register at{' '}
            <span className="mono">/driver/signup</span>.
          </p>
        ) : (
          <div className="table-scroll" style={{ marginTop: '0.75rem' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Vehicle</th>
                  <th>Availability</th>
                  <th>Approval</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {drivers.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.name}</strong>
                      <div className="cafe-card__meta">{d.phone || d.email}</div>
                    </td>
                    <td>
                      {d.vehicleType} · {d.plateNumber}
                    </td>
                    <td>{d.isOnline ? 'Online' : 'Offline'}</td>
                    <td>
                      {d.isGloballyApproved
                        ? 'Global Approved (All cafés)'
                        : d.cafeApprovalStatus === 'APPROVED'
                          ? 'Approved for your café'
                          : d.approvalStatus === 'REJECTED'
                            ? 'Rejected globally'
                            : 'Pending'}
                    </td>
                    <td>
                      {d.isGloballyApproved ? (
                        <span className="cafe-card__meta">Ready to assign</span>
                      ) : d.approvalStatus === 'REJECTED' ? (
                        <span className="cafe-card__meta">Suspended</span>
                      ) : d.cafeApprovalStatus === 'APPROVED' ? (
                        <button
                          type="button"
                          className="button--danger btn-compact"
                          onClick={() => handleCafeDriverApproval(d.id, 'REJECTED')}
                        >
                          Revoke
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-forest btn-compact"
                          onClick={() => handleCafeDriverApproval(d.id, 'APPROVED')}
                        >
                          Approve for my café
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="kitchen-tools-grid">
        <section className="panel-card" aria-labelledby="quick-stock-heading">
          <div className="section-header">
            <div>
              <h2 id="quick-stock-heading" style={{ margin: 0 }}>
                Quick dish stock &amp; sold-out
              </h2>
              <p className="cafe-card__meta">
                Adjust plates remaining live or mark a dish sold out in one tap.
              </p>
            </div>
            <button
              type="button"
              className="btn-forest btn-compact"
              disabled={resettingStock || foods.length === 0}
              onClick={handleResetDailyStock}
            >
              {resettingStock ? 'Resetting…' : 'Reset daily stock'}
            </button>
          </div>

          {foods.length === 0 ? (
            <p className="cafe-card__meta" style={{ marginTop: '0.75rem' }}>
              No dishes added yet.{' '}
              <button
                type="button"
                className="text-link-btn"
                onClick={() => navigateTab('menu')}
              >
                Add dishes on your daily menu
              </button>
              .
            </p>
          ) : (
            <ul className="quick-stock-list">
              {foods.map((food) => {
                const qty = Number(food.availableQuantity ?? 0);
                const restockQty =
                  Number(food.dailyCapacity || 0) > 0 ? Number(food.dailyCapacity) : 10;
                return (
                  <li key={food.id} className="quick-stock-row">
                    <div className="quick-stock-row__info">
                      <strong>{food.name}</strong>
                      <span className="cafe-card__meta tabular-nums">
                        {qty === 0 ? 'Sold out' : `${qty} left`}
                        {food.dailyCapacity > 0 ? ` / ${food.dailyCapacity} cap` : ''}
                      </span>
                    </div>
                    <div className="quick-stock-row__controls">
                      <button
                        type="button"
                        className="button--secondary stock-stepper__btn"
                        aria-label={`Decrease ${food.name} stock`}
                        disabled={qty <= 0}
                        onClick={() => handleFoodQuantityChange(food.id, Math.max(0, qty - 1))}
                      >
                        −
                      </button>
                      <span className="quick-stock-row__qty tabular-nums">{qty}</span>
                      <button
                        type="button"
                        className="button--secondary stock-stepper__btn"
                        aria-label={`Increase ${food.name} stock`}
                        onClick={() => handleFoodQuantityChange(food.id, qty + 1)}
                      >
                        +
                      </button>
                      {qty > 0 ? (
                        <button
                          type="button"
                          className="button--danger btn-compact"
                          onClick={() => handleFoodQuantityChange(food.id, 0)}
                        >
                          Sold out
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-forest btn-compact"
                          onClick={() => handleFoodQuantityChange(food.id, restockQty)}
                        >
                          Restock ({restockQty})
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel-card" aria-labelledby="quick-settings-heading">
          <h2 id="quick-settings-heading" style={{ marginTop: 0 }}>
            Cutoff &amp; fulfillment settings
          </h2>
          <p className="cafe-card__meta">
            Update today&apos;s order cutoff or switch Pickup and Delivery without leaving the
            kitchen board.
          </p>

          <form onSubmit={handleQuickControlsSave} className="quick-controls-form">
            <div>
              <label htmlFor="quick-cutoff">Order cutoff time (daily)</label>
              <input
                id="quick-cutoff"
                type="time"
                value={quickCutoff}
                onChange={(e) => setQuickCutoff(e.target.value)}
              />
            </div>

            <fieldset className="quick-controls-checks">
              <legend>Fulfillment options</legend>
              <label>
                <input
                  type="checkbox"
                  checked={quickPickup}
                  onChange={(e) => setQuickPickup(e.target.checked)}
                />{' '}
                Pickup from kitchen
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={quickDelivery}
                  onChange={(e) => setQuickDelivery(e.target.checked)}
                />{' '}
                Local delivery
              </label>
            </fieldset>

            <fieldset className="quick-controls-checks">
              <legend>{t('ownerAutoAcceptLabel')}</legend>
              <label>
                <input
                  type="checkbox"
                  checked={quickAutoAccept}
                  onChange={(e) => setQuickAutoAccept(e.target.checked)}
                />{' '}
                {t('ownerAutoAcceptLabel')}
              </label>
              <small className="cafe-card__meta">{t('ownerAutoAcceptHint')}</small>
            </fieldset>

            <div>
              <label htmlFor="quick-daily-limit">{t('ownerDailyLimitLabel')}</label>
              <input
                id="quick-daily-limit"
                type="number"
                min="1"
                max="10000"
                placeholder={t('ownerDailyLimitPlaceholder')}
                value={quickDailyLimit}
                onChange={(e) => setQuickDailyLimit(e.target.value)}
              />
              <small className="cafe-card__meta">{t('ownerDailyLimitHint')}</small>
            </div>

            <button type="submit" className="btn-forest" disabled={savingQuickSettings}>
              {savingQuickSettings ? t('saving') : 'Save kitchen rules'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
