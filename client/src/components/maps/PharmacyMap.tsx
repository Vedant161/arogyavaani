import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';

export type HealthcareMarkerType = 'patient' | 'pharmacy' | 'hospital' | 'doctor';

const MARKER_COLORS: Record<HealthcareMarkerType, { bg: string; label: string }> = {
  patient: { bg: '#1456D8', label: 'P' },
  pharmacy: { bg: '#16A34A', label: 'Rx' },
  hospital: { bg: '#DC2626', label: 'H' },
  doctor: { bg: '#0D9488', label: 'Dr' }
};

function createTypedIcon(type: HealthcareMarkerType = 'pharmacy') {
  const cfg = MARKER_COLORS[type] || MARKER_COLORS.pharmacy;
  return L.divIcon({
    className: 'arogyavaani-map-marker',
    html: `<div style="background:${cfg.bg};color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,0.3);">${cfg.label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14]
  });
}

export interface MapMarkerItem {
  id: string;
  title: string;
  subtitle?: string;
  lat: number;
  lng: number;
  type?: HealthcareMarkerType;
}

export interface HealthcareMapProps {
  center?: [number, number];
  zoom?: number;
  markers: MapMarkerItem[];
  routeWaypoints?: Array<[number, number]>;
  distanceLabel?: string;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  onSelectMarker?: (marker: MapMarkerItem) => void;
}

export const HealthcareMap: React.FC<HealthcareMapProps> = ({
  center = [18.6011, 73.7641],
  zoom = 13,
  markers,
  routeWaypoints,
  distanceLabel,
  loading = false,
  error = null,
  emptyMessage = 'No locations found matching current filters.',
  onSelectMarker
}) => {
  const validMarkers = markers.filter(
    (m) => typeof m.lat === 'number' && typeof m.lng === 'number' && !Number.isNaN(m.lat) && !Number.isNaN(m.lng)
  );

  const mapCenter: [number, number] =
    validMarkers.length > 0 && (!center || (center[0] === 18.6011 && center[1] === 73.7641))
      ? [validMarkers[0].lat, validMarkers[0].lng]
      : center;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          marginBottom: '0.5rem'
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.78rem' }}>
          <span className="badge badge-blue">● P: Patient</span>
          <span className="badge badge-green">● Rx: Pharmacy</span>
          <span className="badge badge-red">● H: Hospital</span>
          <span className="badge badge-teal">● Dr: Doctor</span>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Map data &copy; OpenStreetMap contributors • Routing: OSRM
        </span>
      </div>

      {distanceLabel && (
        <div className="alert alert-info" style={{ marginBottom: '0.5rem', padding: '0.45rem 0.75rem' }}>
          <strong>Route &amp; Distance Info:</strong> {distanceLabel}
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '0.5rem', padding: '0.5rem 0.75rem' }}>
          <strong>Map Service Error:</strong> {error}
        </div>
      )}

      {loading ? (
        <div
          className="map-container"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#F1F5F9',
            color: 'var(--text-muted)',
            fontWeight: 600
          }}
        >
          Loading OpenStreetMap &amp; live coordinates...
        </div>
      ) : (
        <>
          {validMarkers.length === 0 && (
            <div className="alert alert-warning" style={{ marginBottom: '0.5rem', padding: '0.5rem 0.75rem' }}>
              {emptyMessage}
            </div>
          )}
          <div className="map-container">
            <MapContainer
              key={`${mapCenter[0].toFixed(3)}-${mapCenter[1].toFixed(3)}-${validMarkers.length}`}
              center={mapCenter}
              zoom={zoom}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {validMarkers.map((m) => (
                <Marker
                  key={m.id}
                  position={[m.lat, m.lng]}
                  icon={createTypedIcon(m.type || 'pharmacy')}
                  eventHandlers={
                    onSelectMarker
                      ? {
                          click: () => onSelectMarker(m)
                        }
                      : undefined
                  }
                >
                  <Popup>
                    <strong>{m.title}</strong>
                    {m.subtitle && <div style={{ fontSize: '0.84rem', marginTop: '0.2rem' }}>{m.subtitle}</div>}
                    <div style={{ fontSize: '0.75rem', color: '#52607A', marginTop: '0.2rem' }}>
                      Lat: {m.lat.toFixed(4)}, Lng: {m.lng.toFixed(4)}
                    </div>
                  </Popup>
                </Marker>
              ))}
              {routeWaypoints && routeWaypoints.length >= 2 && (
                <Polyline positions={routeWaypoints} color="#1456D8" weight={4} />
              )}
            </MapContainer>
          </div>
        </>
      )}
    </div>
  );
};

// Re-export PharmacyMap as alias so all existing imports continue working without duplication
export const PharmacyMap = HealthcareMap;
