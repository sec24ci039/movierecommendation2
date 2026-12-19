import { Settings } from 'lucide-react';
import { useState } from 'react';
import { apiFetch } from '../services/api';
import { useAuthStore, type UserProfile } from '../stores/useAuthStore';
import { useGuestStore } from '../stores/useGuestStore';

export function UserSettingsPage() {
  const { user, setUser } = useAuthStore();
  const guest = useGuestStore();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState(
    user?.preferredLanguage ?? guest.preferences.language,
  );
  const [preferredSubtitle, setPreferredSubtitle] = useState(
    user?.preferredSubtitle ?? guest.preferences.subtitle,
  );
  const [autoplayNext, setAutoplayNext] = useState(
    user?.autoplayNext ?? guest.preferences.autoplayNext,
  );
  const [autoPreviewTrailer, setAutoPreviewTrailer] = useState(
    user?.autoPreviewTrailer ?? guest.preferences.autoPreviewTrailer,
  );
  const [defaultPlaybackRate, setDefaultPlaybackRate] = useState(
    user?.defaultPlaybackRate ?? guest.preferences.playbackRate,
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    if (user) {
      const res = await apiFetch<{ user: UserProfile }>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          preferredLanguage,
          preferredSubtitle,
          autoplayNext,
          autoPreviewTrailer,
          defaultPlaybackRate,
        }),
      });
      setUser(res.user);
      setSavedMsg('Account preferences saved.');
    } else {
      guest.updatePreferences({
        language: preferredLanguage,
        subtitle: preferredSubtitle,
        autoplayNext,
        autoPreviewTrailer,
        playbackRate: defaultPlaybackRate,
      });
      setSavedMsg('Guest playback preferences saved locally.');
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
        <Settings className="h-6 w-6 text-[#A3FF12]" /> Playback & Account Preferences
      </h1>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#29313D] bg-[#12151C] p-6 space-y-5"
      >
        {user && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-sm text-white"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">
              Preferred Audio Language
            </label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-sm text-white"
            >
              <option value="en">English</option>
              <option value="ta">Tamil</option>
              <option value="hi">Hindi</option>
              <option value="te">Telugu</option>
              <option value="ml">Malayalam</option>
              <option value="kn">Kannada</option>
              <option value="ko">Korean</option>
              <option value="ja">Japanese</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">
              Preferred Subtitles
            </label>
            <select
              value={preferredSubtitle}
              onChange={(e) => setPreferredSubtitle(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-sm text-white"
            >
              <option value="en">English</option>
              <option value="ta">Tamil</option>
              <option value="off">Off by default</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">
              Default Playback Speed
            </label>
            <select
              value={defaultPlaybackRate}
              onChange={(e) => setDefaultPlaybackRate(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-sm text-white"
            >
              {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                <option key={r} value={r}>
                  {r}x
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2.5 pt-4 cursor-pointer text-sm text-white">
            <input
              type="checkbox"
              checked={autoplayNext}
              onChange={(e) => setAutoplayNext(e.target.checked)}
              className="h-4 w-4 accent-[#A3FF12]"
            />
            Autoplay next episode
          </label>
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer text-sm text-white">
          <input
            type="checkbox"
            checked={autoPreviewTrailer}
            onChange={(e) => setAutoPreviewTrailer(e.target.checked)}
            className="h-4 w-4 accent-[#A3FF12]"
          />
          Auto-preview official YouTube trailer when no full stream is configured
        </label>

        {savedMsg && <p className="text-xs font-semibold text-[#A3FF12]">{savedMsg}</p>}

        <button
          type="submit"
          className="rounded-full bg-[#A3FF12] px-6 py-2.5 text-xs font-bold text-[#080A0F] hover:bg-[#b5ff42]"
        >
          Save Preferences
        </button>
      </form>
    </div>
  );
}
