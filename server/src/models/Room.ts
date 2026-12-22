import { Server } from 'socket.io';
import {
  ChatMessagePayload,
  clampSettings,
  DrawMovePayload,
  DrawStartPayload,
  GameStateSnapshot,
  PlayerAvatar,
  PublicRoomSummary,
  RoomSettings,
} from '../types';
import { WordService } from '../services/WordService';
import { Game } from './Game';
import { Player } from './Player';

export class Room {
  public readonly id: string;
  public settings: RoomSettings;
  public readonly players: Map<string, Player> = new Map();
  public readonly bannedNames: Set<string> = new Set();
  public readonly voteKicks: Map<string, Set<string>> = new Map(); // targetId -> voterIds
  public readonly game: Game;

  private readonly io: Server;
  private readonly wordService: WordService;

  constructor(
    id: string,
    io: Server,
    wordService: WordService,
    settings?: Partial<RoomSettings>
  ) {
    this.id = id;
    this.io = io;
    this.wordService = wordService;
    this.settings = clampSettings(settings);

    this.game = new Game(wordService, {
      onPhaseChange: () => this.broadcastGameState(),
      onRoundStart: (drawerId, wordOptions, selectTime) => {
        this.io.to(this.id).emit('canvas_clear');
        const basePayload = {
          drawerId,
          drawerName: this.players.get(drawerId)?.name ?? null,
          round: this.game.round,
          totalRounds: this.settings.rounds,
          selectTime,
        };
        // Send word options privately ONLY to the drawer (avoiding duplicate emit)
        for (const player of this.players.values()) {
          if (player.id === drawerId) {
            this.io.to(player.id).emit('round_start', {
              ...basePayload,
              wordOptions,
              drawTime: this.settings.drawTime,
            });
          } else {
            this.io.to(player.id).emit('round_start', basePayload);
          }
        }
      },
      onTimerTick: (timeLeft, phase) => {
        this.io.to(this.id).emit('timer_tick', { timeLeft, phase });
        if (phase === 'drawing' && timeLeft <= 0) {
          this.game.finishRound('time_up', this.getPlayerList(), this.settings);
        }
      },
      onHintUpdate: (hint) => {
        // Send updated masked hint only to non-drawers
        for (const player of this.players.values()) {
          if (player.id !== this.game.drawerId) {
            this.io.to(player.id).emit('hint_update', { hint });
          }
        }
      },
      onRoundEnd: (payload) => {
        this.io.to(this.id).emit('round_end', payload);
        this.broadcastSystemMessage(
          payload.reason === 'all_guessed'
            ? `Everyone guessed the word: "${payload.word}"!`
            : payload.reason === 'drawer_left'
            ? `Drawer left! The word was "${payload.word}".`
            : `Time's up! The word was "${payload.word}".`,
          'system'
        );
      },
      onGameOver: (payload) => {
        this.io.to(this.id).emit('game_over', payload);
      },
    });
  }

  public getPlayerList(): Player[] {
    return Array.from(this.players.values());
  }

  public getHost(): Player | undefined {
    return this.getPlayerList().find((p) => p.isHost);
  }

  public addPlayer(
    id: string,
    name: string,
    avatar?: PlayerAvatar
  ): { ok: true; player: Player } | { ok: false; error: string } {
    if (this.players.size >= this.settings.maxPlayers) {
      return { ok: false, error: 'Room is full.' };
    }
    const cleanName = name.trim().toLowerCase();
    if (this.bannedNames.has(cleanName)) {
      return { ok: false, error: 'You are banned from this room.' };
    }

    const isHost = this.players.size === 0;
    const player = new Player(id, name, { isHost, avatar });
    this.players.set(id, player);

    this.io.to(this.id).emit('player_joined', {
      player: player.toDTO(),
      players: this.getPlayerList().map((p) => p.toDTO()),
    });

    this.broadcastSystemMessage(`${player.name} joined the room.`, 'join');
    return { ok: true, player };
  }

