import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import authApi from '../api/auth.api';
import adminApi from '../api/admin.api';
import feedbackApi from '../api/feedback.api';
import driverApi from '../api/driver.api';
import { formatCurrency, formatDate } from '../utils/format';

function AdminDashboardPage() {
  const { user, isAuthenticated, updateSession } = useAuth();

  const [bootstrapStatus, setBootstrapStatus] = useState(null);
  const [claimForm, setClaimForm] = useState({ name: '', email: '', password: '', setupSecret: '' });
  const [claiming, setClaiming] = useState(false);

  const [stats, setStats] = useState(null);
  const [cafes, setCafes] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'area'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (!isSuperAdmin) {
        const status = await authApi.getSuperAdminStatus();
        setBootstrapStatus(status);
        setLoading(false);
        return;
      }

      const [loadedStats, loadedCafes, loadedFeedback, loadedDrivers] = await Promise.all([
        adminApi.getStats(),
        adminApi.listCafes({
          status: statusFilter || undefined,
          plan: planFilter || undefined,
          search: search.trim() || undefined,
        }),
        feedbackApi.listFeedback().catch(() => []),
        driverApi.listAdminDrivers().catch(() => []),
      ]);
      setStats(loadedStats);
      setCafes(loadedCafes);
      setFeedbackList(loadedFeedback);
      setDrivers(loadedDrivers);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load Super Admin console.');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, statusFilter, planFilter, search]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const groupedByArea = useMemo(() => {
    const groups = new Map();
    for (const c of cafes) {
      const key = (c.locationText || '').trim() || 'Unspecified area';
      const entry = groups.get(key) || {
        key,
        areaLabel: c.areaLabel || key,
        cityLabel: c.cityLabel || '',
        cafes: [],
        approvedCount: 0,
        pendingCount: 0,
        suspendedCount: 0,
        totalOrders: 0,
        gmv: 0,
      };
      entry.cafes.push(c);
      if (c.status === 'APPROVED') entry.approvedCount += 1;
      else if (c.status === 'PENDING') entry.pendingCount += 1;
      else if (c.status === 'SUSPENDED') entry.suspendedCount += 1;
      entry.totalOrders += Number(c.totalOrders || 0);
      entry.gmv = Math.round((entry.gmv + Number(c.gmv || 0)) * 100) / 100;
      groups.set(key, entry);
    }
    return [...groups.values()].sort(
      (a, b) => b.cafes.length - a.cafes.length || b.gmv - a.gmv || a.key.localeCompare(b.key)
    );
  }, [cafes]);

  async function handleClaimSuperAdmin(e) {
    e.preventDefault();
    setError('');
    setClaiming(true);
    try {
      const result = await authApi.claimSuperAdmin(claimForm);
      updateSession({ user: result.user, accessToken: result.accessToken });
      setNotice('Super Admin account initialized.');
    } catch (err) {
      const details = err.response?.data?.details;
      setError(details?.[0]?.message || err.response?.data?.message || 'Could not claim Super Admin.');
    } finally {
      setClaiming(false);
    }
  }

  async function handleStatusChange(cafeId, nextStatus, verbLabel) {
    setError('');
    setNotice('');
    try {
      await adminApi.updateCafeStatus(cafeId, nextStatus);
      setNotice(verbLabel || `Kitchen status changed to ${nextStatus}.`);
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update kitchen status.');
    }
  }

  async function handlePlanOverride(cafeId, nextPlan) {
    setError('');
    setNotice('');
    try {
      await adminApi.updateCafePlan(cafeId, nextPlan);
      setNotice(`Plan updated to ${nextPlan}.`);
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not override plan.');
    }
  }

  async function handleFeedbackStatusChange(feedbackId, nextStatus) {
    setError('');
    setNotice('');
    try {
      const updated = await feedbackApi.updateFeedbackStatus(feedbackId, nextStatus);
      setFeedbackList((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setNotice(`Feedback marked as ${nextStatus}.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update feedback status.');
    }
  }

  async function handleDriverApproval(driverProfileId, approvalStatus) {
    setError('');
    setNotice('');
    try {
      const updated = await driverApi.setAdminDriverApproval(driverProfileId, approvalStatus);
      setDrivers((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setNotice(
        approvalStatus === 'APPROVED'
          ? `${updated.name} approved globally for all kitchens.`
          : `${updated.name} marked ${approvalStatus}.`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update driver approval.');
    }
  }

  function renderStatusActions(c) {
    return (
      <div className="table-actions">
        {c.status === 'PENDING' && (
          <button
            type="button"
            className="btn-forest btn-compact"
            onClick={() => handleStatusChange(c.id, 'APPROVED', `${c.name} approved.`)}
          >
            Approve
          </button>
        )}
        {c.status === 'SUSPENDED' && (
          <button
            type="button"
            className="btn-forest btn-compact"
            onClick={() => handleStatusChange(c.id, 'APPROVED', `${c.name} reactivated.`)}
          >
            Reactivate
          </button>
        )}
        {c.status !== 'SUSPENDED' && (
          <button
            type="button"
            className="button--danger btn-compact"
            onClick={() => handleStatusChange(c.id, 'SUSPENDED', `${c.name} suspended.`)}
          >
            Suspend
          </button>
        )}
      </div>
    );
  }

  if (loading && !stats && !bootstrapStatus) {
    return <p className="container storefront">Loading platform console…</p>;
  }

  // First-run claim UI when no Super Admin exists yet
  if (!isSuperAdmin) {
    return (
      <div className="container storefront" style={{ maxWidth: 520 }}>
        <h1>Platform administration</h1>

        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}

        {bootstrapStatus && !bootstrapStatus.claimed && !bootstrapStatus.envConfigured ? (
          <section className="panel-card">
            <h2>Initialize Super Admin</h2>
            <p className="cafe-card__meta">
              No platform Super Admin exists yet. Create the first Super Admin account below. This
              one-time setup locks automatically afterward.
            </p>
            <form onSubmit={handleClaimSuperAdmin}>
              <label htmlFor="sa-name">Full name</label>
              <input
                id="sa-name"
                required
                value={claimForm.name}
                onChange={(e) => setClaimForm((p) => ({ ...p, name: e.target.value }))}
              />

              <label htmlFor="sa-email">Admin email</label>
              <input
                id="sa-email"
                type="email"
                required
                value={claimForm.email}
                onChange={(e) => setClaimForm((p) => ({ ...p, email: e.target.value }))}
              />

              <label htmlFor="sa-secret">Server setup secret</label>
              <input
                id="sa-secret"
                type="password"
                required
                placeholder="Matches SUPER_ADMIN_SETUP_SECRET in backend/.env"
                value={claimForm.setupSecret}
                onChange={(e) => setClaimForm((p) => ({ ...p, setupSecret: e.target.value }))}
              />

              <label htmlFor="sa-pass">Password (8+ chars, upper, lower, number)</label>
              <input
                id="sa-pass"
                type="password"
                required
                value={claimForm.password}
                onChange={(e) => setClaimForm((p) => ({ ...p, password: e.target.value }))}
              />

              <button type="submit" disabled={claiming} className="btn-forest">
                {claiming ? 'Initializing…' : 'Create Super Admin'}
              </button>
            </form>
          </section>
        ) : (
          <section className="panel-card">
            <h2>Super Admin access required</h2>
            <p className="cafe-card__meta">
              {isAuthenticated
                ? 'Your current account does not have Super Admin privileges.'
                : 'Sign in with a Super Admin account to manage tenants and subscriptions.'}
            </p>
            {!isAuthenticated && (
              <Link to="/login" className="btn-primary" style={{ marginTop: '0.75rem' }}>
                Sign in
              </Link>
            )}
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="container storefront">
      <div className="section-header">
        <div>
          <p className="cafe-card__meta">Multi-tenant platform governance</p>
          <h1>Super Admin console</h1>
        </div>
        <button type="button" className="button--secondary" onClick={loadAdminData}>
          Refresh data
        </button>
      </div>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && <p className="form-notice">{notice}</p>}

      {stats && (
        <div className="kpi-grid" style={{ marginTop: '1rem' }}>
          <div className="kpi-card">
            <span>Kitchens &amp; areas</span>
            <strong className="tabular-nums">{stats.cafes.total}</strong>
            <small className="tabular-nums">
              {stats.cafes.approved} approved · {stats.cafes.pending} pending ·{' '}
              {stats.cafes.suspended} suspended
              {stats.areas?.length ? ` · ${stats.areas.length} areas` : ''}
            </small>
          </div>
          <div className="kpi-card">
            <span>Users</span>
            <strong className="tabular-nums">{stats.users.total}</strong>
            <small className="tabular-nums">
              {stats.users.owners} owners · {stats.users.customers} customers
            </small>
          </div>
          <div className="kpi-card">
            <span>Platform GMV</span>
            <strong className="tabular-nums">{formatCurrency(stats.orders.totalGmv)}</strong>
            <small className="tabular-nums">{stats.orders.valid} completed/active orders</small>
          </div>
          <div className="kpi-card">
            <span>Monthly MRR</span>
            <strong className="tabular-nums">
              {formatCurrency(stats.subscriptions.estimatedMrr)}
            </strong>
            <small className="tabular-nums">
              Free {stats.subscriptions.breakdown.FREE} · Basic{' '}
              {stats.subscriptions.breakdown.BASIC} · Pro {stats.subscriptions.breakdown.PRO}
            </small>
          </div>
        </div>
      )}

      <section className="panel-card" style={{ marginTop: '1.5rem' }}>
        <div className="section-header">
          <div>
            <h2 style={{ margin: 0 }}>Tenant kitchens ({cafes.length})</h2>
            <p className="cafe-card__meta" style={{ marginTop: '2px' }}>
              Search, filter by status or plan, approve/suspend/reactivate kitchens, or switch to
              area-wise grouping.
            </p>
          </div>

          <div className="admin-filters">
            <input
              type="search"
              aria-label="Search kitchens"
              placeholder="Search kitchen, area, owner…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
            <select
              aria-label="Filter by subscription plan"
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
            >
              <option value="">All plans</option>
              <option value="FREE">Free</option>
              <option value="BASIC">Basic</option>
              <option value="PRO">Pro</option>
            </select>

            <div className="segmented-tabs" role="group" aria-label="Tenant kitchens display mode">
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                className={`segmented-tab ${viewMode === 'table' ? 'segmented-tab--active' : ''}`}
                onClick={() => setViewMode('table')}
              >
                Table view
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'area'}
                className={`segmented-tab ${viewMode === 'area' ? 'segmented-tab--active' : ''}`}
                onClick={() => setViewMode('area')}
              >
                Area-wise view
              </button>
            </div>
          </div>
        </div>

        {cafes.length === 0 ? (
          <p className="cafe-card__meta" style={{ marginTop: '1rem' }}>
            No kitchens match the selected search or filters.
          </p>
        ) : viewMode === 'table' ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kitchen &amp; Slug</th>
                  <th>Area / City</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Plan</th>
                  <th>Month Orders</th>
                  <th>GMV</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cafes.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <div className="cafe-card__meta mono">/cafe/{c.slug}</div>
                    </td>
                    <td>{c.locationText || 'Unspecified area'}</td>
                    <td>
                      {c.owner?.name}
                      <div className="cafe-card__meta">{c.owner?.email}</div>
                    </td>
                    <td>
                      <span className={`admin-status admin-status--${c.status.toLowerCase()}`}>
                        {c.status}
                      </span>
                    </td>
                    <td>
                      <select
                        aria-label={`Plan for ${c.name}`}
                        value={c.plan}
                        onChange={(e) => handlePlanOverride(c.id, e.target.value)}
                      >
                        <option value="FREE">FREE</option>
                        <option value="BASIC">BASIC</option>
                        <option value="PRO">PRO</option>
                      </select>
                    </td>
                    <td className="tabular-nums">
                      {c.monthlyOrders}
                      {c.monthlyOrderLimit ? ` / ${c.monthlyOrderLimit}` : ' / ∞'}
                    </td>
                    <td className="tabular-nums">{formatCurrency(c.gmv || 0)}</td>
                    <td>{renderStatusActions(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-area-grid">
            {groupedByArea.map((group) => (
              <article key={group.key} className="admin-area-card">
                <div className="admin-area-card__head">
                  <div>
                    <h3>{group.key}</h3>
                    <p className="cafe-card__meta tabular-nums">
                      {group.cafes.length} {group.cafes.length === 1 ? 'kitchen' : 'kitchens'} ·{' '}
                      {group.approvedCount} approved · {group.pendingCount} pending ·{' '}
                      {group.suspendedCount} suspended
                    </p>
                  </div>
                  <div className="admin-area-card__metrics tabular-nums">
                    <strong>{formatCurrency(group.gmv)}</strong>
                    <small>{group.totalOrders} total orders</small>
                  </div>
                </div>

                <ul className="admin-area-card__list">
                  {group.cafes.map((c) => (
                    <li key={c.id} className="admin-area-cafe-row">
                      <div className="admin-area-cafe-row__info">
                        <div>
                          <strong>{c.name}</strong>{' '}
                          <span className={`admin-status admin-status--${c.status.toLowerCase()}`}>
                            {c.status}
                          </span>
                        </div>
                        <span className="cafe-card__meta">
                          {c.owner?.name} · <span className="mono">/cafe/{c.slug}</span> ·{' '}
                          <span className="tabular-nums">
                            {c.monthlyOrders}
                            {c.monthlyOrderLimit ? `/${c.monthlyOrderLimit}` : '/∞'} orders
                          </span>
                        </span>
                      </div>

                      <div className="admin-area-cafe-row__controls">
                        <select
                          aria-label={`Plan for ${c.name}`}
                          value={c.plan}
                          onChange={(e) => handlePlanOverride(c.id, e.target.value)}
                        >
                          <option value="FREE">FREE</option>
                          <option value="BASIC">BASIC</option>
                          <option value="PRO">PRO</option>
                        </select>
                        {renderStatusActions(c)}
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel-card" style={{ marginTop: '1.5rem' }}>
        <div className="section-header">
          <div>
            <h2>Delivery drivers ({drivers.length})</h2>
            <p className="cafe-card__meta">
              Global approval makes a driver eligible to deliver for all HomeCafe kitchens.
            </p>
          </div>
        </div>

        {drivers.length === 0 ? (
          <p className="cafe-card__meta">No delivery drivers have signed up yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Vehicle</th>
                  <th>Online</th>
                  <th>Global Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {drivers.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.name}</strong>
                      <div className="cafe-card__meta">
                        {d.email}
                        {d.phone ? ` · ${d.phone}` : ''}
                      </div>
                    </td>
                    <td>
                      {d.vehicleType} · {d.plateNumber}
                    </td>
                    <td>{d.isOnline ? 'Online' : 'Offline'}</td>
                    <td>
                      <span
                        className={`admin-status admin-status--${(
                          d.approvalStatus || 'PENDING'
                        ).toLowerCase()}`}
                      >
                        {d.approvalStatus}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        {d.approvalStatus !== 'APPROVED' && (
                          <button
                            type="button"
                            className="btn-forest btn-compact"
                            onClick={() => handleDriverApproval(d.id, 'APPROVED')}
                          >
                            Approve (All cafés)
                          </button>
                        )}
                        {d.approvalStatus !== 'REJECTED' && (
                          <button
                            type="button"
                            className="button--danger btn-compact"
                            onClick={() => handleDriverApproval(d.id, 'REJECTED')}
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel-card" style={{ marginTop: '1.5rem' }}>
        <div className="section-header">
          <div>
            <h2>App feedback &amp; change requests ({feedbackList.length})</h2>
            <p className="cafe-card__meta">
              Reviews and feature change requests submitted by customers and kitchen owners.
            </p>
          </div>
          <Link to="/feedback" className="text-link">
            Open public board →
          </Link>
        </div>

        {feedbackList.length === 0 ? (
          <p className="cafe-card__meta">No app feedback submitted yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User &amp; Role</th>
                  <th>Category</th>
                  <th>Rating</th>
                  <th>Message</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {feedbackList.map((fb) => (
                  <tr key={fb.id}>
                    <td>
                      <strong>{fb.authorName}</strong>
                      <div className="cafe-card__meta">
                        {fb.userRole} · {formatDate(fb.createdAt)}
                      </div>
                    </td>
                    <td>{fb.category}</td>
                    <td className="tabular-nums">★ {fb.rating}/5</td>
                    <td>{fb.message}</td>
                    <td>
                      <select
                        aria-label={`Status for feedback from ${fb.authorName}`}
                        value={fb.status}
                        onChange={(e) => handleFeedbackStatusChange(fb.id, e.target.value)}
                      >
                        <option value="NEW">NEW</option>
                        <option value="REVIEWED">REVIEWED</option>
                        <option value="PLANNED">PLANNED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminDashboardPage;
