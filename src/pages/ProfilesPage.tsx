import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Edit2, Plus, Trash2, Upload } from 'lucide-react';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { AVATAR_PRESETS, processCustomAvatarFile } from '@/constants/avatars';
import {
  createOrUpdateProfile,
  DEFAULT_PROFILE_ID,
  deleteProfile,
  ensureDefaultProfile,
  getPlayerStats,
  listProfiles,
} from '@/database/repository';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useToastStore } from '@/stores/useToastStore';
import type { LocalProfile, PlayerStatsRecord } from '@/types/app';

export function ProfilesPage() {
  const { profileId } = useParams<{ profileId?: string }>();
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);
  const setActiveProfileId = useSettingsStore((s) => s.setActiveProfileId);
  const pushToast = useToastStore((s) => s.pushToast);

  const [profiles, setProfiles] = useState<LocalProfile[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, PlayerStatsRecord>>({});
  const [editing, setEditing] = useState<LocalProfile | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [avatarInput, setAvatarInput] = useState(AVATAR_PRESETS[0].id);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LocalProfile | null>(null);

  const loadAll = async () => {
    await ensureDefaultProfile();
    const list = await listProfiles();
    setProfiles(list);
    const map: Record<string, PlayerStatsRecord> = {};
    for (const p of list) {
      map[p.id] = await getPlayerStats(p.id);
    }
    setStatsMap(map);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const openCreate = () => {
    setIsCreating(true);
    setEditing(null);
    setNameInput('');
    setAvatarInput(AVATAR_PRESETS[profiles.length % AVATAR_PRESETS.length].id);
    setCustomUrl(null);
  };

  const openEdit = (prof: LocalProfile) => {
    setIsCreating(false);
    setEditing(prof);
    setNameInput(prof.name);
    setAvatarInput(prof.avatarId);
    setCustomUrl(prof.customAvatarUrl);
  };

  const handleSave = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      pushToast({ type: 'warning', title: 'Name Required', message: 'Enter a profile name.' });
      return;
    }
    const now = Date.now();
    const record: LocalProfile = editing
      ? {
          ...editing,
          name: trimmed,
          avatarId: avatarInput,
          customAvatarUrl: customUrl,
          updatedAt: now,
        }
      : {
          id: `profile-${now}-${Math.random().toString(36).slice(2, 6)}`,
          name: trimmed,
          avatarId: avatarInput,
          customAvatarUrl: customUrl,
          createdAt: now,
          updatedAt: now,
        };

    await createOrUpdateProfile(record);
    setActiveProfileId(record.id);
    setEditing(null);
    setIsCreating(false);
    await loadAll();
    pushToast({ type: 'success', title: 'Profile Saved', message: record.name });
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await processCustomAvatarFile(file);
    if (res.error) {
      pushToast({ type: 'error', title: 'Invalid Image', message: res.error });
      return;
    }
    if (res.dataUrl) {
      setCustomUrl(res.dataUrl);
    }
  };

  const focusedProfile = profileId ? profiles.find((p) => p.id === profileId) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Local Player Profiles</h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Profiles are stored locally on this device and are never cloud-synchronized.
          </p>
        </div>
        <button
          type="button"
          data-testid="create-profile-btn"
          onClick={openCreate}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-4 text-sm font-black text-slate-950 hover:bg-yellow-300"
        >
          <Plus className="h-4 w-4" />
          New Profile
        </button>
      </div>

      {(isCreating || editing) && (
        <section className="rounded-2xl border border-yellow-400/30 bg-slate-900 p-5 space-y-4">
          <h2 className="text-lg font-extrabold text-white">
            {editing ? `Edit ${editing.name}` : 'Create Local Profile'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Display Name</label>
              <input
                type="text"
                data-testid="profile-name-input"
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter player name"
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Custom Local Avatar (Optional)
              </label>
              <div className="flex items-center gap-3">
                <AvatarBadge
                  avatarId={avatarInput}
                  customAvatarUrl={customUrl}
                  name={nameInput}
                  size="md"
                />
                <label className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-800 px-3 text-xs font-bold cursor-pointer hover:bg-slate-700">
                  <Upload className="h-3.5 w-3.5" />
                  Upload Image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleUploadAvatar}
                    className="sr-only"
                  />
                </label>
                {customUrl && (
                  <button
                    type="button"
                    onClick={() => setCustomUrl(null)}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-300 mb-2">Choose Preset Avatar</p>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2">
              {AVATAR_PRESETS.map((av) => (
                <button
                  key={av.id}
                  type="button"
                  aria-label={av.label}
                  onClick={() => {
                    setAvatarInput(av.id);
                    setCustomUrl(null);
                  }}
                  className={`p-1 rounded-full flex items-center justify-center border-2 ${
                    avatarInput === av.id && !customUrl
                      ? 'border-yellow-400 bg-yellow-400/20'
                      : 'border-transparent'
                  }`}
                >
                  <AvatarBadge avatarId={av.id} size="sm" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setIsCreating(false);
              }}
              className="min-h-[42px] rounded-xl bg-slate-800 px-4 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="save-profile-btn"
              onClick={handleSave}
              className="min-h-[42px] rounded-xl bg-yellow-400 px-5 text-xs font-black text-slate-950"
            >
              Save Profile
            </button>
          </div>
        </section>
      )}

      {/* Profile List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {profiles.map((p) => {
          const stats = statsMap[p.id];
          const isActive = p.id === activeProfileId;
          const winRate =
            stats && stats.totalMatches > 0
              ? Math.round((stats.totalWins / stats.totalMatches) * 100)
              : 0;

          return (
            <div
              key={p.id}
              className={`rounded-2xl border p-5 space-y-4 ${
                isActive || focusedProfile?.id === p.id
                  ? 'border-yellow-400/60 bg-slate-900'
                  : 'border-white/10 bg-slate-900/70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <AvatarBadge
                    avatarId={p.avatarId}
                    customAvatarUrl={p.customAvatarUrl}
                    name={p.name}
                    size="lg"
                  />
                  <div>
                    <Link
                      to={`/profile/${p.id}`}
                      className="text-lg font-extrabold text-white hover:text-yellow-300"
                    >
                      {p.name}
                    </Link>
                    <p className="text-xs text-slate-400">
                      {stats?.totalMatches ?? 0} matches • {stats?.totalWins ?? 0} wins ({winRate}%)
                    </p>
                  </div>
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveProfileId(p.id)}
                    className={`min-h-[36px] inline-flex items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                      isActive
                        ? 'bg-yellow-400 text-slate-950'
                        : 'border border-white/15 bg-slate-800 text-slate-200'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {isActive ? 'Active' : 'Select'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${p.name}`}
                    onClick={() => openEdit(p)}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-white/15 bg-slate-800"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  {p.id !== DEFAULT_PROFILE_ID && profiles.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete ${p.name}`}
                      onClick={() => setDeleteTarget(p)}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-red-500/30 bg-red-950/40 text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {stats && (
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-slate-950/70 p-2">
                    <p className="text-slate-400">Points</p>
                    <p className="font-black text-white">{stats.totalPoints}</p>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 p-2">
                    <p className="text-slate-400">Best Streak</p>
                    <p className="font-black text-white">{stats.bestWinStreak}</p>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 p-2">
                    <p className="text-slate-400">UNO / Catch</p>
                    <p className="font-black text-white">
                      {stats.unoDeclarations} / {stats.missedUnoCaught}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Profile?"
        description={`Delete profile "${deleteTarget?.name}" and its statistics?`}
        confirmLabel="Delete Profile"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteProfile(deleteTarget.id);
            if (activeProfileId === deleteTarget.id) {
              setActiveProfileId(DEFAULT_PROFILE_ID);
            }
            setDeleteTarget(null);
            await loadAll();
          }
        }}
      />
    </div>
  );
}
