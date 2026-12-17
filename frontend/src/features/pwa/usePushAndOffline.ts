import { useState } from 'react';
import { toast } from 'sonner';

const OFFLINE_DRAFTS_KEY = 'annasetu_offline_donation_drafts';

export function useOfflineDonationDrafts() {
  const [drafts, setDrafts] = useState<Array<{ id: string; title: string; savedAt: string }>>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_DRAFTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const saveDraftOffline = (title: string) => {
    const next = [
      { id: `draft-${Date.now()}`, title, savedAt: new Date().toISOString() },
      ...drafts,
    ];
    setDrafts(next);
    localStorage.setItem(OFFLINE_DRAFTS_KEY, JSON.stringify(next));
    toast.info('Draft saved locally. Confirm and submit once online.');
  };

  return { drafts, saveDraftOffline };
}

export async function requestBrowserPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const result = await Notification.requestPermission();
  if (result === 'granted') {
    toast.success('Browser push alerts enabled.');
  } else {
    toast.info('Browser push alerts remain disabled; in-app notifications stay active.');
  }
  return result;
}

