import ShareCafePanel from '../cafe/ShareCafePanel.jsx';
import MenuStoryPosterCard from '../cafe/MenuStoryPosterCard.jsx';
import OwnerReviewsPanel from '../cafe/OwnerReviewsPanel.jsx';

export default function OwnerReviewsTab({ dashboard }) {
  const { cafe, foods, reviewSummary, reviewsData } = dashboard;

  return (
    <section className="dashboard-section kitchen-ops-stack">
      <ShareCafePanel cafe={cafe} />
      <MenuStoryPosterCard cafe={cafe} foods={foods} reviewSummary={reviewSummary} />
      <OwnerReviewsPanel reviewsData={reviewsData} />
    </section>
  );
}
