import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Download, Printer, ShieldCheck } from 'lucide-react';
import { v2DataService } from '@/services/data/v2DataService';
import type { FoodPassportData } from '@/types/v2';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ErrorState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { CATEGORY_LABELS, DIETARY_LABELS, formatLocalDateTime } from '@/utils/urgency';

export function FoodPassportPage() {
  const { reference } = useParams<{ reference: string }>();
  const [passport, setPassport] = useState<FoodPassportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!reference) return;
    setLoading(true);
    v2DataService
      .getFoodPassport(reference)
      .then(setPassport)
      .finally(() => setLoading(false));
  }, [reference]);

  const handleDownloadReceipt = () => {
    if (!passport) return;
    const blob = new Blob([JSON.stringify(passport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AnnaSetu-Passport-${passport.collection_reference}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/passport/${reference || ''}`
      : `/passport/${reference || ''}`;

  return (
    <div className="min-h-screen bg-[#FAFAF5]">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-10">
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : !passport ? (
          <ErrorState
            title="Digital Food Passport Not Found"
            message={`No public traceability record exists for reference "${reference}".`}
          />
        ) : (
          <div className="space-y-6 rounded-3xl border border-emerald-900/10 bg-white p-6 sm:p-8 shadow-elevated">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#14532D]">
                  <ShieldCheck className="h-3.5 w-3.5" /> Digital Food Passport ({passport.mode.toUpperCase()})
                </span>
                <h1 className="mt-3 text-2xl font-extrabold text-[#1F2937]">{passport.food_title}</h1>
                <p className="mt-1 text-xs text-[#64748B]">
                  Reference: <strong>{passport.collection_reference}</strong> • Status:{' '}
                  <strong className="uppercase text-[#166534]">{passport.status}</strong>
                </p>
              </div>

              <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-[#FAFAF5] p-3">
                <QRCodeSVG value={publicUrl} size={96} level="M" />
                <span className="mt-1.5 text-[10px] font-bold text-[#64748B]">Public Traceability QR</span>
              </div>
            </div>

            <div className="grid gap-3 rounded-2xl bg-[#FAFAF5] p-4 text-xs sm:grid-cols-2">
              <div><strong>Donor:</strong> {passport.donor_organisation}</div>
              <div><strong>Collector:</strong> {passport.collector_organisation}</div>
              <div><strong>Category / Diet:</strong> {CATEGORY_LABELS[passport.category]} • {DIETARY_LABELS[passport.dietary_type]}</div>
              <div><strong>Allocated / Original:</strong> {passport.allocated_quantity} / {passport.original_quantity} {passport.unit}</div>
              <div><strong>Prepared:</strong> {formatLocalDateTime(passport.prepared_at)}</div>
              <div><strong>Safe Consume By:</strong> {formatLocalDateTime(passport.safe_consume_by)}</div>
              <div><strong>Storage:</strong> {passport.storage_conditions}</div>
              <div><strong>Allergens:</strong> {passport.allergens || 'None specified'}</div>
              <div><strong>Verified Weight:</strong> {passport.verified_weight_kg ?? '—'} kg</div>
              <div><strong>Actual Meals Served:</strong> {passport.actual_meals_served ?? '—'}</div>
            </div>

            <div>
              <h2 className="text-base font-bold text-[#1F2937]">Traceability Event Ledger</h2>
              <ol className="mt-3 space-y-2.5">
                {passport.events.map((ev) => (
                  <li key={ev.id} className="flex items-start gap-2.5 rounded-xl border border-slate-100 p-3 text-xs">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                    <div>
                      <p className="font-bold text-[#1F2937]">{ev.event_title}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {formatLocalDateTime(ev.occurred_at)} {ev.actor_organisation ? `• ${ev.actor_organisation}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-[#1F2937]"
              >
                <Printer className="h-4 w-4" /> Print Passport
              </button>
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
              >
                <Download className="h-4 w-4" /> Download Donation Receipt
              </button>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

