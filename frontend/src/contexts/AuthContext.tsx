import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/services/supabase/client';
import { dataService } from '@/services/data/dataService';
import { DEMO_COLLECTOR_ID, DEMO_DONOR_ID, loadMockState, saveMockState } from '@/services/data/mockSandbox';
import type { CollectorPreferences, Profile, UserRole } from '@/types/domain';

export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  organisation_name: string;
  role: UserRole;
  organisation_type: string;
  phone: string;
  address: string;
  city: string;
  postal_code?: string;
  latitude?: number | null;
  longitude?: number | null;
  registration_details?: string;
  collectorPrefs?: Partial<CollectorPreferences>;
}

interface AuthContextValue {
  user: { id: string; email: string } | null;
  profile: Profile | null;
  collectorPrefs: CollectorPreferences | null;
  loading: boolean;
  isMockMode: boolean;
  login: (email: string, password: string) => Promise<Profile>;
  register: (payload: RegisterPayload) => Promise<Profile | null>;
  logout: () => Promise<void>;
  loginAsDemo: (role: UserRole) => Promise<Profile>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [collectorPrefs, setCollectorPrefs] = useState<CollectorPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const isMockMode = !isSupabaseConfigured;

  const hydrateUser = useCallback(async (userId: string, email: string) => {
    setUser({ id: userId, email });
    const prof = await dataService.getProfile(userId);
    setProfile(prof);
    if (prof?.role === 'collector') {
      const prefs = await dataService.getCollectorPreferences(userId);
      setCollectorPrefs(prefs);
    } else {
      setCollectorPrefs(null);
    }
    return prof;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await hydrateUser(user.id, user.email);
  }, [user, hydrateUser]);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        if (isSupabaseConfigured && supabase) {
          const { data } = await supabase.auth.getSession();
          if (active && data.session?.user) {
            await hydrateUser(data.session.user.id, data.session.user.email || '');
          }
        } else {
          const mock = loadMockState();
          if (active && mock.currentUserId) {
            const p = mock.profiles.find((pr) => pr.id === mock.currentUserId);
            if (p) {
              await hydrateUser(p.id, `${p.role}@annasetu.demo`);
            }
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    init();

    if (isSupabaseConfigured && supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (!active) return;
        if (session?.user) {
          await hydrateUser(session.user.id, session.user.email || '');
        } else {
          setUser(null);
          setProfile(null);
          setCollectorPrefs(null);
        }
        setLoading(false);
      });
      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [hydrateUser]);

