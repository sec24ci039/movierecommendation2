import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Mail, Plus, Shield, Trash2, User, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useUserMedia } from '../hooks/useUserMedia';
import { apiFetch } from '../services/api';
import { useAuthStore, type ViewerProfileItem } from '../stores/useAuthStore';

export function ProfilePage() {
  const { user, activeProfile, setUser, setActiveProfile } = useAuthStore();
  const { watchlistItems, favouritesItems } = useUserMedia();
  const queryClient = useQueryClient();
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileKids, setNewProfileKids] = useState(false);

  const profilesQuery = useQuery({
    queryKey: ['user', 'profiles', user?.id],
    queryFn: () => apiFetch<{ profiles: ViewerProfileItem[] }>('/user/profiles'),
    enabled: Boolean(user),
  });

  const createProfile = useMutation({
    mutationFn: () =>
      apiFetch<{ profile: ViewerProfileItem }>('/user/profiles', {
        method: 'POST',
        body: JSON.stringify({
          name: newProfileName,
          isKids: newProfileKids,
          avatarColor: newProfileKids ? '#38BDF8' : '#A3FF12',
        }),
      }),
    onSuccess: (res) => {
      setNewProfileName('');
      setNewProfileKids(false);
      setActiveProfile(res.profile);
      void queryClient.invalidateQueries({ queryKey: ['user', 'profiles'] });
    },
  });

  const deleteProfile = useMutation({
    mutationFn: (id: string) => apiFetch(`/user/profiles/${id}`, { method: 'DELETE' }),
    onSuccess: (_res, id) => {
      if (activeProfile?.id === id) setActiveProfile(null);
      void queryClient.invalidateQueries({ queryKey: ['user', 'profiles'] });
    },
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-4">
        <User className="mx-auto h-12 w-12 text-[#A3FF12]" />
        <h1 className="font-display text-2xl font-bold text-white">Sign In to View Profile</h1>
        <p className="text-sm text-[#9CA3AF]">
          Your guest watchlist and playback history are currently stored locally.
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/login" className="rounded-full bg-[#A3FF12] px-6 py-2.5 text-xs font-bold text-[#080A0F]">
            Sign In
          </Link>
          <Link to="/register" className="rounded-full border border-[#29313D] px-6 py-2.5 text-xs font-semibold">
            Register
          </Link>
        </div>
      </div>
    );
  }

  const requestVerify = async () => {
    const res = await apiFetch<{ verificationToken?: string }>('/auth/verify-email/request', {
      method: 'POST',
    });
    if (res.verificationToken) {
      const confirmed = await apiFetch<{ user: typeof user }>('/auth/verify-email/confirm', {
        method: 'POST',
        body: JSON.stringify({ token: res.verificationToken }),
      });
      setUser(confirmed.user);
      setVerifyMsg('Email verified successfully!');
    } else {
      setVerifyMsg('Verification email dispatched.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-3xl border border-[#29313D] bg-[#12151C] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#A3FF12] text-2xl font-extrabold text-[#080A0F]">
            {user.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-white">{user.displayName}</h1>
            <p className="text-sm text-[#9CA3AF]">@{user.username} • {user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#191D25] px-2.5 py-0.5 text-xs font-semibold text-[#A3FF12] border border-[#29313D]">
                <Shield className="h-3 w-3" /> {user.role}
              </span>
              {user.isEmailVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Email Verified
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void requestVerify()}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                >
                  <Mail className="h-3 w-3" /> Verify Email
                </button>
              )}
            </div>
            {verifyMsg && <p className="mt-2 text-xs text-[#A3FF12]">{verifyMsg}</p>}
          </div>
        </div>

        <Link
          to="/settings"
          className="rounded-full border border-[#29313D] bg-[#191D25] px-5 py-2.5 text-xs font-semibold text-white hover:border-[#A3FF12]"
        >
          Edit Preferences
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link to="/watchlist" className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 hover:border-[#A3FF12]/60">
          <p className="text-xs text-[#9CA3AF]">Watchlist Titles</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-white">{watchlistItems.length}</p>
        </Link>
        <div className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5">
          <p className="text-xs text-[#9CA3AF]">Favourites</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-white">{favouritesItems.length}</p>
        </div>
        <Link to="/history" className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 hover:border-[#A3FF12]/60">
          <p className="text-xs text-[#9CA3AF]">Preferred Language</p>
          <p className="mt-1 font-display text-3xl font-extrabold uppercase text-[#A3FF12]">
            {user.preferredLanguage}
          </p>
        </Link>
      </div>

      {/* Multi-Profile & Kids Mode Switcher */}
      <section className="rounded-3xl border border-[#29313D] bg-[#12151C] p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Users className="h-5 w-5 text-[#A3FF12]" /> Viewing Profiles & Kids Mode
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Switch profiles to personalize language and enable Kids Mode family-safe filtering.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(profilesQuery.data?.profiles ?? []).map((p) => {
            const isSelected = activeProfile?.id === p.id || (!activeProfile && p.name === user.displayName);
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                  isSelected
                    ? 'border-[#A3FF12] bg-[#A3FF12]/10'
                    : 'border-[#29313D] bg-[#191D25]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveProfile(p)}
                  className="flex items-center gap-3 text-left min-w-0 flex-1"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-[#080A0F]"
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {p.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{p.name}</p>
                    <p className="text-[11px] text-[#9CA3AF]">
                      {p.isKids ? 'Kids Mode (PG)' : 'Standard Profile'}
                    </p>
                  </div>
                </button>

                {(profilesQuery.data?.profiles.length ?? 0) > 1 && (
                  <button
                    type="button"
                    aria-label={`Delete profile ${p.name}`}
                    onClick={() => deleteProfile.mutate(p.id)}
                    className="text-[#9CA3AF] hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newProfileName.trim()) createProfile.mutate();
          }}
          className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#29313D]"
        >
          <input
            type="text"
            required
            placeholder="New profile name..."
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            className="h-9 flex-1 min-w-[160px] rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
          />
          <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
            <input
              type="checkbox"
              checked={newProfileKids}
              onChange={(e) => setNewProfileKids(e.target.checked)}
              className="h-4 w-4 accent-[#38BDF8]"
            />
            Kids Mode
          </label>
          <button
            type="submit"
            disabled={createProfile.isPending}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#A3FF12] px-4 py-2 text-xs font-bold text-[#080A0F]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Profile
          </button>
        </form>
      </section>
    </div>
  );
}
