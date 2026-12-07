import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import feedbackApi from '../../api/feedback.api';
import useAuth from '../../hooks/useAuth';
import StarRating from './StarRating.jsx';
import { formatDate } from '../../utils/format';

const CATEGORY_LABELS = {
  FEATURE_REQUEST: 'Change / Feature Request',
  SUGGESTION: 'App Review & Suggestion',
  BUG: 'Bug Report',
  PRAISE: 'Praise',
};

const ROLE_LABELS = {
  CUSTOMER: 'Customer',
  CAFE_OWNER: 'Kitchen Owner',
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
      setNotice('Thank you! Your app feedback and requested changes have been saved.');
    } catch (err) {
      const details = err.response?.data?.details;
      setError(details?.[0]?.message || err.response?.data?.message || 'Could not send feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  const visibleEntries = maxVisible ? entries.slice(0, maxVisible) : entries;

  return (
    <section className={`feedback-box ${compact ? 'feedback-box--compact' : ''}`}>
      <div className="feedback-box__grid">
        <div className="panel-card">
          <h2>App feedback &amp; change requests</h2>
          <p className="cafe-card__meta">
            Customers and kitchen owners can rate the HomeCafe app and request improvements or new
            features.
          </p>

          {!isAuthenticated ? (
            <div className="feedback-login-prompt">
              <p>
                Sign in as a customer or kitchen owner to submit a review or request a change.
              </p>
              <Link to="/login" className="btn-primary">
                Sign in to share feedback
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <p className="cafe-card__meta" style={{ marginTop: '0.6rem' }}>
                Posting as <strong>{user.name}</strong> ({ROLE_LABELS[user.role] || user.role})
              </p>

              <label htmlFor="fb-category">Type of feedback</label>
              <select
                id="fb-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="FEATURE_REQUEST">Ask for a change / feature</option>
                <option value="SUGGESTION">General app review / suggestion</option>
                <option value="BUG">Report a problem</option>
                <option value="PRAISE">Share what you love</option>
              </select>

              <label htmlFor="fb-rating">Rate the HomeCafe app</label>
              <StarRating
                id="fb-rating"
                label="Rate the HomeCafe app"
                value={rating}
                onChange={setRating}
              />

              <label htmlFor="fb-message">Your review or requested change</label>
              <textarea
                id="fb-message"
                rows={3}
                required
                minLength={5}
                placeholder="Tell us what works well or what changes you want added to HomeCafe…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />

              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              {notice && <p className="form-notice">{notice}</p>}

              <button type="submit" disabled={submitting} className="btn-forest">
                {submitting ? 'Sending…' : 'Submit app feedback'}
              </button>
            </form>
          )}
        </div>

        <div className="panel-card">
          <div className="section-header">
            <h2>Community suggestions ({entries.length})</h2>
            {compact && entries.length > maxVisible && (
              <Link to="/feedback" className="text-link">
                View all →
              </Link>
            )}
          </div>

          {loading ? (
            <p className="cafe-card__meta">Loading feedback…</p>
          ) : visibleEntries.length === 0 ? (
            <p className="cafe-card__meta">No feedback submitted yet. Be the first!</p>
          ) : (
            <ul className="feedback-list">
              {visibleEntries.map((item) => (
                <li key={item.id} className="feedback-item">
                  <div className="feedback-item__top">
                    <div>
                      <strong>{item.authorName}</strong>{' '}
                      <span className="cafe-card__meta">
                        · {ROLE_LABELS[item.userRole] || item.userRole} ·{' '}
                        {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                    </div>
                    <StarRating value={item.rating} />
                  </div>
                  <p className="feedback-item__msg">{item.message}</p>
                  <p className="cafe-card__meta">
                    Status: <strong>{STATUS_LABELS[item.status] || item.status}</strong> ·{' '}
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
