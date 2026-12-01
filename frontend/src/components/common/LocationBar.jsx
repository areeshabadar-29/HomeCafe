import useLocationPrefs from '../../hooks/useLocationPrefs';

function LocationBar({ compact = false }) {
  const {
    location,
    presets,
    detecting,
    geoError,
    setPreset,
    setRadiusKm,
    detectCurrentLocation,
  } = useLocationPrefs();

  const matchingPreset = presets.find(
    (p) => p.lat === location.lat && p.lng === location.lng
  );
  const selectedPresetId = matchingPreset ? matchingPreset.id : 'custom';

  return (
    <section className={`location-bar ${compact ? 'location-bar--compact' : ''}`} aria-label="Delivery location">
      <div className="location-bar__main">
        <div className="location-bar__pin" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
        </div>
        <div className="location-bar__label">
          <span className="location-bar__eyebrow">Delivering around</span>
          <strong>{location.label}</strong>
        </div>
      </div>

      <div className="location-bar__controls">
        <label htmlFor="location-preset-select" className="visually-hidden">
          Choose neighborhood
        </label>
        <select
          id="location-preset-select"
          value={selectedPresetId}
          onChange={(e) => setPreset(e.target.value)}
        >
          {selectedPresetId === 'custom' && (
            <option value="custom">{location.label}</option>
          )}
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>

        {location.lat !== null && (
          <>
            <label htmlFor="location-radius-select" className="visually-hidden">
              Search radius
            </label>
            <select
              id="location-radius-select"
              value={location.radiusKm || ''}
              onChange={(e) => setRadiusKm(e.target.value)}
            >
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="25">Within 25 km</option>
              <option value="">Any distance</option>
            </select>
          </>
        )}

        <button
          type="button"
          className="button--secondary location-bar__gps"
          onClick={detectCurrentLocation}
          disabled={detecting}
        >
          {detecting ? 'Locating…' : 'Use GPS'}
        </button>
      </div>

      {geoError && (
        <p role="alert" className="location-bar__error">
          {geoError}
        </p>
      )}
    </section>
  );
}

export default LocationBar;
