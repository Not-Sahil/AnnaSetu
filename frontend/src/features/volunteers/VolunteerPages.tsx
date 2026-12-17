import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, MapPin, Truck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loadMockV2State, saveMockV2State } from '@/services/data/mockV2Store';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/common/StatCard';

export function VolunteerPortalPage({ section = 'dashboard' }: { section?: string }) {
  const { user, profile } = useAuth();
  const [tasks, setTasks] = useState(loadMockV2State().volunteerTasks);

  useEffect(() => {
    const sync = () => setTasks(loadMockV2State().volunteerTasks);
    window.addEventListener('annasetu:v2-change', sync);
    return () => window.removeEventListener('annasetu:v2-change', sync);
  }, []);

  const handleClaim = (taskId: string) => {
    if (!user) return;
    const v2 = loadMockV2State();
    const task = v2.volunteerTasks.find((t) => t.id === taskId);
    if (!task || task.status !== 'open') {
      toast.error('This transport task has already been claimed.');
      return;
    }
    task.status = 'assigned';
    task.volunteer_id = user.id;
    task.volunteer_name = profile?.full_name || 'Volunteer';
    saveMockV2State(v2);
    toast.success(`Transport task ${task.collection_reference} claimed!`);
  };

  const handleProgress = (taskId: string, nextStatus: 'picked_up' | 'delivered') => {
    const v2 = loadMockV2State();
    const task = v2.volunteerTasks.find((t) => t.id === taskId);
    if (!task) return;
    task.status = nextStatus;
    saveMockV2State(v2);
    toast.success(
      nextStatus === 'picked_up'
        ? 'Pickup recorded. Proceed to receiving NGO.'
        : 'Delivery handover logged. Receiving NGO will confirm final redistribution.'
    );
  };

  const openTasks = tasks.filter((t) => t.status === 'open');
  const myTasks = tasks.filter((t) => !user || t.volunteer_id === user.id || t.status !== 'open');

  return (
    <DashboardLayout
      title={`Volunteer Rescue Network (${section})`}
      subtitle="Last-mile food rescue transport tasks. Volunteers coordinate transit only — NGOs confirm redistribution."
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Open Transport Tasks" value={openTasks.length} icon={Truck} accent="amber" />
          <StatCard label="Assigned / Active" value={tasks.filter((t) => t.status === 'assigned' || t.status === 'picked_up').length} icon={MapPin} />
          <StatCard label="Completed Deliveries" value={tasks.filter((t) => t.status === 'delivered').length} icon={CheckCircle2} />
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-3">
          <h2 className="text-base font-bold text-[#1F2937]">Available &amp; Active Transport Tasks</h2>
          {myTasks.length === 0 && openTasks.length === 0 ? (
            <p className="text-xs text-[#64748B]">No volunteer transport tasks available right now.</p>
          ) : (
            tasks.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                <div>
                  <p className="text-sm font-bold text-[#1F2937]">
                    {t.food_title} ({t.collection_reference})
                  </p>
                  <p className="mt-0.5 text-[#64748B]">
                    Pickup: {t.pickup_area} → Drop: {t.drop_area} • Vehicle: {t.vehicle_type}
                  </p>
                  <p className="mt-0.5 font-semibold text-[#166534] uppercase">Status: {t.status.replace('_', ' ')}</p>
                </div>
                <div className="flex gap-2">
                  {t.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => handleClaim(t.id)}
                      className="rounded-xl bg-[#166534] px-4 py-2 font-bold text-white"
                    >
                      Claim Task
                    </button>
                  )}
                  {t.status === 'assigned' && (
                    <button
                      type="button"
                      onClick={() => handleProgress(t.id, 'picked_up')}
                      className="rounded-xl bg-[#F59E0B] px-4 py-2 font-bold text-white"
                    >
                      Mark Picked Up
                    </button>
                  )}
                  {t.status === 'picked_up' && (
                    <button
                      type="button"
                      onClick={() => handleProgress(t.id, 'delivered')}
                      className="rounded-xl bg-[#166534] px-4 py-2 font-bold text-white"
                    >
                      Confirm Drop-off
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

