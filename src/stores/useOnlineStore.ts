import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import { create } from 'zustand';
import { assignUniqueBotNames } from '@/ai-engine/personalities';
import { AVATAR_PRESETS } from '@/constants/avatars';
import { createPlayerView } from '@/game-engine';
import { DEFAULT_CLASSIC_HOUSE_RULES } from '@/game-engine/house-rules';
import type { GameAction, GameState, MatchConfig, PlayerView } from '@/game-engine/types';
import { useGameStore } from '@/stores/useGameStore';
import { useToastStore } from '@/stores/useToastStore';
import type {
  ClientToHostMessage,
  HostToClientMessage,
  OnlineRoomSettings,
  RoomLobbySnapshot,
  RoomMember,
  SignalingConfig,
} from '@/types/p2p';

const ROOM_PEER_PREFIX = 'uno-clash-room-';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const DEFAULT_SIGNALING_CONFIG: SignalingConfig = {
  useCustomServer: false,
  host: '0.peerjs.com',
  port: 443,
  path: '/',
  secure: true,
  stunUrl: 'stun:stun.l.google.com:19302',
  turnUrl: '',
  turnUsername: '',
  turnCredential: '',
};

export const DEFAULT_ONLINE_ROOM_SETTINGS: OnlineRoomSettings = {
  maxPlayers: 4,
  fillWithAI: false,
  aiDifficulty: 'medium',
  format: 'single_round',
  scoringMethod: 'winner_awarded',
  totalRounds: 3,
  targetScore: 500,
  turnTimerSeconds: 30,
  matchDurationMinutes: null,
  houseRules: { ...DEFAULT_CLASSIC_HOUSE_RULES },
};

export function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function playerViewToRenderState(view: PlayerView): GameState {
  const hands: Record<string, GameState['hands'][string]> = {};
  for (const p of view.players) {
    hands[p.id] = p.id === view.viewerId ? [...view.viewerHand] : [];
  }
  return {
    schemaVersion: 1,
    matchId: view.matchId,
    stateVersion: view.stateVersion,
    phase: view.phase,
    phaseBeforePause: null,
    settings: view.settings,
    players: view.players,
    hands,
    drawPile: [],
    discardPile: view.topDiscard ? [view.topDiscard] : [],
    activeColor: view.activeColor,
    direction: view.direction,
    dealerIndex: view.dealerIndex,
    currentPlayerIndex: view.currentPlayerIndex,
    roundNumber: view.roundNumber,
    roundStartedAt: 0,
    matchStartedAt: 0,
    roundStartScores: {},
    roundStartRoundsWon: {},
    dealerDraws: [],
    pendingPenalty: view.pendingPenalty,
    pendingChallenge: view.pendingChallenge
      ? { ...view.pendingChallenge, cardId: '', offenderHandSnapshot: [] }
      : null,
    pendingColorSelection: view.pendingColorSelection,
    pendingSwapSelection: view.pendingSwapSelection,
    unoReaction: view.unoReaction,
    jumpInWindow: view.jumpInWindow,
    newlyDrawnCardId: view.newlyDrawnCardId,
    consecutivePassesWithoutProgress: 0,
    handoverTargetPlayerId: view.handoverTargetPlayerId,
    lastChallengeOutcome: view.lastChallengeOutcome,
    lastActionNotice: view.lastActionNotice,
    timer: view.timer,
    matchRemainingMs: view.matchRemainingMs,
    roundHistory: view.roundHistory,
    winnerIds: view.winnerIds,
    isTiebreakerRound: view.isTiebreakerRound,
    stalemateCount: view.stalemateCount,
    logs: view.logs,
  };
}

