function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { page, totalPages, hasNextPage, hasPreviousPage } = pagination;

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        className="button--secondary"
        disabled={!hasPreviousPage}
        onClick={() => onPageChange(page - 1)}
      >
        Previous
      </button>

      <span aria-live="polite">
        Page {page} of {totalPages}
      </span>

      <button
        className="button--secondary"
        disabled={!hasNextPage}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}

export default Pagination;
