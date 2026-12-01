import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import authApi from '../api/auth.api';
import adminApi from '../api/admin.api';
import { formatCurrency } from '../utils/format';

function AdminDashboardPage() {
  const { user, isAuthenticated, updateSession } = useAuth();

  const [bootstrapStatus, setBootstrapStatus] = useState(null);
  const [claimForm, setClaimForm] = useState({ name: '', email: '', password: '' });
  const [claiming, setClaiming] = useState(false);

  const [stats, setStats] = useState(null);
  const [cafes, setCafes] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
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

      const [loadedStats, loadedCafes] = await Promise.all([
        adminApi.getStats(),
        adminApi.listCafes({
          status: statusFilter || undefined,
          search: search.trim() || undefined,
        }),
      ]);
      setStats(loadedStats);
      setCafes(loadedCafes);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load Super Admin console.');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, statusFilter, search]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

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

  async function handleStatusChange(cafeId, nextStatus) {
    setError('');
    setNotice('');
    try {
      await adminApi.updateCafeStatus(cafeId, nextStatus);
      setNotice(`Kitchen status changed to ${nextStatus}.`);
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
            <span>Kitchens</span>
            <strong className="tabular-nums">{stats.cafes.total}</strong>
            <small>
              {stats.cafes.approved} approved · {stats.cafes.pending} pending ·{' '}
              {stats.cafes.suspended} suspended
            </small>
          </div>
          <div className="kpi-card">
            <span>Users</span>
            <strong className="tabular-nums">{stats.users.total}</strong>
            <small>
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
          <h2>Tenant kitchens ({cafes.length})</h2>
          <div className="admin-filters">
            <input
              type="search"
              placeholder="Search kitchen, slug, owner…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kitchen &amp; Slug</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Plan</th>
                <th>Month Orders</th>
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
                  <td className="table-actions">
                    {c.status !== 'APPROVED' && (
                      <button
                        type="button"
                        className="btn-forest btn-compact"
                        onClick={() => handleStatusChange(c.id, 'APPROVED')}
                      >
                        Approve
                      </button>
                    )}
                    {c.status !== 'SUSPENDED' && (
                      <button
                        type="button"
                        className="button--danger btn-compact"
                        onClick={() => handleStatusChange(c.id, 'SUSPENDED')}
                      >
                        Suspend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default AdminDashboardPage;
