import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { CollectionRecord } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { VerificationBadge } from '@/components/common/StatusBadge';
import { formatLocalDateTime } from '@/utils/urgency';

export function DonorHistoryPage() {
  const { user } = useAuth();
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    dataService
      .getCollectionsForUser(user.id)
      .then(setCollections)
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <DashboardLayout
      title="Donation History"
      subtitle="Immutable audit trail of completed, collected, and cancelled donations."
    >
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : collections.length === 0 ? (
        <EmptyState
          title="No collection records yet"
          description="Approved and completed donations will be permanently recorded here."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-emerald-900/10 bg-white shadow-card">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#FAFAF5] text-[#64748B]">
              <tr>
                <th className="px-4 py-3 font-bold">Reference</th>
                <th className="px-4 py-3 font-bold">Listing</th>
                <th className="px-4 py-3 font-bold">Collector</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Verified Weight</th>
                <th className="px-4 py-3 font-bold">Meals Served</th>
                <th className="px-4 py-3 font-bold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {collections.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-[#14532D]">{c.collection_reference}</td>
                  <td className="px-4 py-3 font-medium">{c.listing?.title || 'Surplus Donation'}</td>
                  <td className="px-4 py-3">{c.collector_profile?.organisation_name || 'Collector'}</td>
                  <td className="px-4 py-3 capitalize font-semibold">{c.status.replace('_', ' ')}</td>
                  <td className="px-4 py-3">
                    {c.actual_redistributed_weight_kg ?? c.actual_collected_weight_kg ?? '—'} kg
                  </td>
                  <td className="px-4 py-3">{c.actual_meals_served ?? '—'}</td>
                  <td className="px-4 py-3 text-[#64748B]">{formatLocalDateTime(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}

export function DonorProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [orgName, setOrgName] = useState(profile?.organisation_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [city, setCity] = useState(profile?.city || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setOrgName(profile.organisation_name);
      setPhone(profile.phone);
      setAddress(profile.address);
      setCity(profile.city);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await dataService.updateProfile(user.id, {
        full_name: fullName,
        organisation_name: orgName,
        phone,
        address,
        city,
      });
      await refreshProfile();
      toast.success('Donor profile updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Donor Organisation Profile"
      subtitle="Manage your business contact and default pickup location."
    >
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="text-sm font-bold text-[#1F2937]">{profile?.organisation_name}</p>
            <p className="text-xs text-[#64748B]">{profile?.organisation_type}</p>
          </div>
          {profile && <VerificationBadge status={profile.verification_status} />}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold">Contact Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Organisation Name</label>
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#166534] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

