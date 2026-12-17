import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { formatRelativeTime } from '@/utils/urgency';

export function NotificationBell() {
  const { notifications, unreadCount, markRead, markAllRead } = useRealtimeNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative rounded-lg border border-[#DFE5DE] bg-white p-2 text-[#202822] transition-colors hover:bg-[#F7F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214E36]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-md bg-[#B42318] px-1 text-[10px] font-semibold text-white tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-lg border border-[#DFE5DE] bg-white shadow-elevated">
          <div className="flex items-center justify-between border-b border-[#DFE5DE] px-4 py-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#214E36] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 divide-y divide-[#DFE5DE] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-[#647067]">No notifications yet.</p>
            ) : (
              notifications.slice(0, 6).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => markRead(n.id)}
                  className={`w-full px-4 py-2.5 text-left transition-colors hover:bg-[#F7F7F2] ${
                    !n.is_read ? 'bg-[#E8EEE5]/50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#202822]">{n.title}</p>
                    {!n.is_read && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#214E36]" />}
                  </div>
                  <p className="mt-0.5 text-xs text-[#647067] line-clamp-2">{n.message}</p>
                  <p className="mt-1 text-[11px] text-[#647067] tabular-nums">
                    {formatRelativeTime(n.created_at)}
                  </p>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-[#DFE5DE] px-4 py-2 text-center">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-[#214E36] hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
