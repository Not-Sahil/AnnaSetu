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
        <div className="overflow-x-auto rounded-2xl border border-emerald-900/10 bg-white shadow-card">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#FAFAF5] text-[#64748B]">
              <tr>
                <th className="px-4 py-3 font-bold">Reference</th>
                <th className="px-4 py-3 font-bold">Food Item</th>
                <th className="px-4 py-3 font-bold">Donor</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Weight (kg)</th>
                <th className="px-4 py-3 font-bold">Meals Served</th>
                <th className="px-4 py-3 font-bold">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {collections.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-bold text-[#14532D]">{c.collection_reference}</td>
                  <td className="px-4 py-3">{c.listing?.title || 'Surplus Donation'}</td>
                  <td className="px-4 py-3">{c.donor_profile?.organisation_name || 'Donor'}</td>
                  <td className="px-4 py-3 capitalize font-semibold">{c.status.replace('_', ' ')}</td>
                  <td className="px-4 py-3">
                    {c.actual_redistributed_weight_kg ?? c.actual_collected_weight_kg ?? '—'}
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
      <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="text-sm font-bold text-[#1F2937]">{profile?.organisation_name}</p>
            <p className="text-xs text-[#64748B]">
              {profile?.organisation_type} • Reg: {profile?.registration_details || 'Not provided'}
            </p>
          </div>
          {profile && <VerificationBadge status={profile.verification_status} />}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>

          <div>
            <label className="block text-xs font-bold">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold">Daily Requirement (kg)</label>
              <input
                type="number"
                value={dailyNeed}
                onChange={(e) => setDailyNeed(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Max Capacity (kg)</label>
              <input
                type="number"
                value={maxCap}
                onChange={(e) => setMaxCap(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Operating Hours</label>
              <input
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold">Storage Capabilities</label>
            <input
              value={storage}
              onChange={(e) => setStorage(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#1F2937]">
            <input
              type="checkbox"
              checked={refrigeration}
              onChange={(e) => setRefrigeration(e.target.checked)}
              className="h-4 w-4 accent-[#166534]"
            />
            Refrigeration / Cold-chain storage available
          </label>

          <div>
            <p className="text-xs font-bold">Accepted Categories</p>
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
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    cats.includes(cat)
                      ? 'border-[#166534] bg-[#166534] text-white'
                      : 'border-slate-200 text-[#64748B]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold">Accepted Dietary Types</p>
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
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    diets.includes(d)
                      ? 'border-[#166534] bg-[#166534] text-white'
                      : 'border-slate-200 text-[#64748B]'
                  }`}
                >
                  {DIETARY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#166534] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

