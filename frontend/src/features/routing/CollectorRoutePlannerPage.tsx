import 'leaflet/dist/leaflet.css';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { Route, Truck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import { API_BASE_URL, authHeaders } from '@/services/api/backendClient';
import { isSupabaseConfigured } from '@/services/supabase/client';
import type { FoodListing } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/common/StatCard';
import { haversineKm } from '@/utils/matching';

function numberedIcon(n: number) {
  return L.divIcon({
    className: 'route-stop-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:#166534;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${n}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

export function CollectorRoutePlannerPage() {
  const { profile } = useAuth();
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [vehicleCap, setVehicleCap] = useState(120);
  const [plan, setPlan] = useState<{
    solver_used: string;
    routing_provider: string;
    total_distance_km: number;
    estimated_duration_minutes: number;
    distance_saved_km: number;
    vehicle_capacity_utilisation_percent: number;
    estimated_transport_emissions_kg_co2e: number;
    polyline_coordinates: [number, number][];
    assigned_stops: Array<{
      stop_order: number;
      listing_id: string;
      title: string;
      latitude: number;
      longitude: number;
      arrival_minute_offset: number;
      demand_quantity: number;
    }>;
    unassigned_stops: Array<{ listing_id: string; reason: string }>;
  } | null>(null);

  useEffect(() => {
    dataService.getAvailableListings().then((items) => {
      setListings(items);
      setSelectedIds(items.slice(0, 3).map((i) => i.id));
    });
  }, []);

  const depotLat = profile?.latitude ?? 19.0195;
  const depotLng = profile?.longitude ?? 72.8432;

  const handleOptimise = async () => {
    const selected = listings.filter((l) => selectedIds.includes(l.id));
    if (selected.length === 0) {
      toast.error('Select at least one stop.');
      return;
    }

    if (isSupabaseConfigured) {
      try {
        const headers = await authHeaders();
        const res = await fetch(`${API_BASE_URL}/api/v2/routing/optimise`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            stops: selected.map((s) => ({
              listing_id: s.id,
              title: s.title,
              latitude: s.latitude,
              longitude: s.longitude,
              demand_quantity: s.weight_kg ?? s.quantity,
              pickup_start: s.pickup_start,
              pickup_end: s.pickup_end,
              refrigeration_required: s.refrigeration_required,
            })),
            vehicle: {
              depot_latitude: depotLat,
              depot_longitude: depotLng,
              vehicle_capacity: vehicleCap,
              refrigeration_available: true,
              use_osrm: false,
            },
          }),
        });
        if (res.ok) {
          setPlan(await res.json());
          toast.success('Multi-stop pickup route optimised.');
          return;
        }
      } catch {
        // Fallback below
      }
    }

    // Approximate fallback when FastAPI VRPTW is offline
    let curLat = depotLat;
    let curLng = depotLng;
    let totalKm = 0;
    let totalMins = 0;
    let load = 0;
    const assigned = [];
    const unassigned = [];
    const poly: [number, number][] = [[depotLat, depotLng]];

    for (const s of selected) {
      const q = s.weight_kg ?? s.quantity;
      if (load + q > vehicleCap) {
        unassigned.push({ listing_id: s.id, reason: 'Exceeds vehicle capacity' });
        continue;
      }
      const d = haversineKm(curLat, curLng, s.latitude, s.longitude);
      totalKm += d;
      totalMins += Math.max(5, Math.round((d / 18) * 60)) + 10;
      load += q;
      assigned.push({
        stop_order: assigned.length + 1,
        listing_id: s.id,
        title: s.title,
        latitude: s.latitude,
        longitude: s.longitude,
        arrival_minute_offset: totalMins,
        demand_quantity: q,
      });
      poly.push([s.latitude, s.longitude]);
      curLat = s.latitude;
      curLng = s.longitude;
    }
    totalKm += haversineKm(curLat, curLng, depotLat, depotLng);
    poly.push([depotLat, depotLng]);

    setPlan({
      solver_used: 'approximate_haversine_fallback',
      routing_provider: 'haversine_straight_line_fallback',
      total_distance_km: Math.round(totalKm * 100) / 100,
      estimated_duration_minutes: totalMins,
      distance_saved_km: 0,
      vehicle_capacity_utilisation_percent: Math.round((load / vehicleCap) * 1000) / 10,
      estimated_transport_emissions_kg_co2e: Math.round(totalKm * 0.21 * 100) / 100,
      polyline_coordinates: poly,
      assigned_stops: assigned,
      unassigned_stops: unassigned,
    });
    toast.info('Computed approximate fallback route (start FastAPI for OR-Tools VRPTW).');
  };

  return (
    <DashboardLayout
      title="Intelligent Route Planner"
      subtitle="Estimated multi-stop pickup sequence (road/travel durations are illustrative estimates, not live traffic)."
    >
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-4">
            <h2 className="text-base font-bold text-[#1F2937]">Select Pickup Stops</h2>
            <div>
              <label className="block text-xs font-bold">Vehicle Capacity (kg/units)</label>
              <input
                type="number"
                value={vehicleCap}
                onChange={(e) => setVehicleCap(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {listings.map((l) => (
                <label key={l.id} className="flex items-start gap-2 rounded-xl border p-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(l.id)}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked ? [...prev, l.id] : prev.filter((x) => x !== l.id)
                      )
                    }
                    className="mt-0.5 accent-[#166534]"
                  />
                  <div>
                    <p className="font-bold text-[#1F2937]">{l.title}</p>
                    <p className="text-[#64748B]">{l.quantity} {l.unit} • {l.city}</p>
                  </div>
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={handleOptimise}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] py-2.5 text-xs font-bold text-white"
            >
              <Route className="h-4 w-4" /> Optimise Pickup Route
            </button>
          </div>

          <div className="lg:col-span-8 space-y-4">
            {plan && (
              <div className="grid gap-3 sm:grid-cols-4">
                <StatCard label="Route Distance" value={`${plan.total_distance_km} km`} subtext={plan.solver_used} icon={Route} />
                <StatCard label="Est. Duration" value={`${plan.estimated_duration_minutes} min`} icon={Truck} />
                <StatCard label="Capacity Used" value={`${plan.vehicle_capacity_utilisation_percent}%`} icon={Truck} />
                <StatCard label="Est. Emissions" value={`${plan.estimated_transport_emissions_kg_co2e} kg`} subtext="Illustrative CO₂e" icon={Route} accent="amber" />
              </div>
            )}

            <div className="h-96 overflow-hidden rounded-2xl border border-emerald-900/15 bg-white shadow-card">
              <MapContainer center={[depotLat, depotLng]} zoom={12} style={{ height: '100%', width: '100%' }}>
                <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {plan && plan.polyline_coordinates.length > 1 && (
                  <Polyline positions={plan.polyline_coordinates} pathOptions={{ color: '#166534', weight: 4 }} />
                )}
                {plan?.assigned_stops.map((s) => (
                  <Marker key={s.listing_id} position={[s.latitude, s.longitude]} icon={numberedIcon(s.stop_order)}>
                    <Popup>
                      <div className="text-xs">
                        <strong>Stop #{s.stop_order}: {s.title}</strong>
                        <p>Est. arrival: +{s.arrival_minute_offset} min</p>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

