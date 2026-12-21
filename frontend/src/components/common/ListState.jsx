export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="skeleton-grid" role="status" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton-card" aria-hidden="true">
          <div className="skeleton-block" />
          <div className="skeleton-line skeleton-line--title" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line--short" />
        </div>
      ))}
    </div>
  );
}

export function ListRowSkeleton({ count = 4 }) {
  return (
    <div className="skeleton-stack" role="status" aria-busy="true" aria-label="Loading list">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton-card" aria-hidden="true">
          <div className="skeleton-line skeleton-line--title" />
          <div className="skeleton-line skeleton-line--short" />
        </div>
      ))}
    </div>
  );
}

export function RouteSkeleton() {
  return (
    <div className="container storefront" style={{ maxWidth: 960 }}>
      <CardGridSkeleton count={3} />
    </div>
  );
}

export function ErrorStatePanel({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="state-panel state-panel--error" role="alert">
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {onRetry && (
        <button type="button" className="btn-primary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
