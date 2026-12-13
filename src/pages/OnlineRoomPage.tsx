import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Crown,
  Link as LinkIcon,
  LogOut,
  Play,
  Radio,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import { AVATAR_PRESETS } from '@/constants/avatars';
import { ensureDefaultProfile, getProfile } from '@/database/repository';
import {
  DEFAULT_CLASSIC_HOUSE_RULES,
  validateHouseRulesCompatibility,
} from '@/game-engine/house-rules';
import type {
  AIDifficulty,
  MatchDurationOption,
  MatchFormat,
  TurnTimerOption,
} from '@/game-engine/types';
import {
  DEFAULT_ONLINE_ROOM_SETTINGS,
  normalizeRoomCode,
  useOnlineStore,
} from '@/stores/useOnlineStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useToastStore } from '@/stores/useToastStore';
import type { OnlineRoomSettings } from '@/types/p2p';

export function OnlineRoomPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);
  const pushToast = useToastStore((s) => s.pushToast);

  const role = useOnlineStore((s) => s.role);
  const connectionStatus = useOnlineStore((s) => s.connectionStatus);
  const errorMessage = useOnlineStore((s) => s.errorMessage);
  const lobby = useOnlineStore((s) => s.lobby);
  const guestView = useOnlineStore((s) => s.guestView);
  const localPlayerId = useOnlineStore((s) => s.localPlayerId);
  const createRoom = useOnlineStore((s) => s.createRoom);
  const updateRoomSettings = useOnlineStore((s) => s.updateRoomSettings);
  const joinRoom = useOnlineStore((s) => s.joinRoom);
  const toggleReady = useOnlineStore((s) => s.toggleReady);
  const kickMember = useOnlineStore((s) => s.kickMember);
  const startOnlineMatch = useOnlineStore((s) => s.startOnlineMatch);
  const leaveRoom = useOnlineStore((s) => s.leaveRoom);

  const [playerName, setPlayerName] = useState('Player 1');
  const [avatarId, setAvatarId] = useState(AVATAR_PRESETS[0].id);
  const [joinCode, setJoinCode] = useState(() =>
    normalizeRoomCode(searchParams.get('room') ?? '')
  );
  const [roomSettings, setRoomSettings] = useState<OnlineRoomSettings>(
    DEFAULT_ONLINE_ROOM_SETTINGS
  );

  useEffect(() => {
    let active = true;
    const loadProf = async () => {
      const def = await ensureDefaultProfile();
      const prof = (await getProfile(activeProfileId)) ?? def;
      if (!active) return;
      setPlayerName(prof.name);
      setAvatarId(prof.avatarId);
    };
    void loadProf();
    return () => {
      active = false;
    };
  }, [activeProfileId]);

  // Auto-navigate guest into arena when host starts match
  useEffect(() => {
    if (role === 'guest' && guestView) {
      navigate(`/game/${guestView.matchId}`);
    }
  }, [role, guestView, navigate]);

  const compatibility = validateHouseRulesCompatibility(
    roomSettings.houseRules,
    roomSettings.maxPlayers
  );

  const handleCreate = async () => {
    if (!compatibility.valid) {
      pushToast({
        type: 'error',
        title: 'Rule Conflict',
        message: compatibility.conflicts[0]?.message,
      });
      return;
    }
    const ok = await createRoom({ name: playerName, avatarId }, roomSettings);
    if (ok) {
      pushToast({ type: 'success', title: 'Online Room Created!' });
    }
  };

  const handleJoin = async () => {
    const code = normalizeRoomCode(joinCode);
    if (code.length < 4) {
      pushToast({
        type: 'warning',
        title: 'Invalid Code',
        message: 'Enter the 6-character room code shared by the host.',
      });
      return;
    }
    const ok = await joinRoom(code, { name: playerName, avatarId });
    if (ok) {
      pushToast({ type: 'success', title: `Joined Room ${code}` });
    }
  };

  const handleStartMatch = async () => {
    const matchId = await startOnlineMatch();
    if (matchId) {
      navigate(`/game/${matchId}`);
    }
  };

  const copyCode = async () => {
    if (!lobby) return;
    try {
      await navigator.clipboard.writeText(lobby.roomCode);
      pushToast({ type: 'success', title: `Copied code: ${lobby.roomCode}` });
    } catch {
      pushToast({ type: 'info', title: `Room Code: ${lobby.roomCode}` });
    }
  };

  const copyInviteLink = async () => {
    if (!lobby) return;
    const url = `${window.location.origin}/online?room=${lobby.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast({ type: 'success', title: 'Invite link copied!' });
    } catch {
      pushToast({ type: 'info', title: url });
    }
  };

  const handleSettingsChange = (patch: Partial<OnlineRoomSettings>) => {
    const next = { ...roomSettings, ...patch };
    setRoomSettings(next);
    if (role === 'host' && lobby) {
      updateRoomSettings(next);
    }
  };

  // Active Room Lobby View
  if (lobby && role !== 'none') {
    const isHost = role === 'host';
    const me = lobby.members.find((m) => m.playerId === localPlayerId);
    const totalAfterAI = lobby.settings.fillWithAI
      ? Math.max(lobby.members.length, lobby.settings.maxPlayers)
      : lobby.members.length;
    const canStart = isHost && totalAfterAI >= 2;

    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
        <div className="rounded-3xl border border-sky-400/35 bg-gradient-to-br from-slate-900 via-[#0E1B36] to-slate-950 p-6 shadow-2xl flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-sky-400">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Online Room Active ({isHost ? 'Host' : 'Player'})
            </p>
            <div className="flex items-center gap-3">
              <h1
                data-testid="room-code-display"
                className="text-3xl sm:text-4xl font-black tracking-[0.2em] text-yellow-400 font-mono"
              >
                {lobby.roomCode}
              </h1>
            </div>
            <p className="text-xs text-slate-300">
              Share this room code or invite link so friends can join live.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyCode}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-800 px-3.5 text-xs font-bold hover:bg-slate-700"
            >
              <Copy className="h-4 w-4 text-yellow-400" />
              Copy Code
            </button>
            <button
              type="button"
              onClick={copyInviteLink}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-800 px-3.5 text-xs font-bold hover:bg-slate-700"
            >
              <LinkIcon className="h-4 w-4 text-sky-400" />
              Copy Invite Link
            </button>
            <button
              type="button"
              onClick={leaveRoom}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-950/40 px-3.5 text-xs font-bold text-red-200 hover:bg-red-900/50"
            >
              <LogOut className="h-4 w-4" />
              {isHost ? 'Close Room' : 'Leave'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Connected Players */}
          <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Users className="h-5 w-5 text-yellow-400" />
                Players ({lobby.members.length} / {lobby.settings.maxPlayers})
              </h2>
              {lobby.settings.fillWithAI && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                  <Bot className="h-3 w-3" />
                  Bots On
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              {lobby.members.map((m) => (
                <div
                  key={m.playerId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/75 p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarBadge avatarId={m.avatarId} name={m.name} size="sm" />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-white truncate flex items-center gap-1.5">
                        {m.name}
                        {m.isHost && <Crown className="h-3.5 w-3.5 text-yellow-400 shrink-0" />}
                        {m.playerId === localPlayerId && (
                          <span className="text-[10px] text-sky-300">(You)</span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {m.connected ? 'Connected' : 'Disconnected'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        m.isHost || m.isReady
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {m.isHost ? 'Host' : m.isReady ? 'Ready' : 'Waiting'}
                    </span>
                    {isHost && !m.isHost && (
                      <button
                        type="button"
                        aria-label={`Remove ${m.name}`}
                        onClick={() => kickMember(m.playerId)}
                        className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg bg-red-950/50 text-red-300 hover:bg-red-900/60"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Room Rules & Start Controls */}
          <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <h2 className="text-lg font-extrabold text-white">Room Configuration</h2>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Format</dt>
                  <dd className="font-bold text-white capitalize">
                    {lobby.settings.format.replace('_', ' ')}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Match Duration Limit</dt>
                  <dd className="font-bold text-white">
                    {lobby.settings.matchDurationMinutes
                      ? `${lobby.settings.matchDurationMinutes} minutes`
                      : 'No Time Limit'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Turn Timer</dt>
                  <dd className="font-bold text-white">
                    {lobby.settings.turnTimerSeconds
                      ? `${lobby.settings.turnTimerSeconds}s`
                      : 'Unlimited'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Ruleset</dt>
                  <dd className="font-bold text-white">
                    {lobby.settings.houseRules.enabled ? 'Custom House Rules' : 'Classic 108-Card'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Empty Seats</dt>
                  <dd className="font-bold text-white">
                    {lobby.settings.fillWithAI
                      ? `Filled with Bots (${lobby.settings.aiDifficulty})`
                      : 'Friends Only'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="pt-4 space-y-2">
              {isHost ? (
                <button
                  type="button"
                  data-testid="start-online-match-btn"
                  disabled={!canStart}
                  onClick={handleStartMatch}
                  className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl bg-yellow-400 px-6 py-3 text-base font-black text-slate-950 hover:bg-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Play className="h-5 w-5 fill-current" />
                  Start Online Match ({totalAfterAI} Players)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={toggleReady}
                  className={`w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-base font-black ${
                    me?.isReady
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-yellow-400 text-slate-950 hover:bg-yellow-300'
                  }`}
                >
                  <Check className="h-5 w-5" />
                  {me?.isReady ? 'Ready (Waiting for Host...)' : 'Mark Ready'}
                </button>
              )}
              {!canStart && isHost && (
                <p className="text-xs text-amber-300 text-center">
                  Share your room code with at least 1 friend to start.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // Create or Join Room Screen
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2.5">
          <Radio className="h-7 w-7 text-sky-400" />
          Play Online with Friends
        </h1>
        <div className="rounded-xl border border-sky-400/25 bg-sky-950/40 p-3 text-xs text-sky-200 flex items-start gap-2.5">
          <Shield className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
          <p>
            <strong>Private Room Play:</strong> Share your room code so friends can join live from
            their own devices—no account or sign-up needed. Each player sees only their own cards,
            and the host&apos;s device runs the live match.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/50 p-3 text-xs text-red-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Player Identity */}
      <section className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 flex flex-wrap items-center gap-4">
        <AvatarBadge avatarId={avatarId} name={playerName} size="md" />
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-bold text-slate-300 mb-1">Your Display Name</label>
          <input
            type="text"
            maxLength={24}
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">Avatar</label>
          <select
            value={avatarId}
            onChange={(e) => setAvatarId(e.target.value)}
            className="min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-xs text-white"
          >
            {AVATAR_PRESETS.map((av) => (
              <option key={av.id} value={av.id}>
                {av.glyph} {av.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Create Room */}
        <section className="rounded-2xl border border-yellow-400/30 bg-slate-900/80 p-5 space-y-4">
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-yellow-400" />
            Create Room
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Max Players</label>
              <select
                value={roomSettings.maxPlayers}
                onChange={(e) => handleSettingsChange({ maxPlayers: Number(e.target.value) })}
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
              >
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} Players
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">Match Format</label>
              <select
                value={roomSettings.format}
                onChange={(e) => handleSettingsChange({ format: e.target.value as MatchFormat })}
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
              >
                <option value="single_round">Single Round</option>
                <option value="fixed_rounds">Fixed Rounds (3)</option>
                <option value="official_500">Official 500 Points</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">Match Time Limit</label>
              <select
                value={roomSettings.matchDurationMinutes ?? 'unlimited'}
                onChange={(e) =>
                  handleSettingsChange({
                    matchDurationMinutes:
                      e.target.value === 'unlimited'
                        ? null
                        : (Number(e.target.value) as MatchDurationOption),
                  })
                }
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
              >
                <option value="unlimited">No Time Limit</option>
                <option value="5">5 minutes</option>
                <option value="10">10 minutes</option>
                <option value="15">15 minutes</option>
                <option value="30">30 minutes</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">Turn Timer</label>
              <select
                value={roomSettings.turnTimerSeconds ?? 'unlimited'}
                onChange={(e) =>
                  handleSettingsChange({
                    turnTimerSeconds:
                      e.target.value === 'unlimited'
                        ? null
                        : (Number(e.target.value) as TurnTimerOption),
                  })
                }
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
              >
                <option value="unlimited">Unlimited</option>
                <option value="15">15s</option>
                <option value="30">30s</option>
                <option value="45">45s</option>
                <option value="60">60s</option>
                <option value="90">90s</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 p-3 cursor-pointer">
              <span className="font-bold text-white">Fill empty seats with AI bots</span>
              <input
                type="checkbox"
                checked={roomSettings.fillWithAI}
                onChange={(e) => handleSettingsChange({ fillWithAI: e.target.checked })}
                className="h-4 w-4 accent-yellow-400"
              />
            </label>

            {roomSettings.fillWithAI && (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 p-3">
                <span className="font-bold text-slate-300">AI Difficulty</span>
                <select
                  value={roomSettings.aiDifficulty}
                  onChange={(e) =>
                    handleSettingsChange({ aiDifficulty: e.target.value as AIDifficulty })
                  }
                  className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-white"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            )}

            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 p-3 cursor-pointer">
              <span className="font-bold text-white">Enable +2 Stacking &amp; 7–0 House Rules</span>
              <input
                type="checkbox"
                checked={roomSettings.houseRules.enabled}
                onChange={(e) =>
                  handleSettingsChange({
                    houseRules: e.target.checked
                      ? {
                          ...DEFAULT_CLASSIC_HOUSE_RULES,
                          enabled: true,
                          drawTwoStacking: true,
                          sevenZero: true,
                        }
                      : { ...DEFAULT_CLASSIC_HOUSE_RULES },
                  })
                }
                className="h-4 w-4 accent-yellow-400"
              />
            </label>
          </div>

          <button
            type="button"
            data-testid="create-room-btn"
            disabled={connectionStatus === 'connecting'}
            onClick={handleCreate}
            className="w-full min-h-[48px] rounded-2xl bg-yellow-400 px-5 py-3 text-sm font-black text-slate-950 hover:bg-yellow-300 disabled:opacity-50"
          >
            {connectionStatus === 'connecting' && role === 'host'
              ? 'Creating Room...'
              : 'Create Online Room'}
          </button>
        </section>

        {/* Join Room */}
        <section className="rounded-2xl border border-sky-400/30 bg-slate-900/80 p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-sky-400" />
              Join with Room Code
            </h2>
            <p className="text-xs text-slate-300">
              Enter the 6-character code shared by the room host to join the game live.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Room Code</label>
              <input
                type="text"
                data-testid="join-code-input"
                value={joinCode}
                onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                placeholder="e.g. K7M9P2"
                maxLength={8}
                className="w-full min-h-[52px] rounded-xl border border-white/15 bg-slate-950 px-4 text-center text-2xl font-mono font-black tracking-[0.25em] text-yellow-400 uppercase"
              />
            </div>
          </div>

          <button
            type="button"
            data-testid="join-room-btn"
            disabled={connectionStatus === 'connecting' || joinCode.length < 4}
            onClick={handleJoin}
            className="w-full min-h-[48px] rounded-2xl bg-sky-500 px-5 py-3 text-sm font-black text-slate-950 hover:bg-sky-400 disabled:opacity-40"
          >
            {connectionStatus === 'connecting' && role === 'guest'
              ? 'Connecting to Host...'
              : 'Join Room'}
          </button>
        </section>
      </div>

      {/* Advanced Connection Settings */}
      {/* <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-bold text-slate-300"
        >
          <span className="inline-flex items-center gap-2">
            <Server className="h-4 w-4 text-slate-400" />
            Connection Settings (Optional)
          </span>
          <span>{showAdvanced ? 'Hide' : 'Configure'}</span>
        </button>

        {showAdvanced && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="sm:col-span-2 flex items-center gap-2 font-bold text-slate-200">
              <input
                type="checkbox"
                checked={signalingConfig.useCustomServer}
                onChange={(e) => setSignalingConfig({ useCustomServer: e.target.checked })}
                className="h-4 w-4 accent-yellow-400"
              />
              Use Custom Room Server (uses default free server when unchecked)
            </label>

            {signalingConfig.useCustomServer && (
              <>
                <input
                  type="text"
                  placeholder="Server address (e.g. room.example.com)"
                  value={signalingConfig.host}
                  onChange={(e) => setSignalingConfig({ host: e.target.value })}
                  className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                />
                <input
                  type="number"
                  placeholder="Port (443)"
                  value={signalingConfig.port}
                  onChange={(e) => setSignalingConfig({ port: Number(e.target.value) || 443 })}
                  className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                />
              </>
            )}

            <input
              type="text"
              placeholder="Primary connection helper URL"
              value={signalingConfig.stunUrl}
              onChange={(e) => setSignalingConfig({ stunUrl: e.target.value })}
              className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
            />
            <input
              type="text"
              placeholder="Optional relay server URL (for strict networks)"
              value={signalingConfig.turnUrl}
              onChange={(e) => setSignalingConfig({ turnUrl: e.target.value })}
              className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
            />
            {signalingConfig.turnUrl && (
              <>
                <input
                  type="text"
                  placeholder="Relay Username"
                  value={signalingConfig.turnUsername}
                  onChange={(e) => setSignalingConfig({ turnUsername: e.target.value })}
                  className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                />
                <input
                  type="password"
                  placeholder="Relay Password"
                  value={signalingConfig.turnCredential}
                  onChange={(e) => setSignalingConfig({ turnCredential: e.target.value })}
                  className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                />
              </>
            )}
          </div>
        )}
      </section> */}
    </div>
  );
}
