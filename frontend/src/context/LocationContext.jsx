import { createContext, useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'homecafe_location';

const LOCATION_PRESETS = [
  { id: 'all', label: 'All areas', lat: null, lng: null },
  { id: 'gulberg', label: 'Gulberg, Lahore', lat: 31.5102, lng: 74.3441 },
  { id: 'model-town', label: 'Model Town, Lahore', lat: 31.4839, lng: 74.3257 },
  { id: 'dha-5', label: 'DHA Phase 5, Lahore', lat: 31.4697, lng: 74.4071 },
  { id: 'johar-town', label: 'Johar Town, Lahore', lat: 31.4697, lng: 74.2728 },
  { id: 'clifton', label: 'Clifton, Karachi', lat: 24.8138, lng: 67.0299 },
];

const DEFAULT_LOCATION = {
  label: 'Gulberg, Lahore',
  lat: 31.5102,
  lng: 74.3441,
  radiusKm: 25,
};

function loadLocation() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LOCATION;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.label !== 'string') return DEFAULT_LOCATION;
    return parsed;
  } catch {
    return DEFAULT_LOCATION;
  }
}

const LocationContext = createContext(null);

function LocationProvider({ children }) {
  const [location, setLocationState] = useState(loadLocation);
  const [detecting, setDetecting] = useState(false);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
    } catch {
      // Ignore storage quota errors
    }
  }, [location]);

  const setPreset = useCallback((presetId) => {
    setGeoError('');
    const found = LOCATION_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setLocationState((prev) => ({
      ...prev,
      label: found.label,
      lat: found.lat,
      lng: found.lng,
    }));
  }, []);

  const setCustomLocation = useCallback((next) => {
    setGeoError('');
    setLocationState((prev) => ({ ...prev, ...next }));
  }, []);

  const setRadiusKm = useCallback((radiusKm) => {
    setLocationState((prev) => ({
      ...prev,
      radiusKm: radiusKm ? Number(radiusKm) : null,
    }));
  }, []);

  const detectCurrentLocation = useCallback(() => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Browser location is not supported. Pick a neighborhood instead.');
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationState((prev) => ({
          ...prev,
          label: 'Current GPS location',
          lat: Math.round(pos.coords.latitude * 10000) / 10000,
          lng: Math.round(pos.coords.longitude * 10000) / 10000,
        }));
        setDetecting(false);
      },
      () => {
        setGeoError('Location permission denied. Pick a neighborhood from the list.');
        setDetecting(false);
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  }, []);

  return (
    <LocationContext.Provider
      value={{
        location,
        presets: LOCATION_PRESETS,
        detecting,
        geoError,
        setPreset,
        setCustomLocation,
        setRadiusKm,
        detectCurrentLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export { LocationContext, LocationProvider, LOCATION_PRESETS };
