import { formatCurrency } from '../../utils/format';

function DishCustomiser({ options, selected, onChange, disabled = false, idPrefix = 'dish' }) {
  const spiceLevels = options?.spiceLevels || [];
  const extras = options?.extras || [];
  const removals = options?.removals || [];

  if (spiceLevels.length === 0 && extras.length === 0 && removals.length === 0) {
    return null;
  }

  function handleSpiceToggle(level) {
    if (disabled) return;
    onChange({
      ...selected,
      spiceLevel: selected.spiceLevel === level ? null : level,
    });
  }

  function handleExtraToggle(extraId) {
    if (disabled) return;
    const current = new Set(selected.extras || []);
    if (current.has(extraId)) current.delete(extraId);
    else current.add(extraId);
    onChange({ ...selected, extras: [...current] });
  }

  function handleRemovalToggle(removal) {
    if (disabled) return;
    const current = new Set(selected.removals || []);
    if (current.has(removal)) current.delete(removal);
    else current.add(removal);
    onChange({ ...selected, removals: [...current] });
  }

  return (
    <div className="dish-customiser">
      {spiceLevels.length > 0 && (
        <div className="dish-customiser__group" role="group" aria-labelledby={`${idPrefix}-spice`}>
          <span id={`${idPrefix}-spice`} className="dish-customiser__label">
            Spice level
          </span>
          <div className="dish-customiser__chips">
            {spiceLevels.map((level) => {
              const active = selected.spiceLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => handleSpiceToggle(level)}
                  className={`custom-chip ${active ? 'custom-chip--active' : ''}`}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {extras.length > 0 && (
        <div className="dish-customiser__group" role="group" aria-labelledby={`${idPrefix}-extras`}>
          <span id={`${idPrefix}-extras`} className="dish-customiser__label">
            Add extras
          </span>
          <div className="dish-customiser__chips">
            {extras.map((ex) => {
              const active = (selected.extras || []).includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => handleExtraToggle(ex.id)}
                  className={`custom-chip ${active ? 'custom-chip--active' : ''}`}
                >
                  <span>+ {ex.label}</span>
                  {ex.priceDelta > 0 && (
                    <span className="custom-chip__delta tabular-nums">
                      +{formatCurrency(ex.priceDelta)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {removals.length > 0 && (
        <div className="dish-customiser__group" role="group" aria-labelledby={`${idPrefix}-removals`}>
          <span id={`${idPrefix}-removals`} className="dish-customiser__label">
            Leave out
          </span>
          <div className="dish-customiser__chips">
            {removals.map((rem) => {
              const active = (selected.removals || []).includes(rem);
              return (
                <button
                  key={rem}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => handleRemovalToggle(rem)}
                  className={`custom-chip custom-chip--remove ${active ? 'custom-chip--active' : ''}`}
                >
                  {rem}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default DishCustomiser;
