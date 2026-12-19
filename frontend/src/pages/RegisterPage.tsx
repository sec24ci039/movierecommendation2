import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ReelBayLogo } from '../components/common/ReelBayLogo';
import { ApiClientError, apiFetch } from '../services/api';
import { useAuthStore, type UserProfile } from '../stores/useAuthStore';
import { useGuestStore } from '../stores/useGuestStore';

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const guest = useGuestStore();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        user: UserProfile;
        accessToken: string;
        refreshToken: string;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, username, displayName: displayName || username, password }),
        skipAuthRefresh: true,
      });

      setSession(res.user, res.accessToken, res.refreshToken);

      if (guest.watchlist.length > 0 || guest.favourites.length > 0) {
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

      navigate('/');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Registration failed');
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
          <h1 className="font-display text-2xl font-extrabold text-white">Create Your Account</h1>
          <p className="text-xs text-[#9CA3AF]">
            Save movies, track episodes, and resume playback anywhere.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white focus:border-[#A3FF12] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Username</label>
            <input
              type="text"
              required
              minLength={3}
              pattern="^[a-zA-Z0-9_]+$"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="alex_streams"
              className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white focus:border-[#A3FF12] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Alex Rivera"
              className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white focus:border-[#A3FF12] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="h-11 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3.5 text-sm text-white focus:border-[#A3FF12] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#A3FF12] text-sm font-bold text-[#080A0F] hover:bg-[#b5ff42] disabled:opacity-50"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>

          <p className="text-center text-xs text-[#9CA3AF]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#A3FF12] hover:underline">
              Sign In
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
