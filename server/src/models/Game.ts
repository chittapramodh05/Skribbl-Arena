import {
  DrawStartPayload,
  DrawStroke,
  GameOverPayload,
  GamePhase,
  LeaderboardEntry,
  RoomSettings,
  RoundEndPayload,
} from '../types';
import { WordService } from '../services/WordService';
import { Player } from './Player';

export const WORD_SELECT_DURATION = 15; // seconds
export const ROUND_END_DURATION = 5;    // seconds

export interface GameCallbacks {
  onPhaseChange: () => void;
  onRoundStart: (drawerId: string, wordOptions: string[], selectTime: number) => void;
  onTimerTick: (timeLeft: number, phase: GamePhase) => void;
  onHintUpdate: (hint: string) => void;
  onRoundEnd: (payload: RoundEndPayload) => void;
  onGameOver: (payload: GameOverPayload) => void;
}

export class Game {
  public phase: GamePhase = 'lobby';
  public round: number = 0;
  public turnIndex: number = 0;
  public turnOrder: string[] = [];
  public drawerId: string | null = null;
  public currentWord: string | null = null;
  public wordOptions: string[] = [];
  public revealedIndices: Set<number> = new Set();
  public usedWords: Set<string> = new Set();
  public timeLeft: number = 0;
  public strokes: DrawStroke[] = [];

  private activeStroke: DrawStroke | null = null;
  private guessCountThisRound: number = 0;
  private timer: NodeJS.Timeout | null = null;
  private hintSchedule: Set<number> = new Set();
  private readonly wordService: WordService;
  private readonly callbacks: GameCallbacks;

  constructor(wordService: WordService, callbacks: GameCallbacks) {
    this.wordService = wordService;
    this.callbacks = callbacks;
  }

  public start(players: Player[], settings: RoomSettings): void {
    this.stopTimer();
    this.usedWords.clear();
    this.round = 1;
    this.turnIndex = 0;
    this.turnOrder = players.map((p) => p.id);
    this.strokes = [];
    this.activeStroke = null;
    players.forEach((p) => p.resetForNewGame());

    this.beginTurn(players, settings);
  }

  public beginTurn(players: Player[], settings: RoomSettings): void {
    this.stopTimer();

    // Refresh turn order with active players only
    const aliveIds = new Set(players.map((p) => p.id));
    this.turnOrder = this.turnOrder.filter((id) => aliveIds.has(id));
    players.forEach((p) => {
      if (!this.turnOrder.includes(p.id)) {
        this.turnOrder.push(p.id);
      }
      p.resetRoundState();
    });

    if (players.length < 2) {
      this.endGame(players);
      return;
    }

    if (this.turnIndex >= this.turnOrder.length) {
      this.round += 1;
      this.turnIndex = 0;
    }

    if (this.round > settings.rounds) {
      this.endGame(players);
      return;
    }

    this.drawerId = this.turnOrder[this.turnIndex];
    this.currentWord = null;
    this.revealedIndices.clear();
    this.hintSchedule.clear();
    this.guessCountThisRound = 0;
    this.strokes = [];
    this.activeStroke = null;

    this.wordOptions = this.wordService.pickOptions(
      settings.category,
      settings.wordCount,
      settings.customWords,
      this.usedWords
    );

    this.phase = 'selecting_word';
    this.timeLeft = WORD_SELECT_DURATION;

    this.callbacks.onRoundStart(this.drawerId, this.wordOptions, WORD_SELECT_DURATION);
    this.callbacks.onPhaseChange();

    this.timer = setInterval(() => {
      this.timeLeft -= 1;
      this.callbacks.onTimerTick(this.timeLeft, this.phase);

      if (this.timeLeft <= 0) {
        const autoWord =
          this.wordOptions[Math.floor(Math.random() * this.wordOptions.length)];
        this.chooseWord(autoWord, settings);
      }
    }, 1000);
  }

  public chooseWord(word: string, settings: RoomSettings): boolean {
    if (this.phase !== 'selecting_word') return false;
    const chosen = this.wordOptions.includes(word) ? word : this.wordOptions[0];
    if (!chosen) return false;

    this.stopTimer();
    this.currentWord = chosen;
    this.usedWords.add(chosen);
    this.wordOptions = [];
    this.phase = 'drawing';
    this.timeLeft = settings.drawTime;
    this.revealedIndices.clear();
    this.strokes = [];
    this.activeStroke = null;

    // Schedule progressive letter reveals evenly across the draw time
    this.hintSchedule.clear();
    const hintsAllowed = settings.wordMode === 'hidden' ? 0 : settings.hints;
    if (hintsAllowed > 0) {
      const interval = settings.drawTime / (hintsAllowed + 1);
      for (let i = 1; i <= hintsAllowed; i++) {
        const revealAt = Math.max(5, Math.round(settings.drawTime - interval * i));
        this.hintSchedule.add(revealAt);
      }
    }

    this.callbacks.onPhaseChange();

    this.timer = setInterval(() => {
      this.timeLeft -= 1;
      this.callbacks.onTimerTick(this.timeLeft, this.phase);

      if (this.hintSchedule.has(this.timeLeft) && this.currentWord) {
        const idx = this.wordService.pickNextRevealIndex(
          this.currentWord,
          this.revealedIndices
        );
        if (idx !== null) {
          this.revealedIndices.add(idx);
          this.callbacks.onHintUpdate(this.getWordHint(settings));
        }
      }

      if (this.timeLeft <= 0) {
        // Actual round end trigger is handled by Room callback via onTimerTick check or external call
      }
    }, 1000);

    return true;
  }

