import { formatCurrency } from '../../utils/format';

export default function OwnerAnalyticsTab({ dashboard }) {
  const {
    analytics,
    chartRange,
    setChartRange,
    promotions,
    promoForm,
    setPromoForm,
    navigateTab,
    openCheckoutForTier,
    handleCreatePromotion,
    handleTogglePromo,
    handleDeletePromo,
  } = dashboard;

  const activeChartSeries =
    chartRange === 'weekly' ? analytics?.weeklyRevenue || [] : analytics?.dailyRevenue || [];
  const maxChartSale = Math.max(1, ...activeChartSeries.map((d) => d.sales || 0));

  return (
    <section className="dashboard-section">
      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Total sales</span>
          <strong className="tabular-nums">
            {formatCurrency(analytics?.summary?.totalSales ?? 0)}
          </strong>
          <small className="tabular-nums">
            Today: {formatCurrency(analytics?.today?.sales ?? 0)}
          </small>
        </div>
        <div className="kpi-card">
          <span>Order count</span>
          <strong className="tabular-nums">{analytics?.summary?.totalOrders ?? 0}</strong>
          <small className="tabular-nums">
            Today: {analytics?.today?.orderCount ?? 0} orders
          </small>
        </div>
        <div className="kpi-card">
          <span>Avg order value</span>
          <strong className="tabular-nums">
            {analytics?.analyticsEnabled
              ? formatCurrency(analytics?.summary?.averageOrderValue ?? 0)
              : 'Pro'}
          </strong>
          <small>Across completed &amp; active orders</small>
        </div>
        <div className="kpi-card">
          <span>Best-selling dish</span>
          <strong className="kpi-card__dish-title">
            {analytics?.analyticsEnabled
              ? analytics?.bestSellingDish?.name || 'No sales yet'
              : 'Pro'}
          </strong>
          <small className="tabular-nums">
            {analytics?.analyticsEnabled && analytics?.bestSellingDish
              ? `${analytics.bestSellingDish.quantitySold} plates · ${formatCurrency(
                  analytics.bestSellingDish.revenue
                )}`
              : 'Ranked by plates sold'}
          </small>
        </div>
      </div>

      {!analytics?.analyticsEnabled ? (
        <div className="pro-locked-preview">
          <div className="pro-locked-preview__blur" aria-hidden="true">
            <div className="pro-grid">
              <div className="panel-card">
                <h2>Daily sales (7 days)</h2>
                <div className="bar-chart">
                  {[
                    { d: 'Mon', h: 42, o: 4 },
                    { d: 'Tue', h: 66, o: 7 },
                    { d: 'Wed', h: 54, o: 5 },
                    { d: 'Thu', h: 88, o: 9 },
                    { d: 'Fri', h: 112, o: 12 },
                    { d: 'Sat', h: 98, o: 10 },
                    { d: 'Sun', h: 74, o: 8 },
                  ].map((bar) => (
                    <div key={bar.d} className="bar-chart__col">
                      <div className="bar-chart__bar" style={{ height: `${bar.h}px` }} />
                      <span className="bar-chart__label">{bar.d}</span>
                      <span className="bar-chart__val">{bar.o} ord</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="panel-card">
                <h2>Top dishes</h2>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Dish</th>
                      <th>Plates</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Chicken Biryani</td>
                      <td>48</td>
                      <td>Rs 21,600</td>
                    </tr>
                    <tr>
                      <td>Paneer Tikka Masala</td>
                      <td>31</td>
                      <td>Rs 16,120</td>
                    </tr>
                    <tr>
                      <td>Pistachio Kheer Cup</td>
                      <td>26</td>
                      <td>Rs 4,680</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="pro-locked-preview__overlay">
            <span className="modal-card__eyebrow">Pro Feature Preview</span>
            <h2>Pro Sales Insights &amp; Promo Codes</h2>
            <p>
              Unlock daily &amp; weekly sales bar charts, best-selling dish rankings, and customer
              promo codes (like <span className="mono">HOME15</span>).
            </p>
            <p className="cafe-card__meta tabular-nums" style={{ marginBottom: '1rem' }}>
              Starting at PKR 2,800/mo billed yearly (or PKR 3,500/mo)
            </p>
            <div className="pro-locked-preview__actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => openCheckoutForTier('PRO')}
              >
                Unlock with Pro
              </button>
              <button
                type="button"
                className="button--secondary"
                onClick={() => navigateTab('subscription')}
              >
                Compare all plans
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="pro-grid">
          <div className="panel-card">
            <div className="section-header" style={{ marginBottom: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>
                {chartRange === 'weekly' ? 'Weekly sales (6 weeks)' : 'Daily sales (7 days)'}
              </h2>
              <div className="segmented-tabs" role="group" aria-label="Sales chart interval">
                <button
                  type="button"
                  aria-pressed={chartRange === 'daily'}
                  className={`segmented-tab ${
                    chartRange === 'daily' ? 'segmented-tab--active' : ''
                  }`}
                  onClick={() => setChartRange('daily')}
                >
                  Daily
                </button>
                <button
                  type="button"
                  aria-pressed={chartRange === 'weekly'}
                  className={`segmented-tab ${
                    chartRange === 'weekly' ? 'segmented-tab--active' : ''
                  }`}
                  onClick={() => setChartRange('weekly')}
                >
                  Weekly
                </button>
              </div>
            </div>

            <div className="bar-chart">
              {activeChartSeries.map((bucket) => (
                <div key={bucket.date || bucket.weekStart} className="bar-chart__col">
                  <span className="bar-chart__amount tabular-nums">
                    {bucket.sales > 0 ? formatCurrency(bucket.sales) : '—'}
                  </span>
                  <div
                    className="bar-chart__bar"
                    style={{
                      height: `${Math.max(
                        6,
                        Math.round((bucket.sales / maxChartSale) * 112)
                      )}px`,
                    }}
                    title={`${bucket.label}: ${formatCurrency(bucket.sales)} (${bucket.orders} orders)`}
                  />
                  <span className="bar-chart__label">{bucket.label}</span>
                  <span className="bar-chart__val tabular-nums">{bucket.orders} ord</span>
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
  );
}
