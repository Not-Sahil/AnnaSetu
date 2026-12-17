import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CalendarHeart, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loadMockV2State, saveMockV2State } from '@/services/data/mockV2Store';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

export function DonorEventRescuePage() {
  const { user } = useAuth();
  const [events, setEvents] = useState(loadMockV2State().eventPlans);
  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [location, setLocation] = useState('Mumbai');
  const [attendance, setAttendance] = useState(500);
  const [estSurplus, setEstSurplus] = useState(150);

  useEffect(() => {
    const sync = () => setEvents(loadMockV2State().eventPlans);
    window.addEventListener('annasetu:v2-change', sync);
    return () => window.removeEventListener('annasetu:v2-change', sync);
  }, []);

  const handleRegisterEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !eventName.trim()) return;
    const v2 = loadMockV2State();
    v2.eventPlans.unshift({
      id: `evt-${Date.now()}`,
      donor_id: user.id,
      event_name: eventName,
      event_date: eventDate,
      location,
      expected_attendance: attendance,
      food_category: 'cooked_meals',
      estimated_surplus_meals: estSurplus,
      status: 'planned',
      standby_ngos: 2,
      created_at: new Date().toISOString(),
    });
    saveMockV2State(v2);
    setEventName('');
    toast.success('Event rescue plan registered (estimated surplus is not published until confirmed).');
  };

  return (
    <DashboardLayout
      title="Event Food Rescue Planning"
      subtitle="Pre-coordinate standby NGO capacity for weddings, conferences, and campus festivals."
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleRegisterEvent} className="lg:col-span-5 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
            <CalendarHeart className="h-4 w-4 text-[#166534]" /> Register Upcoming Event
          </h2>
          <input required value={eventName} onChange={(e) => setEventName(e.target.value)} placeholder="Event name (e.g. Annual Tech Conference)" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Venue / Area" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold">Expected Attendance</label>
              <input type="number" value={attendance} onChange={(e) => setAttendance(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold">Est. Surplus (meals)</label>
              <input type="number" value={estSurplus} onChange={(e) => setEstSurplus(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
          </div>
          <button type="submit" className="w-full rounded-xl bg-[#166534] py-2.5 text-xs font-bold text-white">
            Register Event Plan
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {events.map((ev) => (
            <div key={ev.id} className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card text-xs space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1F2937]">{ev.event_name}</h3>
                <span className="rounded-full bg-[#DCFCE7] px-3 py-1 font-bold uppercase text-[#14532D]">{ev.status}</span>
              </div>
              <p className="text-[#64748B]">
                Date: {ev.event_date} • Venue: {ev.location} • Attendance: {ev.expected_attendance}
              </p>
              <p className="flex items-center gap-1.5 font-semibold text-[#166534]">
                <Users className="h-3.5 w-3.5" /> {ev.standby_ngos} standby NGOs matched • Tentative estimate: ~{ev.estimated_surplus_meals} meals (unconfirmed)
              </p>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}

