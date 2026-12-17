import { Link } from 'react-router-dom';
import { AnnaSetuLogo } from '@/components/common/AnnaSetuLogo';

export function Footer() {
  return (
    <footer className="border-t border-emerald-900/10 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <AnnaSetuLogo />
            <p className="mt-3 max-w-md text-sm text-[#64748B]">
              Bridging surplus food from restaurants, hotels, bakeries, and caterers with NGOs and
              community kitchens safely and transparently.
            </p>
            <p className="mt-3 text-xs text-[#64748B]">
              Built for Environment &amp; Sustainability. Aligned with SDG 2, SDG 12, and SDG 13
              principles (independent initiative, not officially endorsed by the UN).
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1F2937]">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#64748B]">
              <li><Link to="/how-it-works" className="hover:text-[#166534]">How It Works</Link></li>
              <li><Link to="/impact" className="hover:text-[#166534]">Impact Analytics</Link></li>
              <li><Link to="/leaderboard" className="hover:text-[#166534]">Leaderboard</Link></li>
              <li><Link to="/demo" className="hover:text-[#166534]">Guided Demo</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1F2937]">Trust &amp; Contact</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#64748B]">
              <li><Link to="/about" className="hover:text-[#166534]">About AnnaSetu</Link></li>
              <li><span className="text-[#64748B]">contact@annasetu.org (placeholder)</span></li>
              <li><span className="text-[#64748B]">Mumbai &amp; Navi Mumbai Pilot</span></li>
              <li><Link to="/about#governance" className="hover:text-[#166534]">Privacy &amp; Safety Terms</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-100 pt-6 text-xs text-[#64748B] flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} AnnaSetu. Open food rescue coordination platform.</span>
          <span>Map data © OpenStreetMap contributors</span>
        </div>
      </div>
    </footer>
  );
}

