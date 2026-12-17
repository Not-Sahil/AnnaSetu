import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ArrowRight, Building2, HeartHandshake } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getDashboardPathForRole } from '@/components/layout/ProtectedRoute';
import { AnnaSetuLogo } from '@/components/common/AnnaSetuLogo';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, loginAsDemo, isMockMode } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      const profile = await login(values.email, values.password);
      toast.success(`Welcome back, ${profile.organisation_name}`);
      navigate(getDashboardPathForRole(profile.role));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: 'donor' | 'collector') => {
    setSubmitting(true);
    try {
      const profile = await loginAsDemo(role);
      toast.success(`Signed in as Demo ${role === 'donor' ? 'Donor' : 'Collector'}`);
      navigate(role === 'collector' ? '/collector/dashboard' : '/donor/dashboard');
      return profile;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Demo login unavailable');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAF5] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-elevated">
        <Link to="/" className="inline-block">
          <AnnaSetuLogo />
        </Link>

        <h1 className="mt-6 text-2xl font-extrabold text-[#1F2937]">Sign in to AnnaSetu</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Access your donor or collector redistribution portal.
        </p>

        {isMockMode && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Running in Local Mock Mode. Use the demo buttons below for instant access.
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#1F2937]" htmlFor="login-email">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              {...register('email')}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#166534] focus:ring-2 focus:ring-[#DCFCE7]"
              placeholder="you@organisation.org"
            />
            {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-[#1F2937]" htmlFor="login-password">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-semibold text-[#166534] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              {...register('password')}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#166534] focus:ring-2 focus:ring-[#DCFCE7]"
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="text-center text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Isolated Hackathon Demo Accounts
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDemoLogin('donor')}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#166534]/25 bg-[#DCFCE7]/60 px-3 py-2.5 text-xs font-bold text-[#14532D] hover:bg-[#DCFCE7]"
            >
              <Building2 className="h-4 w-4" />
              Login as Demo Donor
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDemoLogin('collector')}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#166534]/25 bg-[#DCFCE7]/60 px-3 py-2.5 text-xs font-bold text-[#14532D] hover:bg-[#DCFCE7]"
            >
              <HeartHandshake className="h-4 w-4" />
              Login as Demo Collector
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[#64748B]">
          New to AnnaSetu?{' '}
          <Link to="/signup" className="font-bold text-[#166534] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

