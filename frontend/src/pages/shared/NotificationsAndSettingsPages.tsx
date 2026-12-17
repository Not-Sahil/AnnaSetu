import { Bell, CheckCheck, Globe, BellRing, Sliders } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';
import { setLocalFlagOverrides, type FeatureFlagKey } from '@/config/featureFlags';
import { requestBrowserPushPermission } from '@/features/pwa/usePushAndOffline';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { formatLocalDateTime } from '@/utils/urgency';

export function NotificationsPage() {
  const { notifications, unreadCount, loading, markRead, markAllRead } = useRealtimeNotifications();

  return (
    <DashboardLayout
      title="Real-Time Notifications"
      subtitle="Stay updated on requests, approvals, urgent rescue windows, and achievements."
      actions={
        unreadCount > 0 ? (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-3.5 py-2 text-xs font-bold text-white"
          >
            <CheckCheck className="h-4 w-4" /> Mark all as read
          </button>
        ) : undefined
      }
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="You will receive real-time alerts when food listings or requests change state."
          icon={Bell}
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 shadow-card ${
                n.is_read ? 'border-slate-200 bg-white' : 'border-[#22C55E]/40 bg-[#DCFCE7]/30'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-[#64748B]">
                    {n.type.replace('_', ' ')}
                  </span>
                  <h3 className="text-sm font-bold text-[#1F2937]">{n.title}</h3>
                </div>
                <p className="mt-1 text-xs text-[#64748B]">{n.message}</p>
                <p className="mt-1 text-[11px] text-[#64748B]">{formatLocalDateTime(n.created_at)}</p>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="rounded-xl border border-[#166534]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#166534]"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export function SettingsPage() {
  const { user, profile, isMockMode } = useAuth();
  const flags = useFeatureFlags();
  const { i18n } = useTranslation();

  const toggleFlag = (key: FeatureFlagKey) => {
    setLocalFlagOverrides({ ...flags, [key]: !flags[key] });
  };

  return (
    <DashboardLayout title="Account & v2 Feature Settings" subtitle="Session, language, push alerts, and modular v2 feature flags.">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card space-y-3">
          <h2 className="text-base font-bold text-[#1F2937]">Account &amp; Role Security</h2>
          <p className="text-xs text-[#64748B]">
            Signed in as <strong>{user?.email}</strong> • Role:{' '}
            <strong className="capitalize">{profile?.role}</strong> • Verification:{' '}
            <strong className="capitalize">{profile?.verification_status}</strong>
          </p>
          <p className="text-xs text-[#64748B]">
            Backend Mode:{' '}
            <strong>{isMockMode ? 'Local Mock Sandbox Mode' : 'Live Supabase PostgreSQL & Auth'}</strong>
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              to={profile?.role === 'collector' ? '/collector/profile' : '/donor/profile'}
              className="inline-block rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
            >
              Edit Organisation Profile
            </Link>
            {flags.pushNotifications && (
              <button
                type="button"
                onClick={requestBrowserPushPermission}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#166534]/30 px-4 py-2 text-xs font-bold text-[#166534]"
              >
                <BellRing className="h-3.5 w-3.5" /> Enable Browser Push Alerts
              </button>
            )}
          </div>
        </div>

        {flags.multilingualSupport && (
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card space-y-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
              <Globe className="h-4 w-4 text-[#166534]" /> Interface Language
            </h2>
            <div className="flex gap-2">
              {[
                { code: 'en', label: 'English (Default)' },
                { code: 'hi', label: 'हिन्दी (Hindi)' },
                { code: 'mr', label: 'मराठी (Marathi)' },
              ].map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => i18n.changeLanguage(l.code)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                    i18n.language === l.code ? 'bg-[#166534] text-white' : 'border border-slate-200 text-[#1F2937]'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
              <Sliders className="h-4 w-4 text-[#166534]" /> AnnaSetu v2 Modular Feature Flags
            </h2>
            <button
              type="button"
              onClick={() => setLocalFlagOverrides(null)}
              className="text-xs font-bold text-[#64748B] hover:underline"
            >
              Reset to Defaults
            </button>
          </div>
          <p className="text-xs text-[#64748B]">
            Toggle v2 modules locally for demonstration. Disabling all v2 flags restores pure v1 behaviour.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(flags) as FeatureFlagKey[]).map((key) => (
              <label key={key} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs cursor-pointer">
                <span className="font-semibold text-[#1F2937]">{key}</span>
                <input
                  type="checkbox"
                  checked={flags[key]}
                  onChange={() => toggleFlag(key)}
                  className="h-4 w-4 accent-[#166534]"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