  public removePlayer(playerId: string): void {
    const leaving = this.players.get(playerId);
    if (!leaving) return;

    const wasHost = leaving.isHost;
    const wasDrawer = this.game.drawerId === playerId;
    this.players.delete(playerId);
    this.voteKicks.delete(playerId);
    for (const voters of this.voteKicks.values()) {
      voters.delete(playerId);
    }

    if (this.players.size === 0) {
      this.game.destroy();
      return;
    }

    if (wasHost) {
      const nextHost = this.getPlayerList()[0];
      if (nextHost) {
        nextHost.isHost = true;
        nextHost.isReady = true;
        this.broadcastSystemMessage(`${nextHost.name} is now the host.`, 'system');
      }
    }

    this.io.to(this.id).emit('player_left', {
      playerId,
      playerName: leaving.name,
      players: this.getPlayerList().map((p) => p.toDTO()),
    });
    this.broadcastSystemMessage(`${leaving.name} left the room.`, 'leave');

    // Handle active game disruptions
    const remaining = this.getPlayerList();
    if (this.game.phase !== 'lobby' && this.game.phase !== 'game_over') {
      if (remaining.length < 2) {
        this.game.endGame(remaining);
      } else if (wasDrawer && (this.game.phase === 'selecting_word' || this.game.phase === 'drawing')) {
        this.game.finishRound('drawer_left', remaining, this.settings);
      } else if (this.game.phase === 'drawing') {
        this.checkAllGuessed();
      }
    }

    this.broadcastGameState();
  }

  public updateSettings(requesterId: string, next: Partial<RoomSettings>): boolean {
    const player = this.players.get(requesterId);
    if (!player || !player.isHost || this.game.phase !== 'lobby') return false;

    this.settings = clampSettings({ ...this.settings, ...next });
    this.broadcastGameState();
    return true;
  }

  public toggleReady(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player || player.isHost || this.game.phase !== 'lobby') return;

