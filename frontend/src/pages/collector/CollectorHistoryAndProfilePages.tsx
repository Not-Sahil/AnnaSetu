import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { CollectionRecord, DietaryType, FoodCategory } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { VerificationBadge } from '@/components/common/StatusBadge';
import { CATEGORY_LABELS, DIETARY_LABELS, formatLocalDateTime } from '@/utils/urgency';

export function CollectorHistoryPage() {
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
      title="Collection History"
      subtitle="Verified archive of completed community food rescues."
    >
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : collections.length === 0 ? (
        <EmptyState
          title="No collection history yet"
          description="Completed rescues and verified meal counts will appear here."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#DFE5DE] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DFE5DE] bg-[#F7F7F2] text-[11px] font-medium uppercase tracking-wider text-[#647067]">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Food Item</th>
                <th className="px-4 py-3">Donor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Weight (kg)</th>
                <th className="px-4 py-3 text-right">Meals Served</th>
                <th className="px-4 py-3">Timestamp</th>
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
                    {c.donor_profile?.organisation_name || 'Donor'}
                  </td>
                  <td className="px-4 py-3 capitalize font-medium text-[#202822]">
                    {c.status.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 text-right text-[#202822]">
                    {c.actual_redistributed_weight_kg ?? c.actual_collected_weight_kg ?? '—'}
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

export function CollectorProfilePage() {
  const { user, profile, collectorPrefs, refreshProfile } = useAuth();
  const [orgName, setOrgName] = useState(profile?.organisation_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [dailyNeed, setDailyNeed] = useState(collectorPrefs?.daily_food_requirement ?? 50);
  const [maxCap, setMaxCap] = useState(collectorPrefs?.maximum_collection_capacity ?? 100);
  const [refrigeration, setRefrigeration] = useState(collectorPrefs?.refrigeration_available ?? false);
  const [storage, setStorage] = useState(collectorPrefs?.storage_capabilities || '');
  const [hours, setHours] = useState(collectorPrefs?.operating_hours || '08:00 - 21:00');
  const [cats, setCats] = useState<FoodCategory[]>(
    collectorPrefs?.accepted_food_categories || ['cooked_meals', 'bakery']
  );
  const [diets, setDiets] = useState<DietaryType[]>(
    collectorPrefs?.accepted_dietary_types || ['vegetarian', 'vegan']
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setOrgName(profile.organisation_name);
      setPhone(profile.phone);
      setAddress(profile.address);
    }
    if (collectorPrefs) {
      setDailyNeed(collectorPrefs.daily_food_requirement);
      setMaxCap(collectorPrefs.maximum_collection_capacity);
      setRefrigeration(collectorPrefs.refrigeration_available);
      setStorage(collectorPrefs.storage_capabilities);
      setHours(collectorPrefs.operating_hours);
      setCats(collectorPrefs.accepted_food_categories);
      setDiets(collectorPrefs.accepted_dietary_types);
    }
  }, [profile, collectorPrefs]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await dataService.updateProfile(user.id, {
        organisation_name: orgName,
        phone,
        address,
      });
      await dataService.upsertCollectorPreferences(user.id, {
        daily_food_requirement: dailyNeed,
        maximum_collection_capacity: maxCap,
        refrigeration_available: refrigeration,
        storage_capabilities: storage,
        operating_hours: hours,
        accepted_food_categories: cats,
        accepted_dietary_types: diets,
      });
      await refreshProfile();
      toast.success('Collector profile and capacity preferences saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Collector Organisation & Capacity Profile"
      subtitle="Configure accepted food categories, dietary scope, and cold-chain readiness."
    >
      <div className="mx-auto max-w-3xl rounded-lg border border-[#DFE5DE] bg-white p-6">
        <div className="mb-5 flex items-center justify-between border-b border-[#DFE5DE] pb-4">
          <div>
            <p className="text-sm font-semibold text-[#202822]">{profile?.organisation_name}</p>
            <p className="text-xs text-[#647067] tabular-nums">
              {profile?.organisation_type} · Reg: {profile?.registration_details || 'Not provided'}
            </p>
          </div>
          {profile && <VerificationBadge status={profile.verification_status} />}
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202822]">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="input-field mt-1.5"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Daily Requirement (kg)</label>
              <input
                type="number"
                value={dailyNeed}
                onChange={(e) => setDailyNeed(Number(e.target.value))}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Max Capacity (kg)</label>
              <input
                type="number"
                value={maxCap}
                onChange={(e) => setMaxCap(Number(e.target.value))}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Operating Hours</label>
              <input
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202822]">Storage Capabilities</label>
            <input
              value={storage}
              onChange={(e) => setStorage(e.target.value)}
              className="input-field mt-1.5"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#202822]">
            <input
              type="checkbox"
              checked={refrigeration}
              onChange={(e) => setRefrigeration(e.target.checked)}
              className="h-4 w-4 rounded border-[#DFE5DE] accent-[#214E36]"
            />
            Refrigeration / Cold-chain storage available
          </label>

          <div>
            <p className="text-xs font-medium text-[#202822]">Accepted Categories</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setCats((prev) =>
                      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
                    )
                  }
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    cats.includes(cat)
                      ? 'border-[#214E36] bg-[#214E36] text-white'
                      : 'border-[#DFE5DE] bg-white text-[#647067] hover:bg-[#F7F7F2]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#202822]">Accepted Dietary Types</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(DIETARY_LABELS) as DietaryType[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    setDiets((prev) =>
                      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
                    )
                  }
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    diets.includes(d)
                      ? 'border-[#214E36] bg-[#214E36] text-white'
                      : 'border-[#DFE5DE] bg-white text-[#647067] hover:bg-[#F7F7F2]'
                  }`}
                >
                  {DIETARY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
