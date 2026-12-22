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
  maxPlayers: number;      // 2 - 20
  rounds: number;          // 2 - 10
  drawTime: number;        // 15 - 240 seconds
  wordCount: number;       // 1 - 5 choices
  hints: number;           // 0 - 5 hints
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
  x: number; // normalized 0..1 relative to canvas width
  y: number; // normalized 0..1 relative to canvas height
}

export interface DrawStroke {
  id: string;
  color: string;
  size: number;
  tool: 'brush' | 'eraser';
  points: StrokePoint[];
}

export interface DrawStartPayload {
  x: number;
  y: number;
  color: string;
  size: number;
  tool?: 'brush' | 'eraser';
}

export interface DrawMovePayload {
  x: number;
  y: number;
}

export interface ChatMessagePayload {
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
  wordHint: string;          // e.g. "_ _ a _ _" (masked for guessers, actual for drawer)
  wordLength: number;
  timeLeft: number;
  drawTime: number;
  players: PlayerDTO[];
  settings: RoomSettings;
  wordOptions?: string[];    // sent only to drawer during selecting_word
  word?: string | null;      // sent only to drawer or during round_end
  strokes?: DrawStroke[];    // sent on join/sync for late joiners
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  score: number;
  avatar: PlayerAvatar;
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

export interface GameOverPayload {
  winner: LeaderboardEntry | null;
  leaderboard: LeaderboardEntry[];
}

export function clampSettings(partial?: Partial<RoomSettings>): RoomSettings {
  const s = { ...DEFAULT_ROOM_SETTINGS, ...(partial || {}) };
  const clamp = (val: number, min: number, max: number, fallback: number) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, Math.round(num)));
  };

  const validModes: WordMode[] = ['normal', 'hidden', 'combination'];
  const validCategories: WordCategory[] = [
    'mixed',
    'animals',
    'objects',
    'actions',
    'food',
    'nature',
    'places',
    'sports',
  ];

  const customWords = Array.isArray(s.customWords)
    ? s.customWords
        .map((w) => String(w).trim().toLowerCase())
        .filter((w) => w.length >= 2 && w.length <= 30)
        .slice(0, 100)
    : [];

  return {
    maxPlayers: clamp(s.maxPlayers, 2, 20, DEFAULT_ROOM_SETTINGS.maxPlayers),
    rounds: clamp(s.rounds, 2, 10, DEFAULT_ROOM_SETTINGS.rounds),
    drawTime: clamp(s.drawTime, 15, 240, DEFAULT_ROOM_SETTINGS.drawTime),
    wordCount: clamp(s.wordCount, 1, 5, DEFAULT_ROOM_SETTINGS.wordCount),
    hints: clamp(s.hints, 0, 5, DEFAULT_ROOM_SETTINGS.hints),
    wordMode: validModes.includes(s.wordMode) ? s.wordMode : 'normal',
    isPublic: typeof s.isPublic === 'boolean' ? s.isPublic : true,
    category: validCategories.includes(s.category) ? s.category : 'mixed',
    customWords: Array.from(new Set(customWords)),
  };
}
