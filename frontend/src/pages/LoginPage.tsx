import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ReelBayLogo } from '../components/common/ReelBayLogo';
import { ApiClientError, apiFetch } from '../services/api';
import { useAuthStore, type UserProfile } from '../stores/useAuthStore';
import { useGuestStore } from '../stores/useGuestStore';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const guest = useGuestStore();

  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        user: UserProfile;
        accessToken: string;
        refreshToken: string;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
        skipAuthRefresh: true,
      });
      setSession(res.user, res.accessToken, res.refreshToken);

      if (
        guest.watchlist.length > 0 ||
        guest.favourites.length > 0 ||
        guest.continueWatching.length > 0
      ) {
        await apiFetch('/user/sync', {
          method: 'POST',
          body: JSON.stringify({
            watchlist: guest.watchlist,
            favourites: guest.favourites,
            progress: guest.continueWatching,
          }),
        }).catch(() => undefined);
        guest.clearSynced();
      }

      navigate(res.user.role === 'ADMIN' ? '/admin' : '/');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; resetToken?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      setInfo(
        res.resetToken
          ? `${res.message} (Dev reset token: ${res.resetToken})`
          : res.message,
      );
      if (res.resetToken) {
        setResetToken(res.resetToken);
        setMode('reset');
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, password: newPassword }),
      });
      setInfo('Password updated. You can now sign in.');
      setMode('login');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-[#29313D] bg-[#12151C] p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <ReelBayLogo />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-white">
            {mode === 'login'
              ? 'Welcome Back'
              : mode === 'forgot'
                ? 'Forgot Password'
                : 'Reset Password'}
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Sync your watchlist, favourites, and playback progress across devices.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl border border-[#A3FF12]/40 bg-[#A3FF12]/10 px-4 py-2.5 text-xs text-[#A3FF12]">
            {info}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">
                Email or Username
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white focus:border-[#A3FF12] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white focus:border-[#A3FF12] focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMode('forgot')}
                className="text-xs font-semibold text-[#A3FF12] hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-full bg-[#A3FF12] text-sm font-bold text-[#080A0F] hover:bg-[#b5ff42] disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            <p className="text-center text-xs text-[#9CA3AF]">
              New to ReelBay?{' '}
              <Link to="/register" className="font-semibold text-[#A3FF12] hover:underline">
                Create a free account
              </Link>
            </p>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">
                Account Email
              </label>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-full bg-[#A3FF12] text-sm font-bold text-[#080A0F]"
            >
              Send Reset Link
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-center text-xs text-[#9CA3AF] hover:text-white"
            >
              Back to Sign In
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Reset Token</label>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-full bg-[#A3FF12] text-sm font-bold text-[#080A0F]"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
