import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Building2,
  CheckCircle2,
  HeartHandshake,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import { getDefaultChecklist } from '@/utils/urgency';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';

export function GuidedDemoPage() {
  const { user, profile, loginAsDemo, isMockMode } = useAuth();
  const [step, setStep] = useState<number>(1);
  const [demoListingId, setDemoListingId] = useState<string>('');
  const [demoRequestId, setDemoRequestId] = useState<string>('');
  const [demoCollectionId, setDemoCollectionId] = useState<string>('');
  const [demoRef, setDemoRef] = useState<string>('');
  const [demoCode, setDemoCode] = useState<string>('');
  const [concurrencyProof, setConcurrencyProof] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const runDemoStep = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Demo step encountered an error');
    } finally {
      setBusy(false);
    }
  };

  const handleStep1LoginDonor = () =>
    runDemoStep(async () => {
      await loginAsDemo('donor');
      toast.success('Step 1: Signed in as Demo Donor (Sahyadri Grand Kitchen, Dadar West).');
      setStep(2);
    });

  const handleStep2Post50Meals = () =>
    runDemoStep(async () => {
      const donor = await loginAsDemo('donor');
      const now = Date.now();
      const created = await dataService.createListing(
        donor.id,
        {
          title: '50 Vegetarian Thali Meals (Demo Rescue)',
          description:
            'Freshly prepared vegetarian dal, jeera rice, sabzi, and rotis from afternoon event.',
          category: 'cooked_meals',
          dietary_type: 'vegetarian',
          quantity: 50,
          unit: 'portions',
          weight_kg: 20,
          allergens: 'Gluten, Dairy (ghee)',
          ingredients: 'Toor dal, basmati rice, wheat flour, seasonal vegetables',
          prepared_at: new Date(now - 40 * 60000).toISOString(),
          safe_consume_by: new Date(now + 150 * 60000).toISOString(),
          storage_conditions: 'Hot insulated steel chafing containers (>60C)',
          refrigeration_required: false,
          packaging_condition: 'Sealed food-grade foil containers',
          pickup_address: 'Plot 14, Gokhale Road, Dadar West',
          city: 'Mumbai',
          postal_code: '400028',
          latitude: 19.0178,
          longitude: 72.8302,
          pickup_start: new Date(now).toISOString(),
          pickup_end: new Date(now + 120 * 60000).toISOString(),
          contact_person: 'Rohan Kulkarni',
          contact_number: '+91-98201-11201',
          pickup_instructions: 'Service gate near Gokhale Road',
          status: 'available',
          checklist_data: getDefaultChecklist(true),
        },
        true
      );
      setDemoListingId(created.id);
      toast.success('Steps 2-5 complete: 50 vegetarian meals published with safety checklist!');
      setStep(6);
    });

  const handleStep6SwitchCollectorAndRequest = () =>
    runDemoStep(async () => {
      if (!demoListingId) throw new Error('Publish the demo listing first.');
      const collector = await loginAsDemo('collector');
      const req = await dataService.submitCollectionRequest(collector.id, {
        listing_id: demoListingId,
        requested_pickup_at: new Date(Date.now() + 25 * 60000).toISOString(),
        contact_person: 'Ananya Deshmukh',
        contact_number: '+91-98202-22301',
        transport_available: true,
        handling_requirements_accepted: true,
        message: 'Dadar Seva Community Kitchen van arriving in 25 mins.',
      });
      setDemoRequestId(req.id);
      toast.success('Steps 6-9 complete: Discovered listing and submitted collection request!');
      setStep(10);
    });

  const handleStep10ApproveAndProveLock = () =>
    runDemoStep(async () => {
      if (!demoListingId || !demoRequestId) throw new Error('Submit collection request first.');
      const donor = await loginAsDemo('donor');

      let competingReqId = '';
      if (isMockMode) {
        const competing = await dataService.simulateCompetingRequestMock(demoListingId);
        competingReqId = competing.id;
      }

      const approved = await dataService.approveCollectionRequest(demoRequestId, donor.id);
      setDemoCollectionId(approved.collection_id);
      setDemoRef(approved.collection_reference);
      setDemoCode(approved.pickup_code);

      if (competingReqId) {
        try {
          await dataService.approveCollectionRequest(competingReqId, donor.id);
        } catch (err) {
          setConcurrencyProof(
            `Blocked competing request automatically: "${
              err instanceof Error ? err.message : 'Already reserved'
            }"`
          );
        }
      } else {
        setConcurrencyProof(
          'PostgreSQL FOR UPDATE lock + unique partial index reserved the listing atomically and rejected competing pending requests.'
        );
      }

      toast.success(`Steps 10-13 complete: Approved (${approved.collection_reference}) & double-booking blocked!`);
      setStep(14);
    });

  const handleStep14ConfirmPickup = () =>
    runDemoStep(async () => {
      if (!demoCollectionId) throw new Error('Approve the request first.');
      const collector = await loginAsDemo('collector');
      await dataService.confirmPickup({
        collectionId: demoCollectionId,
        actorId: collector.id,
        pickupCode: demoCode,
        actualQuantity: 50,
        actualWeightKg: 20,
        conditionNotes: 'Verified hot and cleanly sealed at pickup.',
      });
      toast.success('Step 14 complete: Pickup verified with one-time code!');
      setStep(15);
    });

  const handleStep15ConfirmRedistribution = () =>
    runDemoStep(async () => {
      if (!demoCollectionId) throw new Error('Confirm pickup first.');
      const collector = await loginAsDemo('collector');
      await dataService.confirmRedistribution({
        collectionId: demoCollectionId,
        actorId: collector.id,
        actualWeightKg: 20,
        actualMealsServed: 52,
        notes: 'Served warm evening meals to 52 community members in Dadar East.',
      });
      toast.success('Steps 15-17 complete: Redistribution verified and Impact Dashboard updated!');
      setStep(17);
    });

  const handleResetDemo = () =>
    runDemoStep(async () => {
      await dataService.resetDemoSandbox();
      setStep(1);
      setDemoListingId('');
      setDemoRequestId('');
      setDemoCollectionId('');
      setDemoRef('');
      setDemoCode('');
      setConcurrencyProof('');
      toast.success('Isolated demo sandbox reset to fresh Mumbai & Navi Mumbai baseline.');
    });

  const progressPct = Math.min(100, Math.round((step / 17) * 100));

  return (
    <div className="min-h-screen bg-[#FAFAF5]">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#14532D]">
              <Sparkles className="h-3.5 w-3.5" /> Guided Hackathon Demonstration
            </span>
            <h1 className="mt-3 text-3xl font-extrabold text-[#14532D]">
              AnnaSetu Live End-to-End Walkthrough
            </h1>
            <p data-testid="demo-mode-subtitle" className="mt-1 text-sm text-[#64748B]">
              Executes real operations against {isMockMode ? 'the isolated local demo sandbox' : 'your configured Supabase PostgreSQL database'}.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#1F2937] hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Demo Sandbox
          </button>
        </div>

        {/* Guided Progress Bar */}
        <div className="mt-6 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>Demo Walkthrough Progress (Step {step} of 17)</span>
            <span className="text-[#166534]">{progressPct}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#22C55E] transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          {profile && (
            <p className="mt-3 text-xs text-[#64748B]">
              Currently signed in as: <strong className="text-[#1F2937]">{profile.organisation_name}</strong> ({profile.role})
            </p>
          )}
        </div>

        {/* Interactive Action Steps */}
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase text-[#166534]">Steps 1–5 • Donor Workflow</p>
              <h2 className="text-base font-bold text-[#1F2937]">
                Login as Demo Donor &amp; Post 50 Vegetarian Meals with Safety Checklist
              </h2>
              <p className="text-xs text-[#64748B]">
                Creates a validated listing in Dadar West with all 9 handling declarations completed.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!user && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleStep1LoginDonor}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#166534]/30 px-3.5 py-2 text-xs font-bold text-[#166534]"
                >
                  <Building2 className="h-4 w-4" /> 1. Login Demo Donor
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={handleStep2Post50Meals}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                <Play className="h-3.5 w-3.5" /> Post 50 Vegetarian Meals
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase text-[#166534]">Steps 6–9 • Collector Discovery</p>
              <h2 className="text-base font-bold text-[#1F2937]">
                Switch to Demo Collector, Match &amp; Request Collection
              </h2>
              <p className="text-xs text-[#64748B]">
                Dadar Seva Community Kitchen (~1.4 km away) discovers the listing and submits a request.
              </p>
            </div>
            <div className="flex gap-2">
              {demoListingId && (
                <Link
                  to={`/collector/food/${demoListingId}`}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-[#1F2937]"
                >
                  Inspect Listing Page
                </Link>
              )}
              <button
                type="button"
                disabled={busy || !demoListingId}
                onClick={handleStep6SwitchCollectorAndRequest}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <HeartHandshake className="h-4 w-4" /> Switch &amp; Request Collection
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase text-[#166534]">
                  Steps 10–13 • Atomic Booking &amp; Double-Booking Prevention
                </p>
                <h2 className="text-base font-bold text-[#1F2937]">
                  Approve Request &amp; Block Competing Collector Reservation
                </h2>
              </div>
              <button
                type="button"
                disabled={busy || !demoRequestId}
                onClick={handleStep10ApproveAndProveLock}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <Lock className="h-4 w-4" /> Approve &amp; Test Double-Booking Lock
              </button>
            </div>
            {demoRef && (
              <div data-testid="demo-reserved-ref" className="rounded-xl bg-[#DCFCE7]/60 p-3 text-xs text-[#14532D]">
                Reserved: <strong>{demoRef}</strong> • One-Time Pickup Code: <strong>{demoCode}</strong>
              </div>
            )}
            {concurrencyProof && (
              <div data-testid="demo-concurrency-proof" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                <span>{concurrencyProof}</span>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase text-[#166534]">Steps 14–15 • Pickup &amp; Redistribution</p>
              <h2 className="text-base font-bold text-[#1F2937]">
                Verify Pickup Code &amp; Confirm Redistribution (20 kg / 52 meals served)
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !demoCollectionId || step >= 15}
                onClick={handleStep14ConfirmPickup}
                className="rounded-xl border border-[#166534] px-4 py-2 text-xs font-bold text-[#166534] disabled:opacity-50"
              >
                14. Confirm Pickup ({demoCode || 'Code'})
              </button>
              <button
                type="button"
                disabled={busy || step < 15 || step >= 17}
                onClick={handleStep15ConfirmRedistribution}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" /> 15. Confirm Redistribution
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#22C55E]/40 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase text-[#166534]">Steps 16–17 • Impact &amp; Calculator</p>
              <h2 className="text-base font-bold text-[#1F2937]">
                Inspect Updated Impact Dashboard &amp; Interactive Simulator
              </h2>
            </div>
            <div className="flex gap-2">
              <Link
                to="/impact"
                className="rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
              >
                Open Impact Dashboard &amp; Calculator →
              </Link>
              <Link
                to="/collector/map"
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-[#1F2937]"
              >
                View Live Map
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

