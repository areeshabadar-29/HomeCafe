import { useState, useEffect, useCallback } from 'react';
import { Link, Navigate } from 'react-router-dom';
import useCafe from '../hooks/useCafe';
import orderApi from '../api/order.api';
import subscriptionApi from '../api/subscription.api';
import CafeForm from '../components/cafe/CafeForm.jsx';
import { formatCurrency, formatDate } from '../utils/format';

function formatClock(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function summarizeOrderItems(items = []) {
  return items.map((i) => `${i.quantity} ${i.name || 'Dish'}`).join(', ');
}

function CafeDashboardPage() {
  const { cafe, hasCafe, loading, updateCafe, setActiveState } = useCafe();

  const [tab, setTab] = useState('rail'); // 'rail' | 'analytics' | 'subscription' | 'settings'
  const [orders, setOrders] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [subData, setSubData] = useState(null);
  const [promotions, setPromotions] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [promoForm, setPromoForm] = useState({ code: '', title: '', discountPercent: '15' });
  const [cardLast4, setCardLast4] = useState('4242');
  const [upgradingTier, setUpgradingTier] = useState(null);

  const cafeId = cafe?.id;

  const loadDashboardData = useCallback(async () => {
    if (!cafeId) return;
    setError('');
    try {
      const [loadedOrders, loadedAnalytics, loadedSub, loadedPromos] = await Promise.all([
        orderApi.listCafeOrders(cafeId),
        orderApi.getCafeAnalytics(cafeId),
        subscriptionApi.getSubscription(cafeId),
        subscriptionApi.listPromotions(cafeId),
      ]);
      setOrders(loadedOrders);
      setAnalytics(loadedAnalytics);
      setSubData(loadedSub);
      setPromotions(loadedPromos);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load kitchen operations.');
    }
  }, [cafeId]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Poll incoming orders every 12s while on the Order Rail tab
  useEffect(() => {
    if (!cafeId || tab !== 'rail') return;
    const timer = setInterval(() => {
      loadDashboardData();
    }, 12000);
    return () => clearInterval(timer);
  }, [cafeId, tab, loadDashboardData]);

  if (loading) return <p className="container storefront">Loading your kitchen…</p>;
  if (!hasCafe) return <Navigate to="/cafe/create" replace />;

  async function handleOrderTransition(orderId, nextStatus) {
    setBusyId(orderId);
    setError('');
    try {
      const updated = await orderApi.updateCafeOrderStatus(cafeId, orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      const freshAnalytics = await orderApi.getCafeAnalytics(cafeId);
      setAnalytics(freshAnalytics);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update order status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpgradePlan(planTier) {
    setUpgradingTier(planTier);
    setError('');
    setNotice('');
    try {
      const fresh = await subscriptionApi.upgradeSubscription(cafeId, {
        plan: planTier,
        paymentMethod: `MOCK_CARD_${cardLast4 || '4242'}`,
      });
      setSubData(fresh);
      const freshAnalytics = await orderApi.getCafeAnalytics(cafeId);
      setAnalytics(freshAnalytics);
      setNotice(`Subscription updated to ${fresh.planInfo.name}.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not change subscription plan.');
    } finally {
      setUpgradingTier(null);
    }
  }

  async function handleCreatePromotion(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const created = await subscriptionApi.createPromotion(cafeId, {
        code: promoForm.code,
        title: promoForm.title,
        discountPercent: Number(promoForm.discountPercent),
      });
      setPromotions((prev) => [created, ...prev]);
      setPromoForm({ code: '', title: '', discountPercent: '15' });
      setNotice(`Promo code ${created.code} created.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create promotion.');
    }
  }

  async function handleTogglePromo(promo) {
    try {
      const updated = await subscriptionApi.togglePromotion(cafeId, promo.id, !promo.isActive);
      setPromotions((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not toggle promo.');
    }
  }

  async function handleDeletePromo(promoId) {
    try {
      await subscriptionApi.deletePromotion(cafeId, promoId);
      setPromotions((prev) => prev.filter((p) => p.id !== promoId));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete promo.');
    }
  }

  async function handleCafeUpdate(fields) {
    await updateCafe(cafe.id, fields);
    setNotice('Kitchen settings updated.');
  }

  const newOrders = orders.filter((o) => o.status === 'PLACED' || o.status === 'ACCEPTED');
  const cookingOrders = orders.filter((o) => o.status === 'COOKING');
  const readyOrders = orders.filter((o) => o.status === 'READY');
  const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');
  const closedOrders = orders.filter(
    (o) => o.status === 'REJECTED' || o.status === 'CANCELLED'
  );

  const planTier = subData?.subscription?.plan || cafe.plan || 'FREE';
  const planName = subData?.planInfo?.name || `${planTier} plan`;
  const usage = subData?.usage || analytics?.usage;
  const maxDailySale = Math.max(
    1,
    ...((analytics?.dailyRevenue || []).map((d) => d.sales) || [1])
  );

  return (
    <div className="container storefront">
      {cafe.status === 'SUSPENDED' && (
        <div className="alert-banner alert-banner--danger" role="alert">
          Your kitchen is currently suspended by platform administration. Orders and menu edits are
          paused.
        </div>
      )}

      {/* Owner Header */}
      <header className="owner-header">
        <div>
          <p className="cafe-card__meta">
            Kitchen workspace · Status: <strong>{cafe.status}</strong> ·{' '}
            {cafe.isActive ? 'Accepting orders' : 'Closed to customers'}
          </p>
          <h1>{cafe.name}</h1>
          <p className="cafe-card__meta">
            Public link:{' '}
            <Link to={`/cafe/${cafe.slug}`} className="text-link mono">
              /cafe/{cafe.slug}
            </Link>
          </p>
        </div>

        <div className="owner-header__actions">
          <Link to="/cafe/menu" className="btn-primary">
            Menu &amp; stock
          </Link>
          <button
            type="button"
            className="button--secondary"
            onClick={() => setActiveState(cafe.id, !cafe.isActive)}
          >
            {cafe.isActive ? 'Pause kitchen' : 'Reopen kitchen'}
          </button>
        </div>
      </header>

      {/* Dashboard Tabs */}
      <div className="dashboard-tabs" role="tablist" aria-label="Owner workspace sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'rail'}
          className={`dashboard-tab ${tab === 'rail' ? 'dashboard-tab--active' : ''}`}
          onClick={() => setTab('rail')}
        >
          Order rail
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'analytics'}
          className={`dashboard-tab ${tab === 'analytics' ? 'dashboard-tab--active' : ''}`}
          onClick={() => setTab('analytics')}
        >
          Analytics &amp; promos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'subscription'}
          className={`dashboard-tab ${tab === 'subscription' ? 'dashboard-tab--active' : ''}`}
          onClick={() => setTab('subscription')}
        >
          Subscription ({planTier})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'settings'}
          className={`dashboard-tab ${tab === 'settings' ? 'dashboard-tab--active' : ''}`}
          onClick={() => setTab('settings')}
        >
          Settings
        </button>
      </div>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && <p className="form-notice">{notice}</p>}

      {/* TAB 1: DARK FOREST-GREEN ORDER RAIL */}
      {tab === 'rail' && (
        <section className="order-rail">
          <div className="order-rail__header">
            <div>
              <h2>Order rail</h2>
              <p>{cafe.name} · Live kitchen queue</p>
            </div>
            <div className="order-rail__stats">
              <div className="rail-stat">
                <span>Orders today:</span>
                <strong className="tabular-nums">{analytics?.today?.orderCount ?? 0}</strong>
              </div>
              <div className="rail-stat">
                <span>Sales:</span>
                <strong className="tabular-nums">
                  {formatCurrency(analytics?.today?.sales ?? 0)}
                </strong>
              </div>
              <button
                type="button"
                className="rail-plan-btn"
                onClick={() => setTab('subscription')}
              >
                {planName} plan
              </button>
              <button type="button" className="rail-refresh-btn" onClick={loadDashboardData}>
                Refresh
              </button>
            </div>
          </div>

          <div className="order-rail__divider" />

          <div className="order-rail__columns">
            {/* Column 1: New */}
            <div className="rail-col">
              <h3 className="tabular-nums">New ({newOrders.length})</h3>
              {newOrders.length === 0 && <p className="rail-empty">No incoming orders</p>}
              {newOrders.map((o) => (
                <article key={o.id} className="rail-card">
                  <div className="rail-card__accent" />
                  <div className="rail-card__body">
                    <div className="rail-card__top">
                      <strong className="tabular-nums">
                        #{o.orderNumber} {o.customer?.name || 'Customer'}
                      </strong>
                      <span className="tabular-nums">{formatClock(o.createdAt)}</span>
                    </div>
                    <p className="rail-card__items">{summarizeOrderItems(o.items)}</p>
                    {o.fulfillmentType === 'DELIVERY' && o.deliveryAddress && (
                      <p className="rail-card__meta">Delivery: {o.deliveryAddress}</p>
                    )}
                    <p className="rail-card__total tabular-nums">{formatCurrency(o.total)}</p>
                    <div className="rail-card__actions">
                      <button
                        type="button"
                        className="rail-btn-primary"
                        disabled={busyId === o.id}
                        onClick={() => handleOrderTransition(o.id, 'COOKING')}
                      >
                        Accept and cook
                      </button>
                      <button
                        type="button"
                        className="rail-btn-reject"
                        disabled={busyId === o.id}
                        onClick={() => handleOrderTransition(o.id, 'REJECTED')}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Column 2: Cooking */}
            <div className="rail-col">
              <h3 className="tabular-nums">Cooking ({cookingOrders.length})</h3>
              {cookingOrders.length === 0 && <p className="rail-empty">Nothing on the stove</p>}
              {cookingOrders.map((o) => (
                <article key={o.id} className="rail-card">
                  <div className="rail-card__accent" />
                  <div className="rail-card__body">
                    <div className="rail-card__top">
                      <strong className="tabular-nums">
                        #{o.orderNumber} {o.customer?.name || 'Customer'}
                      </strong>
                      <span className="tabular-nums">{formatClock(o.createdAt)}</span>
                    </div>
                    <p className="rail-card__items">{summarizeOrderItems(o.items)}</p>
                    <p className="rail-card__total tabular-nums">{formatCurrency(o.total)}</p>
                    <div className="rail-card__actions">
                      <button
                        type="button"
                        className="rail-btn-primary"
                        disabled={busyId === o.id}
                        onClick={() => handleOrderTransition(o.id, 'READY')}
                      >
                        Mark ready
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Column 3: Ready */}
            <div className="rail-col">
              <h3 className="tabular-nums">Ready ({readyOrders.length})</h3>
              {readyOrders.length === 0 && <p className="rail-empty">No orders waiting</p>}
              {readyOrders.map((o) => (
                <article key={o.id} className="rail-card">
                  <div className="rail-card__accent" />
                  <div className="rail-card__body">
                    <div className="rail-card__top">
                      <strong className="tabular-nums">
                        #{o.orderNumber} {o.customer?.name || 'Customer'}
                      </strong>
                      <span className="tabular-nums">{formatClock(o.createdAt)}</span>
                    </div>
                    <p className="rail-card__items">{summarizeOrderItems(o.items)}</p>
                    <p className="rail-card__total tabular-nums">{formatCurrency(o.total)}</p>
                    <div className="rail-card__actions">
                      <button
                        type="button"
                        className="rail-btn-primary"
                        disabled={busyId === o.id}
                        onClick={() => handleOrderTransition(o.id, 'DELIVERED')}
                      >
                        Mark delivered
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Column 4: Delivered */}
            <div className="rail-col">
              <h3 className="tabular-nums">Delivered ({deliveredOrders.length})</h3>
              {deliveredOrders.length === 0 && <p className="rail-empty">None completed yet</p>}
              {deliveredOrders.slice(0, 8).map((o) => (
                <article key={o.id} className="rail-card">
                  <div className="rail-card__accent" />
                  <div className="rail-card__body">
                    <div className="rail-card__top">
                      <strong className="tabular-nums">
                        #{o.orderNumber} {o.customer?.name || 'Customer'}
                      </strong>
                      <span className="tabular-nums">{formatClock(o.createdAt)}</span>
                    </div>
                    <p className="rail-card__items">{summarizeOrderItems(o.items)}</p>
                    <p className="rail-card__total tabular-nums">{formatCurrency(o.total)}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {closedOrders.length > 0 && (
            <p className="rail-closed-note tabular-nums">
              Rejected / Cancelled orders on record: {closedOrders.length}
            </p>
          )}
        </section>
      )}

      {/* TAB 2: ANALYTICS & PRO PROMOTIONS */}
      {tab === 'analytics' && (
        <section className="dashboard-section">
          <div className="kpi-grid">
            <div className="kpi-card">
              <span>Orders today</span>
              <strong className="tabular-nums">{analytics?.today?.orderCount ?? 0}</strong>
            </div>
            <div className="kpi-card">
              <span>Sales today</span>
              <strong className="tabular-nums">
                {formatCurrency(analytics?.today?.sales ?? 0)}
              </strong>
            </div>
            <div className="kpi-card">
              <span>All-time orders</span>
              <strong className="tabular-nums">{analytics?.summary?.totalOrders ?? 0}</strong>
            </div>
            <div className="kpi-card">
              <span>All-time sales</span>
              <strong className="tabular-nums">
                {formatCurrency(analytics?.summary?.totalSales ?? 0)}
              </strong>
            </div>
          </div>

          {!analytics?.analyticsEnabled ? (
            <div className="upgrade-gate">
              <h2>Pro Analytics &amp; Promo Codes</h2>
              <p>
                Upgrade to the Pro plan (PKR 3,500/mo) to unlock your 7-day sales chart, top-selling
                dishes breakdown, and customer discount promo codes.
              </p>
              <button type="button" onClick={() => setTab('subscription')}>
                View plans &amp; upgrade
              </button>
            </div>
          ) : (
            <div className="pro-grid">
              <div className="panel-card">
                <h2>Last 7 days sales</h2>
                <div className="bar-chart">
                  {(analytics.dailyRevenue || []).map((day) => (
                    <div key={day.date} className="bar-chart__col">
                      <div
                        className="bar-chart__bar"
                        style={{ height: `${Math.max(6, Math.round((day.sales / maxDailySale) * 120))}px` }}
                        title={`${day.label}: ${formatCurrency(day.sales)}`}
                      />
                      <span className="bar-chart__label">{day.label}</span>
                      <span className="bar-chart__val tabular-nums">
                        {day.orders}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel-card">
                <h2>Top dishes</h2>
                {(analytics.topDishes || []).length === 0 ? (
                  <p className="cafe-card__meta">No dish sales recorded yet.</p>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Dish</th>
                        <th>Plates</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.topDishes.map((dish) => (
                        <tr key={dish.foodId}>
                          <td>{dish.name}</td>
                          <td className="tabular-nums">{dish.quantitySold}</td>
                          <td className="tabular-nums">{formatCurrency(dish.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="panel-card pro-grid__full">
                <h2>Customer promo codes</h2>
                <form onSubmit={handleCreatePromotion} className="promo-form">
                  <div>
                    <label htmlFor="promo-code-in">Code</label>
                    <input
                      id="promo-code-in"
                      required
                      placeholder="HOME15"
                      value={promoForm.code}
                      onChange={(e) =>
                        setPromoForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="promo-title-in">Offer title</label>
                    <input
                      id="promo-title-in"
                      required
                      placeholder="15% off weekend lunch"
                      value={promoForm.title}
                      onChange={(e) => setPromoForm((p) => ({ ...p, title: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="promo-pct-in">Discount %</label>
                    <input
                      id="promo-pct-in"
                      type="number"
                      min="1"
                      max="90"
                      required
                      value={promoForm.discountPercent}
                      onChange={(e) =>
                        setPromoForm((p) => ({ ...p, discountPercent: e.target.value }))
                      }
                    />
                  </div>
                  <button type="submit">Create promo</button>
                </form>

                {promotions.length === 0 ? (
                  <p className="cafe-card__meta" style={{ marginTop: '1rem' }}>
                    No promo codes yet.
                  </p>
                ) : (
                  <table className="data-table" style={{ marginTop: '1rem' }}>
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Offer</th>
                        <th>Discount</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {promotions.map((promo) => (
                        <tr key={promo.id}>
                          <td className="mono">{promo.code}</td>
                          <td>{promo.title}</td>
                          <td className="tabular-nums">{promo.discountPercent}%</td>
                          <td>{promo.isActive ? 'Active' : 'Paused'}</td>
                          <td className="table-actions">
                            <button
                              type="button"
                              className="button--secondary btn-compact"
                              onClick={() => handleTogglePromo(promo)}
                            >
                              {promo.isActive ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              className="button--danger btn-compact"
                              onClick={() => handleDeletePromo(promo.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: SUBSCRIPTION & BILLING */}
      {tab === 'subscription' && subData && (
        <section className="dashboard-section">
          <div className="panel-card">
            <h2>Current plan: {subData.planInfo.name}</h2>
            <p className="cafe-card__meta">
              {usage?.limit === null
                ? `${usage?.usedThisMonth ?? 0} orders this month · Unlimited quota`
                : `${usage?.usedThisMonth ?? 0} / ${usage?.limit ?? 30} monthly orders used (${
                    usage?.remaining ?? 0
                  } remaining)`}
            </p>
            {usage?.limit !== null && (
              <div className="quota-meter">
                <div
                  className="quota-meter__fill"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(((usage?.usedThisMonth || 0) / (usage?.limit || 30)) * 100)
                    )}%`,
                  }}
                />
              </div>
            )}

            <div className="mock-billing-box" style={{ maxWidth: 320, marginTop: '1rem' }}>
              <label htmlFor="sub-card-last4">Mock payment card (last 4 digits)</label>
              <input
                id="sub-card-last4"
                maxLength={4}
                value={cardLast4}
                onChange={(e) => setCardLast4(e.target.value)}
              />
            </div>

            <div className="plan-grid" style={{ marginTop: '1rem' }}>
              {(subData.catalog || []).map((plan) => {
                const isCurrent = plan.tier === planTier;
                return (
                  <div
                    key={plan.tier}
                    className={`plan-card ${isCurrent ? 'plan-card--selected' : ''}`}
                  >
                    <div className="plan-card__head">
                      <strong>{plan.name}</strong>
                      <span className="tabular-nums">
                        {plan.pricePerMonth === 0
                          ? 'Free'
                          : `${formatCurrency(plan.pricePerMonth)}/mo`}
                      </span>
                    </div>
                    <ul className="plan-features">
                      {(plan.features || []).map((feat) => (
                        <li key={feat}>{feat}</li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      disabled={isCurrent || upgradingTier === plan.tier}
                      className={isCurrent ? 'button--secondary' : 'btn-forest'}
                      onClick={() => handleUpgradePlan(plan.tier)}
                    >
                      {isCurrent
                        ? 'Current plan'
                        : upgradingTier === plan.tier
                          ? 'Processing…'
                          : `Switch to ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="panel-card" style={{ marginTop: '1.5rem' }}>
            <h2>Billing history</h2>
            {(subData.payments || []).length === 0 ? (
              <p className="cafe-card__meta">No subscription charges yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Plan</th>
                    <th>Reference</th>
                    <th>Method</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {subData.payments.map((pay) => (
                    <tr key={pay.id}>
                      <td>{formatDate(pay.createdAt)}</td>
                      <td>{pay.plan}</td>
                      <td className="mono">{pay.referenceCode}</td>
                      <td>{pay.paymentMethod}</td>
                      <td className="tabular-nums">{formatCurrency(pay.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: SETTINGS */}
      {tab === 'settings' && (
        <section className="dashboard-section" style={{ maxWidth: 620 }}>
          <div className="panel-card">
            <h2>Edit kitchen profile</h2>
            <CafeForm
              initialValues={{
                name: cafe.name,
                slug: cafe.slug || '',
                awningColor: cafe.awningColor || '#C84B31',
                cuisineTags: cafe.cuisineTags || '',
                description: cafe.description || '',
                locationText: cafe.locationText || '',
                latitude: cafe.latitude !== null && cafe.latitude !== undefined ? String(cafe.latitude) : '',
                longitude:
                  cafe.longitude !== null && cafe.longitude !== undefined
                    ? String(cafe.longitude)
                    : '',
                openingTime: cafe.openingTime || '',
                closingTime: cafe.closingTime || '',
                supportsDelivery: cafe.supportsDelivery,
                supportsPickup: cafe.supportsPickup,
              }}
              onSubmit={handleCafeUpdate}
              submitLabel="Save kitchen changes"
            />
          </div>
        </section>
      )}
    </div>
  );
}

export default CafeDashboardPage;
