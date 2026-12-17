import { useNotificationsContext } from '@/contexts/NotificationsContext';

export function useRealtimeNotifications() {
  return useNotificationsContext();
}
