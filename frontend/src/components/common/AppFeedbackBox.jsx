import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import feedbackApi from '../../api/feedback.api';
import useAuth from '../../hooks/useAuth';
import StarRating from './StarRating.jsx';
import { formatDate } from '../../utils/format';

const CATEGORY_LABELS = {
  FEATURE_REQUEST: 'Feature Request',
  SUGGESTION: 'Suggestion',
  BUG: 'Bug Report',
  PRAISE: 'Praise',
};

const ROLE_LABELS = {
  CUSTOMER: 'Customer',
  CAFE_OWNER: 'Home Chef',
  DRIVER: 'Driver',
  SUPER_ADMIN: 'Admin',
};

const STATUS_LABELS = {
  NEW: 'Received',
  REVIEWED: 'Reviewed',
  PLANNED: 'Planned',
};

function AppFeedbackBox({ maxVisible = 6, compact = false }) {
  const { user, isAuthenticated } = useAuth();

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(!compact);
  const [category, setCategory] = useState('FEATURE_REQUEST');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await feedbackApi.listFeedback();
      setEntries(data || []);
    } catch {
      // Keep UI clean if list fails transiently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const created = await feedbackApi.submitFeedback({
        category,
        rating,
        message: message.trim(),
      });
      setEntries((prev) => [created, ...prev]);
      setMessage('');
      setRating(5);
      setNotice('Thank you! Your feedback has been saved.');
    } catch (err) {
      const details = err.response?.data?.details;
      setError(details?.[0]?.message || err.response?.data?.message || 'Could not send feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  const visibleEntries = maxVisible ? entries.slice(0, maxVisible) : entries;

  if (compact && !expanded) {
    return (
      <section className="panel-card feedback-compact-bar" aria-label="App feedback">
        <div className="feedback-compact-bar__head">
          <div>
            <strong style={{ fontSize: '0.98rem' }}>Help improve HomeCafe</strong>
            <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
              Share an idea, report an issue, or read {entries.length}{' '}
              {entries.length === 1 ? 'community note' : 'community notes'}.
            </p>
          </div>
          <div className="feedback-compact-bar__actions">
            <button
              type="button"
              className="btn-forest btn-compact"
              onClick={() => setExpanded(true)}
            >
              Share feedback
            </button>
            <Link to="/feedback" className="button--secondary btn-compact">
              View all ({entries.length})
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={`feedback-box ${compact ? 'feedback-box--compact' : ''}`}>
      <div className="feedback-box__grid">
        <div className="panel-card feedback-card">
          <div className="section-header" style={{ marginBottom: '4px' }}>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Share feedback</h2>
            {compact && (
              <button
                type="button"
                className="notif-panel__close"
                aria-label="Collapse feedback box"
                onClick={() => setExpanded(false)}
              >
                ✕
              </button>
            )}
          </div>
          <p className="cafe-card__meta" style={{ margin: '0 0 10px' }}>
            Rate HomeCafe or suggest a feature you want next.
          </p>

          {!isAuthenticated ? (
            <div className="feedback-login-prompt">
              <p style={{ margin: '0 0 8px' }}>Sign in to post feedback or feature requests.</p>
              <Link to="/login" className="btn-primary btn-compact">
                Sign in to share feedback
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="feedback-form-compact">
              <div className="feedback-form-compact__row">
                <div>
                  <label htmlFor="fb-category" style={{ marginTop: 0 }}>
                    Category
                  </label>
                  <select
                    id="fb-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="FEATURE_REQUEST">Feature request</option>
                    <option value="SUGGESTION">App suggestion</option>
                    <option value="BUG">Report a bug</option>
                    <option value="PRAISE">Praise</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fb-rating" style={{ marginTop: 0 }}>
                    Rating ({ROLE_LABELS[user.role] || 'User'})
                  </label>
                  <StarRating
                    id="fb-rating"
                    label="Rate the HomeCafe app"
                    value={rating}
                    onChange={setRating}
                  />
                </div>
              </div>

              <label htmlFor="fb-message">Message</label>
              <textarea
                id="fb-message"
                rows={2}
                required
                minLength={5}
                placeholder="What works well or what should we improve?"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />

              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              {notice && <p className="form-notice">{notice}</p>}

              <button type="submit" disabled={submitting} className="btn-forest btn-compact">
                {submitting ? 'Sending…' : 'Send feedback'}
              </button>
            </form>
          )}
        </div>

        <div className="panel-card feedback-card">
          <div className="section-header" style={{ marginBottom: '8px' }}>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
              Community notes ({entries.length})
            </h2>
            {compact && entries.length > maxVisible && (
              <Link to="/feedback" className="text-link">
                View all →
              </Link>
            )}
          </div>

          {loading ? (
            <p className="cafe-card__meta">Loading feedback…</p>
          ) : visibleEntries.length === 0 ? (
            <p className="cafe-card__meta">No feedback yet. Be the first!</p>
          ) : (
            <ul className="feedback-list feedback-list--compact">
              {visibleEntries.map((item) => (
                <li key={item.id} className="feedback-item">
                  <div className="feedback-item__top">
                    <div>
                      <strong>{item.authorName}</strong>{' '}
                      <span className="cafe-card__meta">
                        · {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                    </div>
                    <StarRating value={item.rating} />
                  </div>
                  <p className="feedback-item__msg">{item.message}</p>
                  <p className="cafe-card__meta" style={{ margin: 0 }}>
                    <strong>{STATUS_LABELS[item.status] || item.status}</strong> ·{' '}
                    {formatDate(item.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export default AppFeedbackBox;
