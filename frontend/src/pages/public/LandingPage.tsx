import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Compass,
  Leaf,
  Lock,
  ShieldCheck,
  Sparkles,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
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
    <div className="min-h-screen bg-[#FAFAF5] text-[#1F2937]">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-emerald-900/10 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#22C55E]/30 bg-[#DCFCE7]/70 px-3.5 py-1 text-xs font-bold text-[#14532D]">
              <Leaf className="h-3.5 w-3.5" />
              Environment &amp; Sustainability • Surplus Food Rescue
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#14532D] sm:text-5xl">
              Good Food Deserves a Second Chance.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-[#64748B] sm:text-lg">
              AnnaSetu connects surplus food donors with organisations that redistribute food, helping
              reduce waste, fight hunger and build sustainable communities.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to="/signup?role=donor"
                className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#14532D]"
              >
                Donate Surplus Food
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/signup?role=collector"
                className="inline-flex items-center gap-2 rounded-xl border border-[#166534]/25 bg-[#FAFAF5] px-6 py-3.5 text-sm font-bold text-[#14532D] transition-colors hover:bg-[#DCFCE7]"
              >
                Find Available Food
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs font-medium text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#166534]" /> Structured Safety Declarations
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-[#166534]" /> Atomic Double-Booking Lock
              </span>
              <Link to="/demo" className="font-bold text-[#166534] underline">
                Try Interactive Demo →
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-3xl border border-emerald-900/10 bg-[#DCFCE7]/30 shadow-elevated">
              <img
                src="/images/hero-redistribution.jpg"
                alt="Volunteers and kitchen staff organising clean food containers for redistribution"
                className="h-72 w-full object-cover sm:h-96"
              />
              <div className="border-t border-emerald-900/10 bg-white/95 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#14532D]">Mumbai &amp; Navi Mumbai Pilot Network</p>
                  <p className="text-[11px] text-[#64748B]">
                    Connecting restaurants, bakeries &amp; hotels to verified community kitchens
                  </p>
                </div>
                <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                  Live Rescue Active
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Impact Statistics */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-2 mb-6">
          <div>
            <h2 className="text-xl font-extrabold text-[#1F2937]">Live Platform Impact</h2>
            <p className="text-xs text-[#64748B]">
              {isMockMode
                ? 'Demo Sandbox Metrics (from verified completed demo collections)'
                : 'Verified completed redistribution records from PostgreSQL'}
            </p>
          </div>
          <Link to="/impact" className="text-xs font-bold text-[#166534] hover:underline">
            Open Full Impact Dashboard →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Total Food Rescued', value: `${impact?.total_food_rescued_kg ?? 0} kg` },
            { label: 'Actual Meals Served', value: `${impact?.actual_meals_redistributed ?? 0}` },
            { label: 'Completed Donations', value: `${impact?.completed_donations_count ?? 0}` },
            {
              label: 'Participating Orgs',
              value: `${(impact?.active_donors ?? 0) + (impact?.active_collectors ?? 0)}`,
            },
            {
              label: 'Est. CO₂e Avoided*',
              value: `${impact?.illustrative_co2e_avoided_kg ?? 0} kg`,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card"
            >
              <p className="text-xs font-semibold text-[#64748B]">{stat.label}</p>
              <p className="mt-2 text-2xl font-extrabold text-[#14532D]">{stat.value}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-[#64748B]">
          *Illustrative CO₂e avoided uses 2.5 kg CO₂e per kg of food rescued. Not a verified lifecycle audit.
        </p>
      </section>

      {/* How It Works */}
      <section className="border-y border-emerald-900/10 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold text-[#1F2937] sm:text-3xl">
              How AnnaSetu Bridges Surplus to Community
            </h2>
            <p className="mt-2 text-sm text-[#64748B]">
              A disciplined four-step coordination workflow built around food safety, single-owner
              locking, and verifiable delivery.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Donors post surplus food',
                desc: 'Share quantity, dietary info, safe-consume-by deadline, and complete the 9-point handling checklist.',
                icon: UtensilsCrossed,
              },
              {
                step: '02',
                title: 'Organisations discover food',
                desc: 'NGOs and shelters browse live maps and weighted match scores based on proximity, capacity, and diet.',
                icon: Compass,
              },
              {
                step: '03',
                title: 'Request & atomic approval',
                desc: 'Donors review collector profiles and approve one request via an atomic database lock with a one-time pickup code.',
                icon: ShieldCheck,
              },
              {
                step: '04',
                title: 'Collection & verified impact',
                desc: 'Pickup and community redistribution are confirmed separately before impact metrics and badges update.',
                icon: Truck,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-emerald-900/10 bg-[#FAFAF5] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-xs font-extrabold text-[#14532D]">
                      STEP {item.step}
                    </span>
                    <Icon className="h-5 w-5 text-[#166534]" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#1F2937]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-3xl border border-amber-200/80 bg-white p-8 shadow-card">
            <span className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
              The Challenge
            </span>
            <h3 className="mt-2 text-2xl font-extrabold text-[#1F2937]">
              Edible surplus goes uncollected while communities face hunger
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-[#64748B]">
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" />
                <span>
                  Prepared meals from events, hotels, and kitchens spoil within hours when ad-hoc
                  phone calls fail.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" />
                <span>
                  NGOs waste fuel arriving at donations already claimed by another shelter or past
                  safe consumption windows.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" />
                <span>
                  Donors lack structured handling records and verifiable sustainability reporting.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-[#22C55E]/30 bg-[#14532D] p-8 text-white shadow-elevated">
            <span className="text-xs font-bold uppercase tracking-wider text-[#DCFCE7]">
              The AnnaSetu Bridge
            </span>
            <h3 className="mt-2 text-2xl font-extrabold">
              Urgent, safety-screened, conflict-free food redistribution
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-emerald-100">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                <span>
                  Dynamic countdown urgency engine highlights rescues under 1 hour and blocks
                  expired food at the database layer.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                <span>
                  PostgreSQL row-level locking guarantees only one NGO can reserve a listing,
                  automatically notifying competing applicants.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                <span>
                  Explainable location-based matching scores match donor surplus to collector
                  capacity, cold-chain capability, and distance.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section className="border-t border-emerald-900/10 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold text-[#1F2937]">Core Platform Capabilities</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: 'Smart Urgency Monitoring',
                desc: 'Live countdowns classify Normal (>3h), Priority (1-3h), and Urgent (<1h) pickups and automatically block expired claims.',
                icon: Clock,
              },
              {
                title: 'Food Safety Screening',
                desc: '9-point handling checklist, allergen disclosure, cold-chain checks, and collector pickup inspection rejection support.',
                icon: ShieldCheck,
              },
              {
                title: 'Location-Based Matching',
                desc: 'FastAPI engine computes Haversine straight-line distance, feasibility buffers, and weighted compatibility scores.',
                icon: Sparkles,
              },
              {
                title: 'Atomic Collection Locking',
                desc: 'Supabase RPC with FOR UPDATE locks and partial unique indexes eliminates double-booking race conditions.',
                icon: Lock,
              },
              {
                title: 'Interactive OpenStreetMap',
                desc: 'Colour-coded urgency pins across Mumbai & Navi Mumbai with approximate public areas and authorised address disclosure.',
                icon: Compass,
              },
              {
                title: 'Environmental Impact Analytics',
                desc: 'Recharts dashboards and interactive impact calculator built strictly on verified completed redistributions.',
                icon: BarChart3,
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-emerald-900/10 bg-[#FAFAF5] p-6"
                >
                  <div className="inline-flex rounded-xl bg-[#DCFCE7] p-2.5 text-[#166534]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#1F2937]">{f.title}</h3>
                  <p className="mt-2 text-sm text-[#64748B]">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sustainability SDG Alignment */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-card">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-extrabold text-[#1F2937]">
                Sustainability Alignment
              </h2>
              <p className="text-xs text-[#64748B]">
                Designed to advance global sustainability goals (independent community platform, not
                officially endorsed by the UN).
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              {
                sdg: 'SDG 2 — Zero Hunger',
                text: 'Channels nutritious surplus meals rapidly to community kitchens and shelters.',
              },
              {
                sdg: 'SDG 12 — Responsible Consumption & Production',
                text: 'Helps hospitality and food businesses cut avoidable operational food waste.',
              },
              {
                sdg: 'SDG 13 — Climate Action',
                text: 'Reduces landfill methane potential by keeping edible food in the human supply chain.',
              },
            ].map((item) => (
              <div key={item.sdg} className="rounded-2xl border border-[#22C55E]/20 bg-[#FAFAF5] p-5">
                <p className="text-sm font-extrabold text-[#166534]">{item.sdg}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

