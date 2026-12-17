import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { AnnaSetuLogo } from '@/components/common/AnnaSetuLogo';

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
      toast.success('If an account exists, a password reset link has been sent.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send reset email');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAF5] px-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-elevated">
        <Link to="/"><AnnaSetuLogo /></Link>
        <h1 className="mt-6 text-xl font-extrabold text-[#1F2937]">Reset your password</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Enter your registered email address to receive a recovery link.
        </p>
        {sent ? (
          <div className="mt-6 rounded-2xl border border-[#22C55E]/30 bg-[#DCFCE7]/50 p-4 text-sm text-[#14532D]">
            Recovery instructions sent to <strong>{email}</strong>.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@organisation.org"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#166534] py-3 text-sm font-bold text-white hover:bg-[#14532D]"
            >
              {loading ? 'Sending...' : 'Send Recovery Link'}
            </button>
          </form>
        )}
        <Link to="/login" className="mt-5 block text-center text-xs font-bold text-[#166534] hover:underline">
          Back to Login
        </Link>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      toast.error('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await updatePassword(password);
      toast.success('Password updated successfully.');
      navigate('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAF5] px-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-900/10 bg-white p-8 shadow-elevated">
        <Link to="/"><AnnaSetuLogo /></Link>
        <h1 className="mt-6 text-xl font-extrabold text-[#1F2937]">Set New Password</h1>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm new password"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#166534] py-3 text-sm font-bold text-white hover:bg-[#14532D]"
          >
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

