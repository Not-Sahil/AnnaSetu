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
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7F2] px-4">
      <div className="w-full max-w-md rounded-lg border border-[#DFE5DE] bg-white p-7">
        <Link to="/">
          <AnnaSetuLogo />
        </Link>
        <h1 className="mt-6 text-xl font-semibold text-[#202822]">Reset your password</h1>
        <p className="mt-1 text-sm text-[#647067]">
          Enter your registered email address to receive a recovery link.
        </p>
        {sent ? (
          <div className="mt-6 rounded-lg border border-[#214E36]/25 bg-[#E8EEE5] p-4 text-sm text-[#202822]">
            Recovery instructions sent to <strong>{email}</strong>.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-medium text-[#202822]">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organisation.org"
                className="input-field mt-1.5"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 text-sm">
              {loading ? 'Sending...' : 'Send Recovery Link'}
            </button>
          </form>
        )}
        <Link
          to="/login"
          className="mt-5 block text-center text-xs font-medium text-[#214E36] hover:underline"
        >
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
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7F2] px-4">
      <div className="w-full max-w-md rounded-lg border border-[#DFE5DE] bg-white p-7">
        <Link to="/">
          <AnnaSetuLogo />
        </Link>
        <h1 className="mt-6 text-xl font-semibold text-[#202822]">Set New Password</h1>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="new-pw" className="block text-xs font-medium text-[#202822]">
              New Password
            </label>
            <input
              id="new-pw"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password"
              className="input-field mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="confirm-pw" className="block text-xs font-medium text-[#202822]">
              Confirm New Password
            </label>
            <input
              id="confirm-pw"
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Confirm new password"
              className="input-field mt-1.5"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 text-sm">
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