function buildPeerOptions(sig: SignalingConfig): PeerOptions {
  const iceServers: RTCIceServer[] = [
    { urls: sig.stunUrl.trim() || 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  if (sig.turnUrl.trim()) {
    iceServers.push({
      urls: sig.turnUrl.trim(),
      username: sig.turnUsername || undefined,
      credential: sig.turnCredential || undefined,
    });
  }

  const opts: PeerOptions = {
    debug: 0,
    config: { iceServers },
  };
  if (sig.useCustomServer && sig.host.trim()) {
    opts.host = sig.host.trim();
    opts.port = sig.port;
    opts.path = sig.path || '/';
    opts.secure = sig.secure;
  }
  return opts;
}

function getActionActorId(action: GameAction): string | null {
  switch (action.type) {
    case 'PLAY_CARD':
    case 'PLAY_MULTIPLE_CARDS':
    case 'DRAW_CARD':
    case 'KEEP_DRAWN_CARD':
    case 'PASS_TURN':
    case 'SELECT_WILD_COLOR':
    case 'SELECT_SWAP_TARGET':
    case 'RESPOND_CHALLENGE':
    case 'ACCEPT_STACK_PENALTY':
    case 'DECLARE_UNO':
    case 'JUMP_IN':
      return action.playerId;
    case 'CATCH_UNO':
      return action.catcherId;
    default:
      return null;
  }
}

interface OnlineStoreState {
  role: 'none' | 'host' | 'guest';
  connectionStatus: 'idle' | 'connecting' | 'connected' | 'error';
  errorMessage: string | null;
  roomCode: string | null;
  localPlayerId: string | null;
  lobby: RoomLobbySnapshot | null;
  guestView: PlayerView | null;
  signalingConfig: SignalingConfig;
  setSignalingConfig: (patch: Partial<SignalingConfig>) => void;
  createRoom: (
    hostInfo: { name: string; avatarId: string },
    settings: OnlineRoomSettings
  ) => Promise<boolean>;
  updateRoomSettings: (settings: OnlineRoomSettings) => void;
  joinRoom: (
    code: string,
    guestInfo: { name: string; avatarId: string }
  ) => Promise<boolean>;
  toggleReady: () => void;
  kickMember: (playerId: string) => void;
  startOnlineMatch: () => Promise<string | null>;
  sendGuestAction: (action: GameAction) => void;
  broadcastGameState: (state: GameState) => void;
  leaveRoom: () => void;
}

let activePeer: Peer | null = null;
const hostConnections = new Map<string, DataConnection>(); // peerId -> DataConnection
const peerToPlayerId = new Map<string, string>(); // peerId -> playerId
let guestConn: DataConnection | null = null;
let storeUnsubscribe: (() => void) | null = null;

function cleanupNetwork() {
  if (storeUnsubscribe) {
    storeUnsubscribe();
    storeUnsubscribe = null;
  }
  if (guestConn) {
    try {
      guestConn.close();
    } catch {
      // Ignore
    }
    guestConn = null;
  }
  for (const conn of hostConnections.values()) {
    try {
      conn.close();
    } catch {
      // Ignore
    }
  }
  hostConnections.clear();
  peerToPlayerId.clear();
  if (activePeer) {
    try {
      activePeer.destroy();
    } catch {
      // Ignore
    }
    activePeer = null;
  }
}

export const useOnlineStore = create<OnlineStoreState>((set, get) => {
  const sendToPeer = (conn: DataConnection, msg: HostToClientMessage) => {
    try {
      if (conn.open) conn.send(msg);
    } catch {
      // Ignore transient send errors
    }
  };

  const broadcastLobby = (lobby: RoomLobbySnapshot) => {
    for (const conn of hostConnections.values()) {
      sendToPeer(conn, { type: 'ROOM_STATE', lobby });
    }
  };

  const broadcastViewsForState = (state: GameState) => {
    for (const [peerId, conn] of hostConnections.entries()) {
      const pid = peerToPlayerId.get(peerId);
      if (!pid) continue;
      const view = createPlayerView(state, pid);
      sendToPeer(conn, { type: 'PLAYER_VIEW', view });
    }
  };

  return {
    role: 'none',
    connectionStatus: 'idle',
    errorMessage: null,
    roomCode: null,
    localPlayerId: null,
    lobby: null,
    guestView: null,
    signalingConfig: DEFAULT_SIGNALING_CONFIG,

    setSignalingConfig: (patch) => {
      set((s) => ({ signalingConfig: { ...s.signalingConfig, ...patch } }));
    },

    createRoom: async (hostInfo, settings) => {
      cleanupNetwork();
      const code = generateRoomCode();
      const peerId = `${ROOM_PEER_PREFIX}${code}`;

      set({
        role: 'host',
        connectionStatus: 'connecting',
        errorMessage: null,
        roomCode: code,
        localPlayerId: 'p-1',
        guestView: null,
      });

      const hostMember: RoomMember = {
        peerId,
        playerId: 'p-1',
        name: hostInfo.name.trim() || 'Host',
        avatarId: hostInfo.avatarId,
        isHost: true,
        isReady: true,
        connected: true,
      };

      const initialLobby: RoomLobbySnapshot = {
        roomCode: code,
        hostPeerId: peerId,
        members: [hostMember],
        settings,
        started: false,
        matchId: null,
      };

      return new Promise<boolean>((resolve) => {
        let settled = false;
        const peer = new Peer(peerId, buildPeerOptions(get().signalingConfig));
        activePeer = peer;

        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            cleanupNetwork();
            set({
              role: 'none',
              connectionStatus: 'error',
              errorMessage: 'Could not reach the online room service. Check your internet connection.',
            });
            resolve(false);
          }
        }, 12000);

        peer.on('open', () => {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            set({
              connectionStatus: 'connected',
              lobby: initialLobby,
            });
            resolve(true);
          }
        });

        peer.on('error', (err) => {
          const msg = err?.message || 'Online connection error.';
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            cleanupNetwork();
            set({
              role: 'none',
              connectionStatus: 'error',
              errorMessage: msg,
            });
            resolve(false);
          } else {
            useToastStore.getState().pushToast({
              type: 'warning',
              title: 'Connection Notice',
              message: msg,
            });
          }
        });

        peer.on('connection', (conn) => {
          conn.on('data', (raw) => {
            const msg = raw as ClientToHostMessage;
            const currentLobby = get().lobby;
            if (!currentLobby || !msg || typeof msg !== 'object') return;

            if (msg.type === 'PING') {
              sendToPeer(conn, { type: 'PONG', at: msg.at });
              return;
            }

            if (msg.type === 'JOIN_ROOM') {
              const existingByPeer = currentLobby.members.find((m) => m.peerId === conn.peer);
              if (existingByPeer) {
                hostConnections.set(conn.peer, conn);
                peerToPlayerId.set(conn.peer, existingByPeer.playerId);
                sendToPeer(conn, {
                  type: 'WELCOME',
                  playerId: existingByPeer.playerId,
                  lobby: currentLobby,
                });
                return;
              }

              // Check reconnection if match started
              if (currentLobby.started) {
                const disconnectedMatch = currentLobby.members.find(
                  (m) =>
                    !m.connected &&
                    ((msg.preferredPlayerId && m.playerId === msg.preferredPlayerId) ||
                      m.name.toLowerCase() === msg.name.trim().toLowerCase())
                );
                if (disconnectedMatch) {
                  hostConnections.set(conn.peer, conn);
                  peerToPlayerId.set(conn.peer, disconnectedMatch.playerId);
                  const updatedMembers = currentLobby.members.map((m) =>
                    m.playerId === disconnectedMatch.playerId
                      ? { ...m, peerId: conn.peer, connected: true }
                      : m
                  );
                  const nextLobby = { ...currentLobby, members: updatedMembers };
                  set({ lobby: nextLobby });
                  sendToPeer(conn, {
                    type: 'WELCOME',
                    playerId: disconnectedMatch.playerId,
                    lobby: nextLobby,
                  });
                  const gs = useGameStore.getState().gameState;
                  if (gs) {
                    sendToPeer(conn, {
                      type: 'MATCH_STARTED',
                      matchId: gs.matchId,
                      view: createPlayerView(gs, disconnectedMatch.playerId),
                    });
                  }
                  broadcastLobby(nextLobby);
                  return;
                }

                sendToPeer(conn, {
                  type: 'JOIN_REJECTED',
                  reason: 'Match has already started.',
                });
                return;
              }

              if (currentLobby.members.length >= currentLobby.settings.maxPlayers) {
                sendToPeer(conn, {
                  type: 'JOIN_REJECTED',
                  reason: 'Room is full.',
                });
                return;
              }

              const usedNames = new Set(
                currentLobby.members.map((m) => m.name.toLowerCase())
              );
              let finalName = msg.name.trim().slice(0, 24) || 'Guest';
              if (usedNames.has(finalName.toLowerCase())) {
                finalName = `${finalName} ${currentLobby.members.length + 1}`;
              }

              const nextNum =
                currentLobby.members.reduce((max, m) => {
                  const n = Number(m.playerId.replace('p-', ''));
                  return Number.isFinite(n) ? Math.max(max, n) : max;
                }, 1) + 1;
              const assignedId = `p-${nextNum}`;

              const member: RoomMember = {
                peerId: conn.peer,
                playerId: assignedId,
                name: finalName,
                avatarId: msg.avatarId || AVATAR_PRESETS[nextNum % AVATAR_PRESETS.length].id,
                isHost: false,
                isReady: false,
                connected: true,
              };

              hostConnections.set(conn.peer, conn);
              peerToPlayerId.set(conn.peer, assignedId);

              const nextLobby: RoomLobbySnapshot = {
                ...currentLobby,
                members: [...currentLobby.members, member],
              };
              set({ lobby: nextLobby });
              sendToPeer(conn, {
                type: 'WELCOME',
                playerId: assignedId,
                lobby: nextLobby,
              });
              broadcastLobby(nextLobby);
              return;
            }

            if (msg.type === 'SET_READY') {
              const pid = peerToPlayerId.get(conn.peer);
              if (!pid) return;
              const nextLobby: RoomLobbySnapshot = {
                ...currentLobby,
                members: currentLobby.members.map((m) =>
                  m.playerId === pid ? { ...m, isReady: Boolean(msg.ready) } : m
                ),
              };
              set({ lobby: nextLobby });
              broadcastLobby(nextLobby);
              return;
            }

            if (msg.type === 'GAME_ACTION') {
              const senderPlayerId = peerToPlayerId.get(conn.peer);
              if (!senderPlayerId) return;

              const actorId = getActionActorId(msg.action);
              if (!actorId || actorId !== senderPlayerId) {
                sendToPeer(conn, {
                  type: 'ACTION_ERROR',
                  message: 'Unauthorized action for another player.',
                });
                return;
              }

              const before = useGameStore.getState().gameState;
              useGameStore.getState().dispatch(msg.action);
              const after = useGameStore.getState().gameState;
              if (before && after && before.stateVersion === after.stateVersion) {
                sendToPeer(conn, {
                  type: 'ACTION_ERROR',
                  message: 'Move was not permitted in the current game phase.',
                });
              }
            }
          });

          conn.on('close', () => {
            hostConnections.delete(conn.peer);
            const pid = peerToPlayerId.get(conn.peer);
            const currentLobby = get().lobby;
            if (!pid || !currentLobby) return;

            if (currentLobby.started) {
              const nextLobby: RoomLobbySnapshot = {
                ...currentLobby,
                members: currentLobby.members.map((m) =>
                  m.playerId === pid ? { ...m, connected: false } : m
                ),
              };
              set({ lobby: nextLobby });
              broadcastLobby(nextLobby);
            } else {
              peerToPlayerId.delete(conn.peer);
              const nextLobby: RoomLobbySnapshot = {
                ...currentLobby,
                members: currentLobby.members.filter((m) => m.playerId !== pid),
              };
              set({ lobby: nextLobby });
              broadcastLobby(nextLobby);
            }
          });
        });
      });
    },

    updateRoomSettings: (settings) => {
      const lobby = get().lobby;
      if (get().role !== 'host' || !lobby) return;
      const nextLobby = { ...lobby, settings };
      set({ lobby: nextLobby });
      broadcastLobby(nextLobby);
    },

    joinRoom: async (code, guestInfo) => {
      cleanupNetwork();
      const normalized = normalizeRoomCode(code);
      if (normalized.length < 4) {
        set({
          role: 'none',
          connectionStatus: 'error',
          errorMessage: 'Enter a valid room code.',
        });
        return false;
      }

      const hostPeerId = `${ROOM_PEER_PREFIX}${normalized}`;
      set({
        role: 'guest',
        connectionStatus: 'connecting',
        errorMessage: null,
        roomCode: normalized,
        localPlayerId: null,
        lobby: null,
        guestView: null,
      });

      return new Promise<boolean>((resolve) => {
        let settled = false;
        const peer = new Peer(buildPeerOptions(get().signalingConfig));
        activePeer = peer;

        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            cleanupNetwork();
            set({
              role: 'none',
              connectionStatus: 'error',
              errorMessage: `Could not reach room ${normalized}. Check the code and ensure the host is online.`,
            });
            resolve(false);
          }
        }, 14000);

        peer.on('open', () => {
          const conn = peer.connect(hostPeerId, { reliable: true });
          guestConn = conn;

          conn.on('open', () => {
            conn.send({
              type: 'JOIN_ROOM',
              name: guestInfo.name.trim() || 'Guest',
              avatarId: guestInfo.avatarId,
            } satisfies ClientToHostMessage);
          });

          conn.on('data', (raw) => {
            const msg = raw as HostToClientMessage;
            if (!msg || typeof msg !== 'object') return;

            if (msg.type === 'WELCOME') {
              if (!settled) {
                settled = true;
                clearTimeout(timeout);
              }
              set({
                connectionStatus: 'connected',
                localPlayerId: msg.playerId,
                lobby: msg.lobby,
                errorMessage: null,
              });
              resolve(true);
              return;
            }

            if (msg.type === 'JOIN_REJECTED') {
              if (!settled) {
                settled = true;
                clearTimeout(timeout);
              }
              cleanupNetwork();
              set({
                role: 'none',
                connectionStatus: 'error',
                errorMessage: msg.reason,
              });
              resolve(false);
              return;
            }

            if (msg.type === 'ROOM_STATE') {
              set({ lobby: msg.lobby });
              return;
            }

            if (msg.type === 'MATCH_STARTED' || msg.type === 'PLAYER_VIEW') {
              set({ guestView: msg.view });
              return;
            }

            if (msg.type === 'ACTION_ERROR') {
              useToastStore.getState().pushToast({
                type: 'warning',
                title: 'Move Rejected',
                message: msg.message,
              });
              return;
            }

            if (msg.type === 'ROOM_CLOSED') {
              cleanupNetwork();
              set({
                role: 'none',
                connectionStatus: 'error',
                errorMessage: msg.reason,
                lobby: null,
              });
              useToastStore.getState().pushToast({
                type: 'error',
                title: 'Room Closed',
                message: msg.reason,
              });
            }
          });

          conn.on('close', () => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              set({
                role: 'none',
                connectionStatus: 'error',
                errorMessage: 'Disconnected from host.',
              });
              resolve(false);
            } else if (get().role === 'guest') {
              useToastStore.getState().pushToast({
                type: 'warning',
                title: 'Disconnected from Host',
                message: 'Connection to the host closed.',
              });
            }
          });
        });

        peer.on('error', (err) => {
          const msg = err?.message || 'Could not connect to the room host.';
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            cleanupNetwork();
            set({
              role: 'none',
              connectionStatus: 'error',
              errorMessage: msg,
            });
            resolve(false);
          }
        });
      });
    },

    toggleReady: () => {
      const { role, lobby, localPlayerId } = get();
      if (role === 'guest' && guestConn?.open && lobby && localPlayerId) {
        const me = lobby.members.find((m) => m.playerId === localPlayerId);
        guestConn.send({
          type: 'SET_READY',
          ready: !(me?.isReady ?? false),
        } satisfies ClientToHostMessage);
      }
    },

    kickMember: (playerId) => {
      const { role, lobby } = get();
      if (role !== 'host' || !lobby || playerId === 'p-1') return;
      for (const [peerId, pid] of peerToPlayerId.entries()) {
        if (pid === playerId) {
          const conn = hostConnections.get(peerId);
          if (conn) {
            sendToPeer(conn, {
              type: 'ROOM_CLOSED',
              reason: 'You were removed from the room by the host.',
            });
            conn.close();
          }
          hostConnections.delete(peerId);
          peerToPlayerId.delete(peerId);
        }
      }
      const nextLobby = {
        ...lobby,
        members: lobby.members.filter((m) => m.playerId !== playerId),
      };
      set({ lobby: nextLobby });
      broadcastLobby(nextLobby);
    },

    startOnlineMatch: async () => {
      const { role, lobby } = get();
      if (role !== 'host' || !lobby) return null;

      const humanConfigs = lobby.members.map((m) => ({
        id: m.playerId,
        name: m.name,
        avatarId: m.avatarId,
        isAI: false,
        isGuest: !m.isHost,
      }));

      const neededAI = lobby.settings.fillWithAI
        ? Math.max(0, lobby.settings.maxPlayers - humanConfigs.length)
        : 0;
      const total = humanConfigs.length + neededAI;
      if (total < 2) {
        useToastStore.getState().pushToast({
          type: 'warning',
          title: 'Need More Players',
          message: 'Wait for at least 1 friend to join or turn on "Fill empty seats with bots".',
        });
        return null;
      }

      const botNames = assignUniqueBotNames(
        neededAI,
        humanConfigs.map((h) => h.name)
      );
      const aiConfigs = botNames.map((name, i) => ({
        id: `ai-${i + 1}`,
        name,
        avatarId: AVATAR_PRESETS[(i + 10) % AVATAR_PRESETS.length].id,
        isAI: true,
        aiDifficulty: lobby.settings.aiDifficulty,
        aiPersonality: 'balanced' as const,
      }));

      const config: MatchConfig = {
        players: [...humanConfigs, ...aiConfigs],
        settings: {
          mode: 'online',
          format: lobby.settings.format,
          scoringMethod: lobby.settings.scoringMethod,
          totalRounds:
            lobby.settings.format === 'single_round' ? 1 : lobby.settings.totalRounds,
          targetScore:
            lobby.settings.format === 'official_500' ? 500 : lobby.settings.targetScore,
          turnTimerSeconds: lobby.settings.turnTimerSeconds,
          matchDurationMinutes: lobby.settings.matchDurationMinutes,
          aiSpeed: 'normal',
          unoReactionWindowMs: 1800,
          houseRules: lobby.settings.houseRules,
          enableTiebreakerRound: true,
        },
      };

      const state = await useGameStore.getState().startMatch(config);
      const nextLobby: RoomLobbySnapshot = {
        ...lobby,
        started: true,
        matchId: state.matchId,
      };
      set({ lobby: nextLobby });

      // Send personalized MATCH_STARTED view to every connected peer
      for (const [peerId, conn] of hostConnections.entries()) {
        const pid = peerToPlayerId.get(peerId);
        if (!pid) continue;
        sendToPeer(conn, {
          type: 'MATCH_STARTED',
          matchId: state.matchId,
          view: createPlayerView(state, pid),
        });
      }

      // Subscribe host store updates to push live PlayerViews to all guests
      if (storeUnsubscribe) storeUnsubscribe();
      let lastVersion = state.stateVersion;
      storeUnsubscribe = useGameStore.subscribe((storeState) => {
        const gs = storeState.gameState;
        if (!gs || gs.settings.mode !== 'online') return;
        if (gs.stateVersion !== lastVersion) {
          lastVersion = gs.stateVersion;
          broadcastViewsForState(gs);
        }
      });

      return state.matchId;
    },

    sendGuestAction: (action) => {
      if (get().role === 'guest' && guestConn?.open) {
        guestConn.send({
          type: 'GAME_ACTION',
          action,
        } satisfies ClientToHostMessage);
      }
    },

    broadcastGameState: (state) => {
      if (get().role === 'host') {
        broadcastViewsForState(state);
      }
    },

    leaveRoom: () => {
      const { role } = get();
      if (role === 'host') {
        for (const conn of hostConnections.values()) {
          sendToPeer(conn, {
            type: 'ROOM_CLOSED',
            reason: 'Host closed the room.',
          });
        }
      }
      cleanupNetwork();
      set({
        role: 'none',
        connectionStatus: 'idle',
        errorMessage: null,
        roomCode: null,
        localPlayerId: null,
        lobby: null,
        guestView: null,
      });
    },
  };
});