  const login = async (email: string, password: string): Promise<Profile> => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error('Unable to retrieve user session.');
      const prof = await hydrateUser(data.user.id, data.user.email || email);
      if (!prof) throw new Error('User profile could not be loaded.');
      return prof;
    }

    const mock = loadMockState();
    const matched =
      mock.profiles.find(
        (p) =>
          p.full_name.toLowerCase() === email.toLowerCase() ||
          `${p.role}.demo@annasetu.org` === email.toLowerCase() ||
          (email.toLowerCase().includes('donor') && p.id === DEMO_DONOR_ID) ||
          (email.toLowerCase().includes('collector') && p.id === DEMO_COLLECTOR_ID)
      ) || null;
    if (!matched || password.length < 6) {
      throw new Error('Invalid email or password.');
    }
    mock.currentUserId = matched.id;
    saveMockState(mock);
    const prof = await hydrateUser(matched.id, email);
    if (!prof) throw new Error('Profile not found.');
    return prof;
  };

  const register = async (payload: RegisterPayload): Promise<Profile | null> => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: payload.email,
        password: payload.password,
        options: {
          data: {
            full_name: payload.full_name,
            organisation_name: payload.organisation_name,
            role: payload.role,
            organisation_type: payload.organisation_type,
            phone: payload.phone,
            address: payload.address,
            city: payload.city,
            postal_code: payload.postal_code || '',
            latitude: payload.latitude != null ? String(payload.latitude) : '',
            longitude: payload.longitude != null ? String(payload.longitude) : '',
            registration_details: payload.registration_details || '',
          },
        },
      });
      if (error) throw new Error(error.message);
      if (data.user && data.session) {
        if (payload.role === 'collector' && payload.collectorPrefs) {
          await dataService.upsertCollectorPreferences(data.user.id, payload.collectorPrefs);
        }
        return await hydrateUser(data.user.id, payload.email);
      }
      return null;
    }

    const mock = loadMockState();
    const id = `user-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const newProfile: Profile = {
      id,
      full_name: payload.full_name,
      organisation_name: payload.organisation_name,
      role: payload.role,
      organisation_type: payload.organisation_type,
      phone: payload.phone,
      address: payload.address,
      city: payload.city,
      postal_code: payload.postal_code,
      latitude: payload.latitude ?? 19.076,
      longitude: payload.longitude ?? 72.8777,
      registration_details: payload.registration_details,
      verification_status: 'unverified', // Never auto-verified on registration
      is_demo: false,
      created_at: nowIso,
      updated_at: nowIso,
    };
    mock.profiles.push(newProfile);
    if (payload.role === 'collector') {
      mock.preferences.push({
        id: `pref-${Date.now()}`,
        collector_id: id,
        daily_food_requirement: payload.collectorPrefs?.daily_food_requirement ?? 50,
        requirement_unit: payload.collectorPrefs?.requirement_unit ?? 'kg',
        maximum_collection_capacity: payload.collectorPrefs?.maximum_collection_capacity ?? 100,
        capacity_unit: payload.collectorPrefs?.capacity_unit ?? 'kg',
        accepted_food_categories: payload.collectorPrefs?.accepted_food_categories ?? [
          'cooked_meals',
          'bakery',
        ],
        accepted_dietary_types: payload.collectorPrefs?.accepted_dietary_types ?? [
          'vegetarian',
          'vegan',
        ],
        refrigeration_available: payload.collectorPrefs?.refrigeration_available ?? false,
        storage_capabilities: payload.collectorPrefs?.storage_capabilities ?? 'Ambient dry storage',
        operating_hours: payload.collectorPrefs?.operating_hours ?? '08:00 - 21:00',
        updated_at: nowIso,
      });
    }
    mock.currentUserId = id;
    saveMockState(mock);
    return await hydrateUser(id, payload.email);
  };

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else {
      const mock = loadMockState();
      mock.currentUserId = null;
      saveMockState(mock);
    }
    setUser(null);
    setProfile(null);
    setCollectorPrefs(null);
  };

  const loginAsDemo = async (role: UserRole): Promise<Profile> => {
    if (isSupabaseConfigured && supabase) {
      const demoEmail =
        role === 'donor'
          ? import.meta.env.VITE_DEMO_DONOR_EMAIL || 'donor.demo@annasetu.org'
          : import.meta.env.VITE_DEMO_COLLECTOR_EMAIL || 'collector.demo@annasetu.org';
      const demoPassword =
        role === 'donor'
          ? import.meta.env.VITE_DEMO_DONOR_PASSWORD || 'AnnaSetuDemo!2026'
          : import.meta.env.VITE_DEMO_COLLECTOR_PASSWORD || 'AnnaSetuDemo!2026';
      return await login(demoEmail, demoPassword);
    }

    const demoId = role === 'donor' ? DEMO_DONOR_ID : DEMO_COLLECTOR_ID;
    const mock = loadMockState();
    mock.currentUserId = demoId;
    saveMockState(mock);
    const prof = await hydrateUser(demoId, `${role}.demo@annasetu.org`);
    if (!prof) throw new Error('Demo account not found.');
    return prof;
  };

  const requestPasswordReset = async (email: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw new Error(error.message);
    }
  };

  const updatePassword = async (newPassword: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        collectorPrefs,
        loading,
        isMockMode,
        login,
        register,
        logout,
        loginAsDemo,
        requestPasswordReset,
        updatePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

