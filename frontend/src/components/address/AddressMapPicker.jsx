import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';

const DEFAULT_CENTER = [31.5204, 74.3587]; // Lahore default center

const pinIcon = L.divIcon({
  className: 'hc-map-pin-icon',
  html: `<svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 0C7.163 0 0 7.163 0 16c0 10.667 16 24 16 24s16-13.333 16-24C32 7.163 24.837 0 16 0z" fill="#C84B31"/>
    <circle cx="16" cy="15" r="6" fill="#FFFBF5"/>
  </svg>`,
  iconSize: [32, 40],
  iconAnchor: [16, 40],
});

function MapClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);
  return null;
}

function AddressMapPicker({ lat, lng, onChange }) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const hasPin =
    lat !== '' &&
    lat !== null &&
    lat !== undefined &&
    lng !== '' &&
    lng !== null &&
    lng !== undefined &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng));

  const center = useMemo(
    () => (hasPin ? [Number(lat), Number(lng)] : DEFAULT_CENTER),
    [hasPin, lat, lng]
  );

  function handleUseGps() {
    if (!navigator.geolocation) {
      setGeoError('GPS location is not supported on this browser.');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
      },
      () => {
        setGeoError('Could not read your GPS location. Tap anywhere on the map to drop a pin.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  return (
    <div className="address-map-picker">
      <div className="address-map-picker__bar">
        <span className="cafe-card__meta">
          {hasPin
            ? `Pin set: ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`
            : 'Tap anywhere on the map to drop your delivery pin'}
        </span>
        <button
          type="button"
          className="button--secondary btn-compact"
          disabled={locating}
          onClick={handleUseGps}
        >
          {locating ? 'Locating…' : 'Use my GPS'}
        </button>
      </div>

      {geoError && <p className="form-error">{geoError}</p>}

      <div className="address-map-picker__frame">
        <MapContainer
          center={center}
          zoom={13}
          scrollWheelZoom={false}
          style={{ height: '240px', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap center={center} />
          <MapClickHandler onPick={onChange} />
          {hasPin && (
            <Marker
              position={center}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend(e) {
                  const pos = e.target.getLatLng();
                  onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
                },
              }}
            />
          )}
        </MapContainer>
      </div>
    </div>
  );
}

export default AddressMapPicker;