    player.isReady = !player.isReady;
    this.broadcastGameState();
  }

  public startGame(requesterId: string): { ok: boolean; error?: string } {
    const player = this.players.get(requesterId);
    if (!player || !player.isHost) {
      return { ok: false, error: 'Only the host can start the game.' };
    }
    if (this.players.size < 2) {
      return { ok: false, error: 'Need at least 2 players to start.' };
    }

    this.game.start(this.getPlayerList(), this.settings);
    return { ok: true };
  }

  public returnToLobby(requesterId: string): boolean {
    const player = this.players.get(requesterId);
    if (!player || !player.isHost) return false;
    this.game.resetToLobby(this.getPlayerList());
    return true;
  }

  public chooseWord(playerId: string, word: string): boolean {
    if (this.game.drawerId !== playerId) return false;
    return this.game.chooseWord(word, this.settings);
  }

  // ---- Drawing Broadcasts ----

  public handleDrawStart(playerId: string, payload: DrawStartPayload): void {
    if (this.game.phase !== 'drawing' || this.game.drawerId !== playerId) return;
    const stroke = this.game.startStroke(payload);
    this.io.to(this.id).emit('draw_data', {
      type: 'start',
      strokeId: stroke.id,
      x: stroke.points[0].x,
      y: stroke.points[0].y,
      color: stroke.color,
      size: stroke.size,
      tool: stroke.tool,
    });
  }

  public handleDrawMove(playerId: string, payload: DrawMovePayload): void {
    if (this.game.phase !== 'drawing' || this.game.drawerId !== playerId) return;
    if (!this.game.appendStrokePoint(payload.x, payload.y)) return;
    this.io.to(this.id).emit('draw_data', {
      type: 'move',
      x: payload.x,
      y: payload.y,
    });
  }

  public handleDrawEnd(playerId: string): void {
    if (this.game.phase !== 'drawing' || this.game.drawerId !== playerId) return;
    this.game.endStroke();
    this.io.to(this.id).emit('draw_data', { type: 'end' });
  }

  public handleCanvasClear(playerId: string): void {
    if (this.game.phase !== 'drawing' || this.game.drawerId !== playerId) return;
    this.game.clearCanvas();
    this.io.to(this.id).emit('canvas_clear');
  }

  public handleDrawUndo(playerId: string): void {
    if (this.game.phase !== 'drawing' || this.game.drawerId !== playerId) return;
    if (this.game.undoStroke()) {
      this.io.to(this.id).emit('draw_undo', { strokes: this.game.strokes });
    }
  }

  // ---- Guessing & Chat ----

  public handleGuessOrChat(playerId: string, rawText: string): void {
    const player = this.players.get(playerId);
    if (!player) return;

    const text = rawText.trim().slice(0, 120);
    if (!text) return;

    // Outside active drawing phase, treat everything as normal chat
    if (this.game.phase !== 'drawing' || !this.game.currentWord) {
      this.broadcastChat(player, text);
      return;
    }

    // Drawer cannot guess; prevent accidental spoilers in chat
    if (player.id === this.game.drawerId) {
      if (this.wordService.checkGuess(text, this.game.currentWord) !== 'exact') {
        this.broadcastChat(player, text);
      } else {
        this.sendPrivateMessage(
          player.id,
          "You can't type the secret word in chat!",
          'system'
        );
      }
      return;
    }

    // Players who already guessed can chat among themselves without spoiling
    if (player.hasGuessed) {
      if (this.wordService.checkGuess(text, this.game.currentWord) === 'exact') {
        this.sendPrivateMessage(player.id, 'You already guessed the word!', 'system');
        return;
      }
      this.sendMessageToGuessedPlayers(player, text);
      return;
    }

    // Evaluate guess
    const match = this.wordService.checkGuess(text, this.game.currentWord);

    if (match === 'exact') {
      const drawer = this.game.drawerId
        ? this.players.get(this.game.drawerId)
        : undefined;
      const { guesserPoints } = this.game.scoreCorrectGuess(
        player,
        drawer,
        this.settings.drawTime
      );

      this.io.to(this.id).emit('guess_result', {
        correct: true,
        playerId: player.id,
        playerName: player.name,
        points: guesserPoints,
      });

      this.broadcastSystemMessage(
        `${player.name} guessed the word! (+${guesserPoints} pts)`,
        'correct'
      );

      this.broadcastGameState();
      this.checkAllGuessed();
      return;
    }

    // Not exact — show message to chat, and give private "close!" feedback
    this.io.to(this.id).emit('guess_result', {
      correct: false,
      playerId: player.id,
      playerName: player.name,
      points: 0,
    });
    this.broadcastChat(player, text);

    if (match === 'close') {
      this.sendPrivateMessage(player.id, `"${text}" is very close!`, 'close');
    }
  }

  private checkAllGuessed(): void {
    const guessers = this.getPlayerList().filter((p) => p.id !== this.game.drawerId);
    if (guessers.length > 0 && guessers.every((p) => p.hasGuessed)) {
      this.game.finishRound('all_guessed', this.getPlayerList(), this.settings);
    }
  }

  // ---- Moderation ----

  public kickPlayer(requesterId: string, targetId: string, ban = false): boolean {
    const host = this.players.get(requesterId);
    const target = this.players.get(targetId);
    if (!host || !host.isHost || !target || target.id === requesterId) return false;

    if (ban) {
      this.bannedNames.add(target.name.trim().toLowerCase());
    }

    this.io.to(target.id).emit('kicked', {
      reason: ban ? 'You were banned by the host.' : 'You were kicked by the host.',
    });
    const socket = this.io.sockets.sockets.get(target.id);
    if (socket) {
      socket.leave(this.id);
    }
    this.removePlayer(target.id);
    return true;
  }

  public voteKick(voterId: string, targetId: string): boolean {
    const voter = this.players.get(voterId);
    const target = this.players.get(targetId);
    if (!voter || !target || voterId === targetId || target.isHost) return false;

    if (!this.voteKicks.has(targetId)) {
      this.voteKicks.set(targetId, new Set());
    }
    const voters = this.voteKicks.get(targetId)!;
    voters.add(voterId);

    const needed = Math.max(2, Math.ceil((this.players.size - 1) / 2));
    this.broadcastSystemMessage(
      `${voter.name} voted to kick ${target.name} (${voters.size}/${needed}).`,
      'system'
    );

    if (voters.size >= needed) {
      this.io.to(target.id).emit('kicked', {
        reason: 'You were votekicked from the room.',
      });
      const socket = this.io.sockets.sockets.get(target.id);
      if (socket) {
        socket.leave(this.id);
      }
      this.removePlayer(target.id);
    }

    return true;
  }

  // ---- Messaging Helpers ----

  private broadcastChat(player: Player, text: string): void {
    const payload: ChatMessagePayload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerId: player.id,
      playerName: player.name,
      text,
      type: 'chat',
      timestamp: Date.now(),
    };
    this.io.to(this.id).emit('chat_message', payload);
  }

  private sendMessageToGuessedPlayers(sender: Player, text: string): void {
    const payload: ChatMessagePayload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerId: sender.id,
      playerName: `${sender.name} ✓`,
      text,
      type: 'correct',
      timestamp: Date.now(),
    };
    for (const p of this.players.values()) {
      if (p.hasGuessed || p.id === this.game.drawerId) {
        this.io.to(p.id).emit('chat_message', payload);
      }
    }
  }

  private broadcastSystemMessage(
    text: string,
    type: ChatMessagePayload['type']
  ): void {
    const payload: ChatMessagePayload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerId: 'system',
      playerName: 'System',
      text,
      type,
      timestamp: Date.now(),
    };
    this.io.to(this.id).emit('chat_message', payload);
  }

  private sendPrivateMessage(
    targetId: string,
    text: string,
    type: ChatMessagePayload['type']
  ): void {
    const payload: ChatMessagePayload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerId: 'system',
      playerName: 'Hint',
      text,
      type,
      timestamp: Date.now(),
    };
    this.io.to(targetId).emit('chat_message', payload);
  }

  // ---- State Snapshots ----

  public buildSnapshotFor(playerId: string, includeStrokes = false): GameStateSnapshot {
    const isDrawer = this.game.drawerId === playerId;
    const player = this.players.get(playerId);
    const canSeeWord =
      isDrawer ||
      this.game.phase === 'round_end' ||
      Boolean(player?.hasGuessed);

    const drawer = this.game.drawerId
      ? this.players.get(this.game.drawerId)
      : undefined;

    return {
      roomId: this.id,
      phase: this.game.phase,
      round: this.game.round,
      totalRounds: this.settings.rounds,
      turnIndex: this.game.turnIndex,
      totalTurnsInRound: Math.max(this.game.turnOrder.length, this.players.size),
      drawerId: this.game.drawerId,
      drawerName: drawer?.name ?? null,
      wordHint:
        this.game.phase === 'drawing'
          ? canSeeWord
            ? this.game.currentWord || ''
            : this.game.getWordHint(this.settings)
          : '',
      wordLength: this.game.currentWord ? this.game.currentWord.length : 0,
      timeLeft: this.game.timeLeft,
      drawTime: this.settings.drawTime,
      players: this.getPlayerList().map((p) => p.toDTO()),
      settings: this.settings,
      wordOptions:
        isDrawer && this.game.phase === 'selecting_word'
          ? this.game.wordOptions
          : undefined,
      word: canSeeWord ? this.game.currentWord : null,
      strokes: includeStrokes ? this.game.strokes : undefined,
    };
  }

  public broadcastGameState(): void {
    for (const player of this.players.values()) {
      this.io.to(player.id).emit('game_state', this.buildSnapshotFor(player.id));
    }
  }

  public toPublicSummary(): PublicRoomSummary {
    return {
      roomId: this.id,
      hostName: this.getHost()?.name || 'Host',
      playerCount: this.players.size,
      maxPlayers: this.settings.maxPlayers,
      rounds: this.settings.rounds,
      phase: this.game.phase,
      category: this.settings.category,
      wordMode: this.settings.wordMode,
    };
  }
}
