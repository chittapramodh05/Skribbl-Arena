export type GamePhase =
  | 'lobby'
  | 'selecting_word'
  | 'drawing'
  | 'round_end'
  | 'game_over';

export type WordMode = 'normal' | 'hidden' | 'combination';

export type WordCategory =
  | 'mixed'
  | 'animals'
  | 'objects'
  | 'actions'
  | 'food'
  | 'nature'
  | 'places'
  | 'sports';

export interface RoomSettings {
  maxPlayers: number;
  rounds: number;
  drawTime: number;
  wordCount: number;
  hints: number;
  wordMode: WordMode;
  isPublic: boolean;
  category: WordCategory;
  customWords: string[];
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  maxPlayers: 8,
  rounds: 3,
  drawTime: 80,
  wordCount: 3,
  hints: 2,
  wordMode: 'normal',
  isPublic: true,
  category: 'mixed',
  customWords: [],
};

export interface PlayerAvatar {
  color: string;
  emoji: string;
}

export const AVATAR_COLORS = [
  '#FF6B6B',
  '#4ECDC4',
  '#FBBF24',
  '#A78BFA',
  '#60A5FA',
  '#F472B6',
  '#34D399',
  '#FB923C',
];

export const AVATAR_EMOJIS = [
  '🦊', '🐸', '🐥', '🐙', '🐳', '🦩', '🐢', '🐯',
  '🐼', '🦄', '🐝', '🦁', '🐧', '🐨', '🦉', '🚀',
];

export interface PlayerDTO {
  id: string;
  name: string;
  score: number;
  roundScore: number;
  isHost: boolean;
  isReady: boolean;
  hasGuessed: boolean;
  avatar: PlayerAvatar;
}

export interface PublicRoomSummary {
  roomId: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  rounds: number;
  phase: GamePhase;
  category: WordCategory;
  wordMode: WordMode;
}

export interface StrokePoint {
  x: number;
  y: number;
}

export interface DrawStroke {
  id: string;
  color: string;
  size: number;
  tool: 'brush' | 'eraser';
  points: StrokePoint[];
}

export interface DrawDataEvent {
  type: 'start' | 'move' | 'end';
  strokeId?: string;
  x?: number;
  y?: number;
  color?: string;
  size?: number;
  tool?: 'brush' | 'eraser';
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  type: 'chat' | 'system' | 'correct' | 'close' | 'join' | 'leave';
  timestamp: number;
}

export interface GameStateSnapshot {
  roomId: string;
  phase: GamePhase;
  round: number;
  totalRounds: number;
  turnIndex: number;
  totalTurnsInRound: number;
  drawerId: string | null;
  drawerName: string | null;
  wordHint: string;
  wordLength: number;
  timeLeft: number;
  drawTime: number;
  players: PlayerDTO[];
  settings: RoomSettings;
  wordOptions?: string[];
  word?: string | null;
  strokes?: DrawStroke[];
}

export interface RoundEndPayload {
  word: string;
  reason: 'all_guessed' | 'time_up' | 'drawer_left';
  scores: PlayerDTO[];
  nextDrawerId: string | null;
  nextDrawerName: string | null;
  round: number;
  totalRounds: number;
  lastRoundStrokes: DrawStroke[];
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  score: number;
  avatar: PlayerAvatar;
}

export interface GameOverPayload {
  winner: LeaderboardEntry | null;
  leaderboard: LeaderboardEntry[];
}
