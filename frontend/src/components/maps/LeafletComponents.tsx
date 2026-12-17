import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import L from 'leaflet';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { LocateFixed } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { FoodListing } from '@/types/domain';
import { calculateUrgency, CATEGORY_LABELS, formatRemainingTime } from '@/utils/urgency';
import { UrgencyBadge } from '@/components/common/UrgencyBadge';

// Fix default marker icons in Vite bundles without breaking offline/test environments
const pinIcon = L.divIcon({
  className: 'annasetu-pin',
  html: `<div style="width:24px;height:24px;border-radius:9999px;background:#166534;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function RecenterHelper({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

export function LocationPicker({
  latitude,
  longitude,
  onChange,
}: {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}) {
  const handleGeolocate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        // User denied or unavailable; manual coordinates remain editable
      }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#1F2937]">
          Click map to position pickup pin
        </span>
        <button
          type="button"
          onClick={handleGeolocate}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#166534]/25 bg-[#DCFCE7]/60 px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-[#DCFCE7]"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          Use Current Location
        </button>
      </div>

      <div className="h-56 w-full overflow-hidden rounded-2xl border border-emerald-900/15">
        <MapContainer
          center={[latitude, longitude]}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterHelper center={[latitude, longitude]} />
          <ClickHandler onPick={onChange} />
          <Marker position={[latitude, longitude]} icon={pinIcon} />
        </MapContainer>
      </div>
    </div>
  );
}

const URGENCY_MARKER_COLORS = {
  normal: '#22C55E',
  priority: '#F59E0B',
  urgent: '#DC2626',
  expired: '#94A3B8',
};

export function FoodRescueMap({
  listings,
  userCenter,
  onSelectListing,
  heightClass = 'h-[460px]',
}: {
  listings: FoodListing[];
  userCenter: [number, number];
  onSelectListing?: (listing: FoodListing) => void;
  heightClass?: string;
}) {
  return (
    <div className={`w-full overflow-hidden rounded-2xl border border-emerald-900/15 bg-white shadow-card ${heightClass}`}>
      <MapContainer center={userCenter} zoom={12} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterHelper center={userCenter} />

        {/* User / Collector Org marker */}
        <CircleMarker
          center={userCenter}
          radius={9}
          pathOptions={{ color: '#14532D', fillColor: '#166534', fillOpacity: 0.9, weight: 3 }}
        >
          <Popup>
            <div className="text-xs font-bold text-[#14532D]">Your Current / Organisation Location</div>
          </Popup>
        </CircleMarker>

        {listings.map((item) => {
          const urgency = item.status === 'available' ? calculateUrgency(item.safe_consume_by) : 'expired';
          const color = item.status === 'available' ? URGENCY_MARKER_COLORS[urgency] : '#94A3B8';
          return (
            <CircleMarker
              key={item.id}
              center={[item.latitude, item.longitude]}
              radius={10}
              pathOptions={{ color: '#ffffff', fillColor: color, fillOpacity: 0.92, weight: 2.5 }}
              eventHandlers={{
                click: () => onSelectListing?.(item),
              }}
            >
              <Popup>
                <div className="min-w-[200px] space-y-1.5 text-xs">
                  <p className="font-bold text-[#1F2937]">{item.title}</p>
                  <p className="text-[#64748B]">
                    {item.donor_profile?.organisation_name || 'Donor'} • {item.city}
                  </p>
                  <p className="font-semibold text-[#166534]">
                    {item.quantity} {item.unit} ({CATEGORY_LABELS[item.category]})
                  </p>
                  <div className="pt-0.5">
                    <UrgencyBadge safeConsumeBy={item.safe_consume_by} />
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    {formatRemainingTime(item.safe_consume_by)}
                  </p>
                  <Link
                    to={`/collector/food/${item.id}`}
                    className="mt-1 inline-block rounded-lg bg-[#166534] px-3 py-1.5 text-[11px] font-bold text-white"
                  >
                    View &amp; Request
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}

