import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { dataService } from '@/services/data/dataService';
import { useAuth } from '@/contexts/AuthContext';
import type { ImpactSummary } from '@/types/domain';

export function LandingPage() {
  const { isMockMode } = useAuth();
  const [impact, setImpact] = useState<ImpactSummary | null>(null);

  useEffect(() => {
    dataService.getImpactSummary(0).then(setImpact).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#202822]">
      <Navbar />

      {/* Editorial Hero */}
      <section className="border-b border-[#DFE5DE] bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16 lg:px-8">
          <div className="lg:col-span-6">
            <p className="text-xs font-medium uppercase tracking-wider text-[#214E36]">
              Surplus food logistics • Mumbai &amp; Navi Mumbai
            </p>

            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#202822] sm:text-4xl">
              Good Food Deserves a Second Chance.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#647067]">
              Connect surplus food with organisations that can collect and redistribute it before it
              goes to waste. Built with safety screening, single-owner reservation locks, and
              measurable impact tracking.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/signup?role=donor" className="btn-primary px-5 py-2.5">
                Donate Surplus Food
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/signup?role=collector" className="btn-secondary px-5 py-2.5">
                Find Available Food
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#647067]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#214E36]" /> 9-point handling checklist
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#214E36]" /> Conflict-free pickup lock
              </span>
              <Link to="/demo" className="font-medium text-[#214E36] underline hover:text-[#183B28]">
                Try Interactive Demo →
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="overflow-hidden rounded-xl border border-[#DFE5DE] bg-[#F7F7F2]">
              <img
                src="/images/hero-redistribution.jpg"
                alt="Kitchen staff and volunteers preparing sealed food trays for community redistribution"
                className="aspect-[4/3] w-full object-cover"
              />
              <figcaption className="border-t border-[#DFE5DE] bg-white px-4 py-2.5 text-xs text-[#647067]">
                Coordinated handovers from commercial kitchens and bakeries to local food banks.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Horizontal Verified Impact Metrics */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#202822]">Verified platform impact</h2>
            <p className="text-xs text-[#647067]">
              {isMockMode
                ? 'Sandbox totals updated strictly upon confirmed redistribution'
                : 'Aggregated from confirmed completed redistribution records'}
            </p>
          </div>
          <Link to="/impact" className="text-xs font-medium text-[#214E36] hover:underline">
            See your impact →
          </Link>
        </div>

        <div className="grid divide-y divide-[#DFE5DE] rounded-lg border border-[#DFE5DE] bg-white shadow-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
          {[
            {
              label: 'Total food rescued',
              value: `${impact?.total_food_rescued_kg ?? 0} kg`,
              note: 'Actual confirmed',
            },
            {
              label: 'Actual meals served',
              value: `${impact?.actual_meals_redistributed ?? 0}`,
              note: 'Reported at delivery',
            },
            {
              label: 'Completed donations',
              value: `${impact?.completed_donations_count ?? 0}`,
              note: 'Verified closures',
            },
            {
              label: 'Participating organisations',
              value: `${(impact?.active_donors ?? 0) + (impact?.active_collectors ?? 0)}`,
              note: 'Donors & collectors',
            },
            {
              label: 'Est. CO₂e avoided*',
              value: `${impact?.illustrative_co2e_avoided_kg ?? 0} kg`,
              note: 'Estimated (2.5x kg)',
            },
          ].map((stat) => (
            <div key={stat.label} className="p-4">
              <p className="text-xs font-medium text-[#647067]">{stat.label}</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#202822] tabular-nums">
                {stat.value}
              </p>
              <p className="mt-0.5 text-[11px] text-[#647067]">{stat.note}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-[#647067]">
          *Illustrative estimate using 2.5 kg CO₂e per kg rescued; separated from actual weight and
          meal counts.
        </p>
      </section>

      {/* Numbered 4-Step Editorial Process */}
      <section className="border-y border-[#DFE5DE] bg-white py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-semibold text-[#202822]">How AnnaSetu works</h2>
          <p className="mt-1 text-sm text-[#647067]">
            Four structured handoff stages prevent double-booking and protect collection deadlines.
          </p>

          <ol className="mt-8 grid gap-8 border-t border-[#DFE5DE] pt-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: '01',
                title: 'Post surplus food',
                body: 'Record quantity, dietary tags, storage conditions, safe-consume-by deadline, and a 9-point handling checklist.',
              },
              {
                num: '02',
                title: 'Match with an organisation',
                body: 'Nearby NGOs filter by category, capacity, and cold-chain compatibility with deterministic proximity scores.',
              },
              {
                num: '03',
                title: 'Collect and verify',
                body: 'Donor approves one collection (or splits batches across NGOs) with atomic locking and a one-time pickup code.',
              },
              {
                num: '04',
                title: 'Redistribute and measure',
                body: 'Collectors confirm meals served before sustainability dashboards and traceability passports update.',
              },
            ].map((step) => (
              <li key={step.num} className="space-y-2">
                <span className="text-xs font-semibold text-[#214E36] tabular-nums">{step.num}</span>
                <h3 className="text-sm font-semibold text-[#202822]">{step.title}</h3>
                <p className="text-xs leading-relaxed text-[#647067]">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Varied Capabilities Section */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-xl font-semibold text-[#202822]">Built for food logistics coordination</h2>
          <p className="mt-1 text-sm text-[#647067]">
            Practical allocation, route sequencing, and traceability tools designed for active kitchens and NGOs.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-[#DFE5DE] bg-white p-6 shadow-card lg:col-span-7 flex flex-col justify-between gap-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-[#202822]">Smart split allocation</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#647067]">
                  Distribute large catering batches across multiple verified NGOs without exceeding
                  remaining quantities or collector storage limits.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#202822]">Surplus forecasting</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#647067]">
                  Track preparation trends ahead of service using chronological forecasting (synthetic
                  baseline model ready for donor CSV imports).
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#202822]">Intelligent route planning</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#647067]">
                  Order multi-stop pickup schedules around capacity and pickup windows using OR-Tools
                  and OpenStreetMap routing estimates.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#202822]">Digital food traceability</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#647067]">
                  Public traceability passports log donation milestones cleanly without exposing
                  pickup verification credentials or contact numbers.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DFE5DE] pt-4 text-xs">
              <span className="text-[#647067]">
                Includes urgency countdowns and donor SOS escalation for time-sensitive batches.
              </span>
              <Link to="/how-it-works" className="font-medium text-[#214E36] hover:underline">
                View technical workflow →
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#DFE5DE] bg-white shadow-card lg:col-span-5">
            <img
              src="/images/cat-cooked-meals.jpg"
              alt="Freshly packed trays of vegetarian cooked meals ready for collection"
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#214E36]">
                Operational safeguard
              </p>
              <h3 className="mt-1 text-sm font-semibold text-[#202822]">
                PostgreSQL row-level booking protection
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#647067]">
                Competing requests cannot reserve the same listing simultaneously, and expired food
                is excluded from claims automatically at the database layer.
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
