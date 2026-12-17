import { Link } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ShieldCheck, Lock, Leaf, AlertTriangle } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF5]">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold text-[#14532D]">About AnnaSetu</h1>
        <p className="mt-3 text-base text-[#64748B]">
          <strong>AnnaSetu</strong> (meaning &ldquo;Food Bridge&rdquo;) is a sustainability-driven
          coordination platform linking surplus food providers with verified community kitchens,
          NGOs, and food banks.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6">
            <Leaf className="h-6 w-6 text-[#166534]" />
            <h2 className="mt-3 text-lg font-bold">Our Mission</h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Eliminate preventable food waste while empowering local organisations with safe,
              timely, and measurable food recovery workflows.
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6">
            <Lock className="h-6 w-6 text-[#166534]" />
            <h2 className="mt-3 text-lg font-bold">Engineering Integrity</h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Backed by PostgreSQL Row Level Security, atomic collection locks, and deterministic
              explainable matching so rescues never fail due to race conditions.
            </p>
          </div>
        </div>

        <section
          id="governance"
          className="mt-8 rounded-2xl border border-amber-200 bg-white p-6 shadow-card"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
            <div>
              <h2 className="text-lg font-bold text-[#1F2937]">
                Food Safety, Privacy &amp; Methodology Disclosures
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-[#64748B]">
                <li>
                  • Donor handling checklists and urgency timers are operational screening tools and
                  do <strong>not</strong> constitute independent food safety or FSSAI certification.
                </li>
                <li>
                  • Organisations are not automatically marked verified upon sign-up; verification
                  status is tracked independently.
                </li>
                <li>
                  • Exact donor contact numbers and street addresses are restricted to authorised
                  participants, while public maps show approximate locations.
                </li>
                <li>
                  • Impact figures use illustrative conversion baselines (0.4 kg/potential meal and
                  2.5 kg CO₂e/kg) clearly separated from actual meals served.
                </li>
              </ul>
            </div>
          </div>
        </section>

        <div className="mt-8 flex gap-3">
          <Link
            to="/demo"
            className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-5 py-3 text-sm font-bold text-white hover:bg-[#14532D]"
          >
            <ShieldCheck className="h-4 w-4" /> Launch Guided Demo
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF5]">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold text-[#14532D]">How AnnaSetu Works</h1>
        <p className="mt-2 text-sm text-[#64748B]">
          From surplus kitchen preparation to verified community meal delivery.
        </p>

        <div className="mt-8 space-y-4">
          {[
            {
              step: '1. Donor Posts Surplus Listing & Safety Declaration',
              detail:
                'Donors specify quantity, dietary category, preparation timestamp, safe-consume-by deadline, storage conditions, and complete all 9 food handling declarations.',
            },
            {
              step: '2. Smart Urgency & Intelligent Matching',
              detail:
                'AnnaSetu calculates live urgency (Normal, Priority, Urgent) and computes weighted compatibility scores for nearby collectors considering capacity, cold storage, and dietary rules.',
            },
            {
              step: '3. Collector Requests & Atomic Donor Approval',
              detail:
                'Collectors acknowledge storage instructions and submit pickup details. When a donor approves, a PostgreSQL FOR UPDATE transaction reserves the listing, rejects competing requests, and issues a one-time 6-digit pickup code.',
            },
            {
              step: '4. Pickup Verification & Redistribution Impact',
              detail:
                'At pickup, the code is verified (or unsuitable food can be rejected during physical inspection). Once distributed, the collector logs actual weight and meals served—updating verified impact analytics and unlocking earned badges.',
            },
          ].map((item) => (
            <div key={item.step} className="rounded-2xl border border-emerald-900/10 bg-white p-6">
              <h2 className="text-base font-bold text-[#14532D]">{item.step}</h2>
              <p className="mt-2 text-sm text-[#64748B]">{item.detail}</p>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAF5] px-4 text-center">
      <p className="text-5xl font-extrabold text-[#166534]">404</p>
      <h1 className="mt-3 text-2xl font-bold text-[#1F2937]">Page not found</h1>
      <p className="mt-2 text-sm text-[#64748B]">
        The page you requested does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532D]"
      >
        Return Home
      </Link>
    </div>
  );
}

export function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAF5] px-4 text-center">
      <p className="text-4xl font-extrabold text-[#DC2626]">403</p>
      <h1 className="mt-3 text-2xl font-bold text-[#1F2937]">Unauthorised Access</h1>
      <p className="mt-2 max-w-md text-sm text-[#64748B]">
        Your account role does not have permission to view this portal. Please switch to an
        authorised account or return to your dashboard.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532D]"
      >
        Go Back Home
      </Link>
    </div>
  );
}

