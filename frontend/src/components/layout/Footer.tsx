import { Link } from 'react-router-dom';
import { AnnaSetuLogo } from '@/components/common/AnnaSetuLogo';

export function Footer() {
  return (
    <footer className="border-t border-[#DFE5DE] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <AnnaSetuLogo />
            <p className="mt-3 max-w-md text-sm text-[#647067]">
              Coordinating surplus food donations from restaurants, hotels, caterers, and bakeries
              to verified community organisations.
            </p>
            <p className="mt-2.5 text-xs text-[#647067]">
              Aligned with SDG 2, SDG 12, and SDG 13 sustainability goals (independent community
              initiative, not affiliated with or endorsed by the UN).
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#202822]">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/how-it-works" className="hover:text-[#214E36]">How It Works</Link></li>
              <li><Link to="/impact" className="hover:text-[#214E36]">Impact Analytics</Link></li>
              <li><Link to="/leaderboard" className="hover:text-[#214E36]">Leaderboard</Link></li>
              <li><Link to="/demo" className="hover:text-[#214E36]">Guided Demo</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#202822]">
              Trust &amp; Pilot Region
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/about" className="hover:text-[#214E36]">About AnnaSetu</Link></li>
              <li><span>contact@annasetu.org</span></li>
              <li><span>Mumbai &amp; Navi Mumbai Pilot</span></li>
              <li><Link to="/about#governance" className="hover:text-[#214E36]">Safety &amp; Privacy</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-2 border-t border-[#DFE5DE] pt-5 text-xs text-[#647067] sm:flex-row">
          <span>© {new Date().getFullYear()} AnnaSetu. Food rescue coordination platform.</span>
          <span>Map data © OpenStreetMap contributors</span>
        </div>
      </div>
    </footer>
  );
}
