function StarRating({ value = 0, onChange, label, id }) {
  const interactive = typeof onChange === 'function';

  if (!interactive) {
    const rounded = Math.round(Number(value) || 0);
    return (
      <span className="star-display" aria-label={`${value} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= rounded ? 'star-display--filled' : 'star-display--empty'}>
            ★
          </span>
        ))}
      </span>
    );
  }

  return (
    <div className="star-picker" role="radiogroup" aria-label={label || 'Rating'} id={id}>
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= value;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
            className={`star-picker__btn ${active ? 'star-picker__btn--active' : ''}`}
            onClick={() => onChange(n)}
          >
            ★
          </button>
        );
      })}
      <span className="star-picker__text tabular-nums">{value} / 5</span>
    </div>
  );
}

export default StarRating;
