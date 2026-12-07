import { useState, useMemo } from 'react';
import { formatCustomizationSummary, getLocalDateKey } from '../../utils/storefront';

function getOrderTargetDate(order, todayKey) {
  if (order.scheduledDate) return order.scheduledDate;
  if (order.createdAt) return getLocalDateKey(new Date(order.createdAt));
  return todayKey;
}

function KitchenPrepList({ orders = [] }) {
  const todayKey = getLocalDateKey();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowKey = getLocalDateKey(tomorrowDate);

  const [dateFilter, setDateFilter] = useState('today'); // 'today' | 'tomorrow' | 'all'
  const [scope, setScope] = useState('all_active'); // 'all_active' | 'accepted_only'

  const { dishGroups, totalPlates, matchingOrderCount } = useMemo(() => {
    const allowedStatuses =
      scope === 'accepted_only' ? ['ACCEPTED', 'COOKING'] : ['PLACED', 'ACCEPTED', 'COOKING'];

    const filteredOrders = orders.filter((o) => {
      if (!allowedStatuses.includes(o.status)) return false;
      if (dateFilter === 'all') return true;
      const target = getOrderTargetDate(o, todayKey);
      return dateFilter === 'today' ? target === todayKey : target === tomorrowKey;
    });

    const byFood = new Map();
    let plates = 0;

    for (const order of filteredOrders) {
      for (const item of order.items || []) {
        const key = item.foodId || item.name;
        const dishEntry = byFood.get(key) || {
          key,
          name: item.name || 'Dish',
          totalQty: 0,
          variants: new Map(),
        };

        const qty = Number(item.quantity || 0);
        plates += qty;
        dishEntry.totalQty += qty;

        const customText = formatCustomizationSummary(item.customizations) || 'Standard preparation';
        const variantEntry = dishEntry.variants.get(customText) || {
          label: customText,
          qty: 0,
        };
        variantEntry.qty += qty;
        dishEntry.variants.set(customText, variantEntry);

        byFood.set(key, dishEntry);
      }
    }

    const groups = [...byFood.values()]
      .map((entry) => ({
        ...entry,
        variants: [...entry.variants.values()].sort((a, b) => b.qty - a.qty),
      }))
      .sort((a, b) => b.totalQty - a.totalQty);

    return {
      dishGroups: groups,
      totalPlates: plates,
      matchingOrderCount: filteredOrders.length,
    };
  }, [orders, dateFilter, scope, todayKey, tomorrowKey]);

  return (
    <section className="panel-card prep-list" aria-labelledby="prep-list-heading">
      <div className="section-header">
        <div>
          <h2 id="prep-list-heading" style={{ margin: 0 }}>
            Kitchen prep list
          </h2>
          <p className="cafe-card__meta">
            Totals plates to cook grouped by dish and customer customisations (
            <span className="tabular-nums">{totalPlates}</span> plates across{' '}
            <span className="tabular-nums">{matchingOrderCount}</span> active orders).
          </p>
        </div>

        <div className="prep-list__filters">
          <div className="segmented-tabs" role="group" aria-label="Prep date filter">
            <button
              type="button"
              aria-pressed={dateFilter === 'today'}
              className={`segmented-tab ${dateFilter === 'today' ? 'segmented-tab--active' : ''}`}
              onClick={() => setDateFilter('today')}
            >
              Today
            </button>
            <button
              type="button"
              aria-pressed={dateFilter === 'tomorrow'}
              className={`segmented-tab ${dateFilter === 'tomorrow' ? 'segmented-tab--active' : ''}`}
              onClick={() => setDateFilter('tomorrow')}
            >
              Tomorrow
            </button>
            <button
              type="button"
              aria-pressed={dateFilter === 'all'}
              className={`segmented-tab ${dateFilter === 'all' ? 'segmented-tab--active' : ''}`}
              onClick={() => setDateFilter('all')}
            >
              All active
            </button>
          </div>

          <div className="segmented-tabs" role="group" aria-label="Order status inclusion">
            <button
              type="button"
              aria-pressed={scope === 'all_active'}
              className={`segmented-tab ${scope === 'all_active' ? 'segmented-tab--active' : ''}`}
              onClick={() => setScope('all_active')}
            >
              Placed + Cooking
            </button>
            <button
              type="button"
              aria-pressed={scope === 'accepted_only'}
              className={`segmented-tab ${scope === 'accepted_only' ? 'segmented-tab--active' : ''}`}
              onClick={() => setScope('accepted_only')}
            >
              Accepted &amp; Cooking
            </button>
          </div>
        </div>
      </div>

      {dishGroups.length === 0 ? (
        <p className="cafe-card__meta" style={{ marginTop: '0.75rem' }}>
          No active dishes to prep for this selection.
        </p>
      ) : (
        <div className="prep-list__grid">
          {dishGroups.map((dish) => (
            <article key={dish.key} className="prep-list__dish">
              <div className="prep-list__dish-head">
                <strong>{dish.name}</strong>
                <span className="prep-list__total tabular-nums">
                  {dish.totalQty} {dish.totalQty === 1 ? 'plate' : 'plates'}
                </span>
              </div>
              <ul className="prep-list__variants">
                {dish.variants.map((v) => (
                  <li key={v.label}>
                    <strong className="tabular-nums">{v.qty}×</strong>
                    <span>{v.label}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default KitchenPrepList;
