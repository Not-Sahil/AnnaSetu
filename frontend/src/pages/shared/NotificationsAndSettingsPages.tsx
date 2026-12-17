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
      subtitle="Updates on collection requests, approvals, pickup windows, and achievements."
      actions={
        unreadCount > 0 ? (
          <button
            type="button"
            onClick={markAllRead}
            className="btn-primary text-xs"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark all as read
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
        <div className="overflow-hidden rounded-lg border border-[#DFE5DE] bg-white">
          <div className="divide-y divide-[#DFE5DE]">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-start justify-between gap-3 p-4 ${
                  n.is_read ? 'bg-white' : 'bg-[#E8EEE5]/40'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#DFE5DE] bg-[#F7F7F2] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#647067]">
                      {n.type.replace('_', ' ')}
                    </span>
                    <h3 className="text-sm font-semibold text-[#202822]">{n.title}</h3>
                  </div>
                  <p className="mt-1 text-xs text-[#647067]">{n.message}</p>
                  <p className="mt-1 text-[11px] tabular-nums text-[#647067]">
                    {formatLocalDateTime(n.created_at)}
                  </p>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="btn-secondary text-xs text-[#214E36]"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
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
    <DashboardLayout
      title="Account & Feature Settings"
      subtitle="Session details, language preferences, alerts, and modular v2 feature flags."
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="space-y-3 rounded-lg border border-[#DFE5DE] bg-white p-6">
          <h2 className="text-base font-semibold text-[#202822]">Account &amp; Role Security</h2>
          <p className="text-xs text-[#647067]">
            Signed in as <strong className="text-[#202822]">{user?.email}</strong> · Role:{' '}
            <strong className="capitalize text-[#202822]">{profile?.role}</strong> · Verification:{' '}
            <strong className="capitalize text-[#202822]">{profile?.verification_status}</strong>
          </p>
          <p className="text-xs text-[#647067]">
            Backend mode:{' '}
            <strong className="text-[#202822]">
              {isMockMode ? 'Local Mock Sandbox Mode' : 'Live Supabase PostgreSQL & Auth'}
            </strong>
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              to={profile?.role === 'collector' ? '/collector/profile' : '/donor/profile'}
              className="btn-primary text-xs"
            >
              Edit Organisation Profile
            </Link>
            {flags.pushNotifications && (
              <button
                type="button"
                onClick={requestBrowserPushPermission}
                className="btn-secondary text-xs text-[#214E36]"
              >
                <BellRing className="h-3.5 w-3.5" /> Enable Browser Push Alerts
              </button>
            )}
          </div>
        </div>

        {flags.multilingualSupport && (
          <div className="space-y-3 rounded-lg border border-[#DFE5DE] bg-white p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#202822]">
              <Globe className="h-4 w-4 text-[#214E36]" /> Interface Language
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                { code: 'en', label: 'English (Default)' },
                { code: 'hi', label: 'हिन्दी (Hindi)' },
                { code: 'mr', label: 'मराठी (Marathi)' },
              ].map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => i18n.changeLanguage(l.code)}
                  className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                    i18n.language === l.code
                      ? 'bg-[#214E36] text-white'
                      : 'border border-[#DFE5DE] text-[#202822] hover:bg-[#F7F7F2]'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3 rounded-lg border border-[#DFE5DE] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#202822]">
              <Sliders className="h-4 w-4 text-[#214E36]" /> AnnaSetu v2 Modular Feature Flags
            </h2>
            <button
              type="button"
              onClick={() => setLocalFlagOverrides(null)}
              className="text-xs font-medium text-[#647067] hover:text-[#202822] hover:underline"
            >
              Reset to Defaults
            </button>
          </div>
          <p className="text-xs text-[#647067]">
            Toggle v2 modules locally for demonstration. Disabling all v2 flags restores pure v1 behaviour.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(flags) as FeatureFlagKey[]).map((key) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between rounded-md border border-[#DFE5DE] px-3 py-2 text-xs hover:bg-[#F7F7F2]"
              >
                <span className="font-medium text-[#202822]">{key}</span>
                <input
                  type="checkbox"
                  checked={flags[key]}
                  onChange={() => toggleFlag(key)}
                  className="h-4 w-4 accent-[#214E36]"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
