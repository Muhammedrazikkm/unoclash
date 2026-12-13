import type {
  AIDifficulty,
  GameAction,
  HouseRules,
  MatchDurationOption,
  MatchFormat,
  PlayerView,
  ScoringMethod,
  TurnTimerOption,
} from '@/game-engine/types';

export interface SignalingConfig {
  useCustomServer: boolean;
  host: string;
  port: number;
  path: string;
  secure: boolean;
  stunUrl: string;
  turnUrl: string;
  turnUsername: string;
  turnCredential: string;
}

export interface OnlineRoomSettings {
  maxPlayers: number;
  fillWithAI: boolean;
  aiDifficulty: AIDifficulty;
  format: MatchFormat;
  scoringMethod: ScoringMethod;
  totalRounds: number;
  targetScore: number;
  turnTimerSeconds: TurnTimerOption;
  matchDurationMinutes: MatchDurationOption;
  houseRules: HouseRules;
}

export interface RoomMember {
  peerId: string;
  playerId: string;
  name: string;
  avatarId: string;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
}

export interface RoomLobbySnapshot {
  roomCode: string;
  hostPeerId: string;
  members: RoomMember[];
  settings: OnlineRoomSettings;
  started: boolean;
  matchId: string | null;
}

export type ClientToHostMessage =
  | { type: 'JOIN_ROOM'; name: string; avatarId: string; preferredPlayerId?: string }
  | { type: 'SET_READY'; ready: boolean }
  | { type: 'GAME_ACTION'; action: GameAction }
  | { type: 'PING'; at: number };

export type HostToClientMessage =
  | { type: 'WELCOME'; playerId: string; lobby: RoomLobbySnapshot }
  | { type: 'ROOM_STATE'; lobby: RoomLobbySnapshot }
  | { type: 'MATCH_STARTED'; matchId: string; view: PlayerView }
  | { type: 'PLAYER_VIEW'; view: PlayerView }
  | { type: 'ACTION_ERROR'; message: string }
  | { type: 'JOIN_REJECTED'; reason: string }
  | { type: 'ROOM_CLOSED'; reason: string }
  | { type: 'PONG'; at: number };
