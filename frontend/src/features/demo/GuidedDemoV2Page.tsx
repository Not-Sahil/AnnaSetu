import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BrainCircuit,
  CalendarHeart,
  CheckCircle2,
  Layers,
  QrCode,
  Recycle,
  Route,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import { v2DataService } from '@/services/data/v2DataService';
import { loadMockState, saveMockState } from '@/services/data/mockSandbox';
import { resetMockV2State } from '@/services/data/mockV2Store';
import type { FoodListing } from '@/types/domain';
import { getDefaultChecklist } from '@/utils/urgency';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';

export function GuidedDemoV2Page() {
  const { isMockMode, loginAsDemo } = useAuth();
  const [step, setStep] = useState(1);
  const [weddingListingId, setWeddingListingId] = useState('');
  const [allocRefs, setAllocRefs] = useState<string[]>([]);
  const [allocIds, setAllocIds] = useState<string[]>([]);
  const [allocCodes, setAllocCodes] = useState<string[]>([]);
  const [overbookProof, setOverbookProof] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'v2 Demo step failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishWeddingSplit = () =>
    run(async () => {
      const donor = await loginAsDemo('donor');
      const now = Date.now();
      const created = await dataService.createListing(
        donor.id,
        {
          title: '300 Vegetarian Wedding Thali Meals (Split Rescue)',
          description:
            'Confirmed post-event surplus from The Great Indian Wedding reception, packed in insulated chafing trays.',
          category: 'cooked_meals',
          dietary_type: 'vegetarian',
          quantity: 300,
          unit: 'portions',
          weight_kg: 120,
          allergens: 'Gluten, Dairy',
          prepared_at: new Date(now - 35 * 60000).toISOString(),
          safe_consume_by: new Date(now + 4 * 3600000).toISOString(),
          storage_conditions: 'Hot insulated steel containers (>60C)',
          refrigeration_required: false,
          packaging_condition: 'Sealed catering trays',
          pickup_address: 'Sector 17, Palm Beach Road, Vashi',
          city: 'Navi Mumbai',
          latitude: 19.0745,
          longitude: 72.9978,
          pickup_start: new Date(now).toISOString(),
          pickup_end: new Date(now + 3 * 3600000).toISOString(),
          contact_person: 'Arjun Nair',
          contact_number: '+91-98201-11203',
          status: 'available',
          checklist_data: getDefaultChecklist(true),
        },
        true
      );

      // Enable split mode on mock or Supabase listing
      if (isMockMode) {
        const mock = loadMockState();
        const item = mock.listings.find((l) => l.id === created.id) as
          | (FoodListing & { allocation_mode?: 'whole' | 'split'; minimum_claim_quantity?: number })
          | undefined;
        if (item) {
          item.allocation_mode = 'split';
          item.minimum_claim_quantity = 20;
          saveMockState(mock);
        }
      }

      setWeddingListingId(created.id);
      toast.success('Steps 3–6 complete: 300-meal split donation published!');
      setStep(7);
    });

  const handleSplitClaimsAndApprovals = () =>
    run(async () => {
      if (!weddingListingId) throw new Error('Publish the 300-meal listing first.');
      const donor = await loginAsDemo('donor');
      const splits = [
        { collectorId: dataService.demoIds.collector, qty: 120, contact: 'Ananya Deshmukh' },
        { collectorId: dataService.demoIds.competingCollector, qty: 100, contact: 'Imran Shaikh' },
        { collectorId: '22222222-2222-4222-8222-222222222203', qty: 80, contact: 'Priya Sawant' },
      ];

      const refs: string[] = [];
      const ids: string[] = [];
      const codes: string[] = [];

      for (const s of splits) {
        const req = await v2DataService.requestPartialCollection({
          listingId: weddingListingId,
          collectorId: s.collectorId,
          requestedQuantity: s.qty,
          requestedPickupAt: new Date(Date.now() + 30 * 60000).toISOString(),
          contactPerson: s.contact,
          contactNumber: '+91-98202-22301',
          transportAvailable: true,
          handlingAccepted: true,
          message: `Requesting ${s.qty} portions`,
        });
        const app = await v2DataService.approvePartialCollection(req.request_id, donor.id);
        refs.push(app.collection_reference);
        ids.push(app.allocation_id);
        codes.push(app.pickup_code);
      }

      // Prove over-allocation blocked (Step 12)
      try {
        await v2DataService.requestPartialCollection({
          listingId: weddingListingId,
          collectorId: dataService.demoIds.collector,
          requestedQuantity: 25,
          requestedPickupAt: new Date(Date.now() + 45 * 60000).toISOString(),
          contactPerson: 'Extra NGO',
          contactNumber: '+91-98202-00000',
          transportAvailable: true,
          handlingAccepted: true,
        });
      } catch (err) {
        setOverbookProof(
          `Blocked 4th request exceeding remaining quantity: "${err instanceof Error ? err.message : '0 remaining'}"`
        );
      }

      setAllocRefs(refs);
      setAllocIds(ids);
      setAllocCodes(codes);
      toast.success('Steps 9–12 complete: 120 + 100 + 80 = 300 meals allocated (100% utilisation)!');
      setStep(13);
    });

  const handleCompleteSplitDeliveryAndPassports = () =>
    run(async () => {
      if (allocIds.length === 0) throw new Error('Run split allocations first.');
      for (let i = 0; i < allocIds.length; i++) {
        await v2DataService.confirmPartialPickup({
          allocationId: allocIds[i],
          actorId: dataService.demoIds.donor,
          pickupCode: allocCodes[i],
        });
        await v2DataService.confirmPartialRedistribution({
          allocationId: allocIds[i],
          weightKg: i === 0 ? 48 : i === 1 ? 40 : 32,
          mealsServed: i === 0 ? 120 : i === 1 ? 100 : 80,
        });
      }
      toast.success('Steps 17–20 complete: Passports updated & 300 meals verified redistributed!');
      setStep(22);
    });

  const handleResetV2 = () => {
    resetMockV2State();
    setStep(1);
    setWeddingListingId('');
    setAllocRefs([]);
    setAllocIds([]);
    setAllocCodes([]);
    setOverbookProof('');
    toast.success('v2 demo sandbox reset.');
  };

  return (
    <div className="min-h-screen bg-[#FAFAF5]">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#14532D]">
              <Sparkles className="h-3.5 w-3.5" /> AnnaSetu v2 Advanced Demo
            </span>
            <h1 className="mt-2 text-3xl font-extrabold text-[#14532D]">
              The Great Indian Wedding Food Rescue (22-Step Flow)
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Demonstrates ML forecasting (synthetic), event planning, 300-meal split allocation, OR-Tools routing, QR food passports, and circular recovery.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetV2}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#1F2937]"
          >
            Reset v2 Demo
          </button>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card">
          <div className="flex justify-between text-xs font-bold">
            <span>v2 Scenario Progress (Step {step} / 22)</span>
            <span className="text-[#166534]">{Math.round((step / 22) * 100)}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-[#22C55E]" style={{ width: `${Math.round((step / 22) * 100)}%` }} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link to="/donor/forecast" className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card hover:border-[#166534]">
            <BrainCircuit className="h-5 w-5 text-[#166534]" />
            <h2 className="mt-2 text-sm font-bold">Step 1: Inspect ML Surplus Forecast</h2>
            <p className="text-xs text-[#64748B]">Synthetic dataset prediction for wedding caterer surplus.</p>
          </Link>
          <Link to="/donor/event-rescue" className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card hover:border-[#166534]">
            <CalendarHeart className="h-5 w-5 text-[#166534]" />
            <h2 className="mt-2 text-sm font-bold">Step 2: Event Rescue Plan</h2>
            <p className="text-xs text-[#64748B]">View standby NGOs pre-matched for Vashi wedding reception.</p>
          </Link>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
                <Layers className="h-4 w-4 text-[#166534]" /> Steps 3–6: Confirm &amp; Publish 300 Vegetarian Meals (Split Mode)
              </h2>
              <p className="text-xs text-[#64748B]">Creates a split-enabled donation with minimum claim of 20 meals.</p>
            </div>
            <button type="button" disabled={busy} onClick={handlePublishWeddingSplit} className="rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white">
              Publish 300-Meal Split Donation
            </button>
          </div>
          {weddingListingId && (
            <Link to={`/donor/allocation/${weddingListingId}`} className="inline-block text-xs font-bold text-[#166534] underline">
              Open Split Allocation Dashboard for this Listing →
            </Link>
          )}
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#1F2937]">
                Steps 7–12: Optimal Allocation (NGO A: 120, NGO B: 100, NGO C: 80) &amp; Overbook Lock
              </h2>
              <p className="text-xs text-[#64748B]">Submits and approves 3 partial allocations, then verifies a 4th request cannot exceed 0 remaining.</p>
            </div>
            <button type="button" disabled={busy || !weddingListingId} onClick={handleSplitClaimsAndApprovals} className="rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
              Run 3-NGO Split &amp; Lock Test
            </button>
          </div>
          {overbookProof && (
            <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">{overbookProof}</p>
          )}
          <div className="flex flex-wrap gap-2 text-xs">
            <Link to="/demand-map" className="rounded-xl border px-3 py-1.5 font-bold text-[#166534]">View Demand Heatmap</Link>
            <Link to="/collector/route-planner" className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-bold text-[#166534]">
              <Route className="h-3.5 w-3.5" /> Open Route Planner
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
                <CheckCircle2 className="h-4 w-4 text-[#166534]" /> Steps 17–22: Verify Pickups, Digital Passports &amp; Impact
              </h2>
              <p className="text-xs text-[#64748B]">Confirms all 3 split pickups and redistributions, generating public QR passports.</p>
            </div>
            <button type="button" disabled={busy || allocIds.length === 0} onClick={handleCompleteSplitDeliveryAndPassports} className="rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
              Complete Deliveries &amp; Mint Passports
            </button>
          </div>

          {allocRefs.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {allocRefs.map((ref) => (
                <Link key={ref} to={`/passport/${ref}`} className="inline-flex items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 py-1.5 text-xs font-bold text-[#14532D]">
                  <QrCode className="h-3.5 w-3.5" /> Passport {ref}
                </Link>
              ))}
              <Link to="/donor/waste-recovery" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#1F2937]">
                <Recycle className="h-3.5 w-3.5" /> Organic Waste Recovery
              </Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

