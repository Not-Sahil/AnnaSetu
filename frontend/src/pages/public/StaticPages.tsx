import { Link } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ShieldCheck, Lock, Leaf, AlertTriangle } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="min-h-screen bg-[#F7F7F2]">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#202822] sm:text-3xl">
          About AnnaSetu
        </h1>
        <p className="mt-3 text-base text-[#647067]">
          <strong className="font-semibold text-[#202822]">AnnaSetu</strong> (meaning &ldquo;Food Bridge&rdquo;)
          is a food recovery coordination platform linking surplus food providers with community
          kitchens, NGOs, and food banks.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <div className="rounded-lg border border-[#DFE5DE] bg-white p-6">
            <Leaf className="h-5 w-5 text-[#214E36]" />
            <h2 className="mt-3 text-base font-semibold text-[#202822]">Our Mission</h2>
            <p className="mt-2 text-sm text-[#647067]">
              Reduce preventable food waste while equipping local organisations with safe,
              timely, and measurable food recovery workflows.
            </p>
          </div>
          <div className="rounded-lg border border-[#DFE5DE] bg-white p-6">
            <Lock className="h-5 w-5 text-[#214E36]" />
            <h2 className="mt-3 text-base font-semibold text-[#202822]">Engineering Integrity</h2>
            <p className="mt-2 text-sm text-[#647067]">
              Backed by PostgreSQL Row Level Security, atomic collection locks, and deterministic
              matching so rescues remain reliable under concurrent load.
            </p>
          </div>
        </div>

        <section
          id="governance"
          className="mt-8 rounded-lg border border-[#F3D79A] bg-white p-6"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
            <div>
              <h2 className="text-base font-semibold text-[#202822]">
                Food Safety, Privacy &amp; Methodology Disclosures
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-[#647067]">
                <li>
                  • Donor handling checklists and urgency timers are operational screening tools and
                  do <strong className="font-semibold text-[#202822]">not</strong> constitute
                  independent food safety or FSSAI certification.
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
          <Link to="/demo" className="btn-primary text-sm">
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
    <div className="min-h-screen bg-[#F7F7F2]">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#202822] sm:text-3xl">
          How AnnaSetu Works
        </h1>
        <p className="mt-2 text-sm text-[#647067]">
          From surplus kitchen preparation to verified community meal delivery.
        </p>

        <div className="mt-8 divide-y divide-[#DFE5DE] rounded-lg border border-[#DFE5DE] bg-white">
          {[
            {
              step: '01',
              title: 'Donor Posts Surplus Listing & Safety Declaration',
              detail:
                'Donors specify quantity, dietary category, preparation timestamp, safe-consume-by deadline, storage conditions, and complete all 9 food handling declarations.',
            },
            {
              step: '02',
              title: 'Smart Urgency & Intelligent Matching',
              detail:
                'AnnaSetu calculates live urgency (Normal, Priority, Urgent) and computes weighted compatibility scores for nearby collectors considering capacity, cold storage, and dietary rules.',
            },
            {
              step: '03',
              title: 'Collector Requests & Atomic Donor Approval',
              detail:
                'Collectors acknowledge storage instructions and submit pickup details. When a donor approves, a PostgreSQL FOR UPDATE transaction reserves the listing, rejects competing requests, and issues a one-time 6-digit pickup code.',
            },
            {
              step: '04',
              title: 'Pickup Verification & Redistribution Impact',
              detail:
                'At pickup, the code is verified (or unsuitable food can be rejected during physical inspection). Once distributed, the collector logs actual weight and meals served—updating verified impact analytics and unlocking earned badges.',
            },
          ].map((item) => (
            <div key={item.step} className="flex flex-col gap-2 p-6 sm:flex-row sm:gap-6">
              <span className="font-mono text-xs font-medium tabular-nums text-[#214E36]">
                {item.step}
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#202822]">{item.title}</h2>
                <p className="mt-1.5 text-sm text-[#647067]">{item.detail}</p>
              </div>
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F7F2] px-4 text-center">
      <p className="font-mono text-5xl font-semibold tabular-nums text-[#214E36]">404</p>
      <h1 className="mt-3 text-2xl font-semibold text-[#202822]">Page not found</h1>
      <p className="mt-2 text-sm text-[#647067]">
        The page you requested does not exist or has been moved.
      </p>
      <Link to="/" className="btn-primary mt-6 text-sm">
        Return Home
      </Link>
    </div>
  );
}

export function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F7F2] px-4 text-center">
      <p className="font-mono text-4xl font-semibold tabular-nums text-[#B42318]">403</p>
      <h1 className="mt-3 text-2xl font-semibold text-[#202822]">Unauthorised Access</h1>
      <p className="mt-2 max-w-md text-sm text-[#647067]">
        Your account role does not have permission to view this portal. Please switch to an
        authorised account or return to your dashboard.
      </p>
      <Link to="/" className="btn-primary mt-6 text-sm">
        Go Back Home
      </Link>
    </div>
  );
}
