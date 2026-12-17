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
      subtitle="Audit trail of completed, collected, and cancelled donations."
    >
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : collections.length === 0 ? (
        <EmptyState
          title="No collection records yet"
          description="Approved and completed donations will be permanently recorded here."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#DFE5DE] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DFE5DE] bg-[#F7F7F2] text-[11px] font-medium uppercase tracking-wider text-[#647067]">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Listing</th>
                <th className="px-4 py-3">Collector</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Verified Weight</th>
                <th className="px-4 py-3 text-right">Meals Served</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE5DE] tabular-nums">
              {collections.map((c) => (
                <tr key={c.id} className="hover:bg-[#F7F7F2]/60">
                  <td className="px-4 py-3 font-mono font-medium text-[#214E36]">
                    {c.collection_reference}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#202822]">
                    {c.listing?.title || 'Surplus Donation'}
                  </td>
                  <td className="px-4 py-3 text-[#647067]">
                    {c.collector_profile?.organisation_name || 'Collector'}
                  </td>
                  <td className="px-4 py-3 capitalize font-medium text-[#202822]">
                    {c.status.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 text-right text-[#202822]">
                    {c.actual_redistributed_weight_kg ?? c.actual_collected_weight_kg ?? '—'} kg
                  </td>
                  <td className="px-4 py-3 text-right text-[#202822]">
                    {c.actual_meals_served ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-[#647067]">{formatLocalDateTime(c.created_at)}</td>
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
      subtitle="Manage your business contact details and default pickup location."
    >
      <div className="mx-auto max-w-2xl rounded-lg border border-[#DFE5DE] bg-white p-6">
        <div className="mb-5 flex items-center justify-between border-b border-[#DFE5DE] pb-4">
          <div>
            <p className="text-sm font-semibold text-[#202822]">{profile?.organisation_name}</p>
            <p className="text-xs text-[#647067]">{profile?.organisation_type}</p>
          </div>
          {profile && <VerificationBadge status={profile.verification_status} />}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Contact Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-field mt-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Organisation Name</label>
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="input-field mt-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-field mt-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="input-field mt-1.5"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202822]">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="input-field mt-1.5"
            />
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
