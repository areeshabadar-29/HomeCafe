import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function LiveDeliveryMap({ driverLat, driverLng, driverName, deliveryLat, deliveryLng }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const driverMarkerRef = useRef(null);
  const dropMarkerRef = useRef(null);

  const hasDriver = Number.isFinite(Number(driverLat)) && Number.isFinite(Number(driverLng));
  const hasDrop = Number.isFinite(Number(deliveryLat)) && Number.isFinite(Number(deliveryLng));

  useEffect(() => {
    if (!containerRef.current || !hasDriver) return undefined;

    const lat = Number(driverLat);
    const lng = Number(driverLng);

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        center: [lat, lng],
        zoom: 15,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const driverIcon = L.divIcon({
        className: 'live-map-pin live-map-pin--driver',
        html: '<span>Rider</span>',
        iconSize: [54, 26],
        iconAnchor: [27, 13],
      });

      driverMarkerRef.current = L.marker([lat, lng], { icon: driverIcon })
        .addTo(map)
        .bindPopup(driverName ? `${driverName} (Live)` : 'Delivery rider');

      if (hasDrop) {
        const dropIcon = L.divIcon({
          className: 'live-map-pin live-map-pin--drop',
          html: '<span>Drop</span>',
          iconSize: [48, 24],
          iconAnchor: [24, 12],
        });
        dropMarkerRef.current = L.marker([Number(deliveryLat), Number(deliveryLng)], {
          icon: dropIcon,
        })
          .addTo(map)
          .bindPopup('Delivery address');

        const bounds = L.latLngBounds([
          [lat, lng],
          [Number(deliveryLat), Number(deliveryLng)],
        ]);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
      }

      mapRef.current = map;
    } else {
      driverMarkerRef.current?.setLatLng([lat, lng]);
      mapRef.current.panTo([lat, lng], { animate: true });
    }

    return undefined;
  }, [hasDriver, hasDrop, driverLat, driverLng, driverName, deliveryLat, deliveryLng]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  if (!hasDriver) return null;

  return (
    <div
      ref={containerRef}
      className="live-delivery-map"
      role="region"
      aria-label="Live delivery driver location map"
    />
  );
}

export default LiveDeliveryMap;