  public getWordHint(settings: RoomSettings): string {
    if (!this.currentWord) return '';
    const effectiveMode =
      settings.wordMode === 'combination' && this.round % 2 === 0
        ? 'hidden'
        : settings.wordMode === 'combination'
        ? 'normal'
        : settings.wordMode;

    return this.wordService.buildHint(
      this.currentWord,
      this.revealedIndices,
      effectiveMode
    );
  }

  /**
   * Awards points for a correct guess.
   * Faster guesses + earlier guess order earn more points.
   * The drawer also earns a bonus for each correct guesser.
   */
  public scoreCorrectGuess(
    guesser: Player,
    drawer: Player | undefined,
    drawTime: number
  ): { guesserPoints: number; drawerPoints: number } {
    this.guessCountThisRound += 1;
    guesser.hasGuessed = true;

    const timeRatio = Math.max(0, Math.min(1, this.timeLeft / Math.max(1, drawTime)));
    const orderBonus = this.guessCountThisRound === 1 ? 100 : this.guessCountThisRound === 2 ? 50 : 0;
    const guesserPoints = Math.round(150 + 300 * timeRatio + orderBonus);
    const drawerPoints = 60;

    guesser.addPoints(guesserPoints);
    if (drawer) {
      drawer.addPoints(drawerPoints);
    }

    return { guesserPoints, drawerPoints };
  }

  public finishRound(
    reason: 'all_guessed' | 'time_up' | 'drawer_left',
    players: Player[],
    settings: RoomSettings
  ): void {
    if (this.phase === 'round_end' || this.phase === 'game_over' || this.phase === 'lobby') {
      return;
    }

    this.stopTimer();
    const revealedWord = this.currentWord || '';
    this.phase = 'round_end';
    this.timeLeft = ROUND_END_DURATION;

    // Advance turn pointer to preview next drawer
    const nextTurnIndex = this.turnIndex + 1;
    const nextRound = nextTurnIndex >= this.turnOrder.length ? this.round + 1 : this.round;
    let nextDrawerId: string | null = null;
    let nextDrawerName: string | null = null;

    if (nextRound <= settings.rounds && players.length >= 2) {
      const candidateId =
        this.turnOrder[nextTurnIndex % this.turnOrder.length] || players[0].id;
      const candidate = players.find((p) => p.id === candidateId);
      if (candidate) {
        nextDrawerId = candidate.id;
        nextDrawerName = candidate.name;
      }
    }

    this.callbacks.onRoundEnd({
      word: revealedWord,
      reason,
      scores: players.map((p) => p.toDTO()),
      nextDrawerId,
      nextDrawerName,
      round: this.round,
      totalRounds: settings.rounds,
      lastRoundStrokes: this.strokes.map((s) => ({
        ...s,
        points: [...s.points],
      })),
    });
    this.callbacks.onPhaseChange();

    this.timer = setInterval(() => {
      this.timeLeft -= 1;
      this.callbacks.onTimerTick(this.timeLeft, this.phase);

      if (this.timeLeft <= 0) {
        this.turnIndex += 1;
        this.beginTurn(players, settings);
      }
    }, 1000);
  }

  public endGame(players: Player[]): void {
    this.stopTimer();
    this.phase = 'game_over';
    this.drawerId = null;
    this.currentWord = null;
    this.wordOptions = [];
    this.timeLeft = 0;

    const sorted = [...players].sort((a, b) => b.score - a.score);
    const leaderboard: LeaderboardEntry[] = sorted.map((p, index) => ({
      rank: index + 1,
      id: p.id,
      name: p.name,
      score: p.score,
      avatar: p.avatar,
    }));

    this.callbacks.onGameOver({
      winner: leaderboard[0] || null,
      leaderboard,
    });
    this.callbacks.onPhaseChange();
  }

  public resetToLobby(players: Player[]): void {
    this.stopTimer();
    this.phase = 'lobby';
    this.round = 0;
    this.turnIndex = 0;
    this.turnOrder = [];
    this.drawerId = null;
    this.currentWord = null;
    this.wordOptions = [];
    this.revealedIndices.clear();
    this.strokes = [];
    this.activeStroke = null;
    this.timeLeft = 0;
    players.forEach((p) => p.resetForNewGame());
    this.callbacks.onPhaseChange();
  }

  // ---- Drawing State Management ----

  public startStroke(payload: DrawStartPayload): DrawStroke {
    const stroke: DrawStroke = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      color: payload.color || '#111827',
      size: Math.max(1, Math.min(48, Number(payload.size) || 4)),
      tool: payload.tool === 'eraser' ? 'eraser' : 'brush',
      points: [{ x: payload.x, y: payload.y }],
    };
    this.activeStroke = stroke;
    this.strokes.push(stroke);
    return stroke;
  }

  public appendStrokePoint(x: number, y: number): boolean {
    if (!this.activeStroke) return false;
    this.activeStroke.points.push({ x, y });
    return true;
  }

  public endStroke(): void {
    this.activeStroke = null;
  }

  public undoStroke(): boolean {
    if (this.strokes.length === 0) return false;
    this.strokes.pop();
    this.activeStroke = null;
    return true;
  }

  public clearCanvas(): void {
    this.strokes = [];
    this.activeStroke = null;
  }

  public stopTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public destroy(): void {
    this.stopTimer();
  }
}
