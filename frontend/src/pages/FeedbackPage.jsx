import { Link } from 'react-router-dom';
import AppFeedbackBox from '../components/common/AppFeedbackBox.jsx';

function FeedbackPage() {
  return (
    <div className="container storefront">
      <p>
        <Link to="/" className="text-link">
          ← Back to kitchens
        </Link>
      </p>

      <header style={{ marginBottom: '1.25rem' }}>
        <h1 style={{ margin: '0 0 6px' }}>HomeCafe feedback &amp; requests</h1>
        <p className="cafe-card__meta">
          Whether you order meals or cook from your home kitchen, share your experience and tell us
          what features or changes you want next.
        </p>
      </header>

      <AppFeedbackBox maxVisible={50} />
    </div>
  );
}

export default FeedbackPage;
