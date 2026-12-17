import { useState } from 'react';
import { Bot, Mic, Send, Sparkles, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useFeatureFlag } from '@/hooks/useFeatureFlags';
import { API_BASE_URL, authHeaders } from '@/services/api/backendClient';
import { isSupabaseConfigured } from '@/services/supabase/client';

export function CopilotWidget() {
  const enabled = useFeatureFlag('aiCopilot');
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [lang, setLang] = useState<'en' | 'hi' | 'mr'>('en');
  const [result, setResult] = useState<{
    title: string;
    quantity: number;
    unit: string;
    category: string;
    dietary_type: string;
    pickup_time_hint: string;
    missing_required_fields: string[];
    assistant_reply: string;
  } | null>(null);
  const [listening, setListening] = useState(false);

  if (!enabled) return null;

  const parseLocally = (text: string) => {
    const low = text.toLowerCase();
    const qtyMatch = text.match(/(\d+(?:\.\d+)?)/);
    const quantity = qtyMatch ? Number(qtyMatch[1]) : 20;
    const unit = low.includes('kg') ? 'kg' : low.includes('box') ? 'boxes' : 'portions';
    const diet = low.includes('vegan')
      ? 'vegan'
      : low.includes('non-veg') || low.includes('chicken')
        ? 'non_vegetarian'
        : 'vegetarian';
    const timeMatch = low.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm|baje))/i);
    return {
      title: `${diet === 'vegetarian' ? 'Vegetarian' : 'Prepared'} Surplus Meals`,
      quantity,
      unit,
      category: low.includes('bread') || low.includes('bakery') ? 'bakery' : 'cooked_meals',
      dietary_type: diet,
      pickup_time_hint: timeMatch ? timeMatch[1] : 'Not specified',
      missing_required_fields: [
        'Preparation time',
        'Declared safe-consume-by deadline',
        'Allergen disclosure',
        '9-point donor food handling checklist',
      ],
      assistant_reply:
        lang === 'hi'
          ? `ड्राफ्ट तैयार: ${quantity} ${unit}. कृपया समय-सीमा और सुरक्षा चेकलिस्ट स्वयं भरकर प्रकाशित करें।`
          : lang === 'mr'
            ? `मसुदा तयार: ${quantity} ${unit}. कृपया सुरक्षित मुदत आणि तपासणी यादी स्वतः भरा.`
            : `Extracted draft: ${quantity} ${unit} (${diet}). Confirm preparation time, safe-consume-by, allergens & handling checklist before publishing.`,
    };
  };

  const handleAnalyze = async () => {
    if (!input.trim()) return;
    if (isSupabaseConfigured) {
      try {
        const headers = await authHeaders();
        const res = await fetch(`${API_BASE_URL}/api/v2/copilot/parse-donation`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ text: input, language: lang }),
        });
        if (res.ok) {
          setResult(await res.json());
          return;
        }
      } catch {
        // Use deterministic fallback
      }
    }
    setResult(parseLocally(input));
  };

  const handleVoice = () => {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.info('Browser voice input not supported here — please type your message.');
      return;
    }
    const rec = new (SpeechRec as new () => {
      lang: string;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      start: () => void;
    })();
    rec.lang = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
    setListening(true);
    rec.onresult = (ev) => {
      setInput(ev.results[0][0].transcript);
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.start();
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-[#183B28] bg-[#214E36] px-4 py-2.5 text-xs font-medium text-white shadow-elevated transition-colors hover:bg-[#183B28]"
        >
          <Bot className="h-4 w-4" /> AnnaSetu Copilot
        </button>
      ) : (
        <div className="w-80 rounded-lg border border-[#DFE5DE] bg-white p-4 shadow-elevated sm:w-96">
          <div className="flex items-center justify-between border-b border-[#DFE5DE] pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#214E36]" />
              <div>
                <span className="text-sm font-semibold text-[#202822]">AnnaSetu Copilot</span>
                <p className="text-[11px] text-[#647067]">Rule-based assistant (EN/HI/MR)</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as 'en' | 'hi' | 'mr')}
                aria-label="Copilot language"
                className="rounded border border-[#DFE5DE] bg-white px-2 py-1 text-[11px] font-medium text-[#202822]"
              >
                <option value="en">EN</option>
                <option value="hi">HI</option>
                <option value="mr">MR</option>
              </select>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close copilot"
                className="rounded p-1 text-[#647067] hover:bg-[#F7F7F2] hover:text-[#202822]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <p className="mt-2.5 text-[11px] text-[#647067]">
            Describe surplus food (EN/HI/MR), e.g. &ldquo;Mere restaurant mein 80 veg meals bache hain. Shaam 7 baje tak pickup.&rdquo;
          </p>

          <div className="mt-3 flex gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type or speak surplus details..."
              className="input-field flex-1 text-xs"
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleVoice}
              className="btn-secondary text-xs"
            >
              <Mic className="h-3.5 w-3.5 text-[#214E36]" />
              {listening ? 'Listening...' : 'Voice'}
            </button>
            <button
              type="button"
              onClick={handleAnalyze}
              className="btn-primary text-xs"
            >
              <Send className="h-3.5 w-3.5" /> Extract Draft
            </button>
          </div>

          {result && (
            <div className="mt-3 space-y-2 rounded-md border border-[#DFE5DE] bg-[#F7F7F2] p-3 text-xs">
              <p className="font-semibold text-[#214E36] tabular-nums">
                {result.title} — {result.quantity} {result.unit}
              </p>
              <p className="text-[11px] text-[#202822]">{result.assistant_reply}</p>
              <button
                type="button"
                onClick={() => navigate('/donor/post-surplus')}
                className="btn-secondary w-full justify-center bg-[#E8EEE5] text-[11px] text-[#214E36]"
              >
                Open Donation Form to Complete Safety Checks →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

