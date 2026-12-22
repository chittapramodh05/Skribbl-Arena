import { Socket } from 'socket.io';
import {
  DrawMovePayload,
  DrawStartPayload,
  PlayerAvatar,
  RoomSettings,
} from '../types';
import { RoomManager } from '../managers/RoomManager';

export class MessageHandler {
  private readonly roomManager: RoomManager;

  constructor(roomManager: RoomManager) {
    this.roomManager = roomManager;
  }

  public register(socket: Socket): void {
    // ---- Room & Lobby ----

    socket.on('get_public_rooms', (callback?: (rooms: unknown[]) => void) => {
      const rooms = this.roomManager.listPublicRooms();
      if (typeof callback === 'function') {
        callback(rooms);
      } else {
        socket.emit('public_rooms', rooms);
      }
    });

    socket.on(
      'create_room',
      (
        payload: {
          hostName?: string;
          avatar?: PlayerAvatar;
          settings?: Partial<RoomSettings>;
        },
        callback?: (res: { ok: boolean; roomId?: string; error?: string }) => void
      ) => {
        const name = (payload?.hostName || '').trim();
        if (!name) {
          callback?.({ ok: false, error: 'Please enter your name.' });
          return;
        }

        // Leave any previous room cleanly
        this.leaveCurrentRoom(socket);

        const room = this.roomManager.createRoom(payload?.settings);
        const result = room.addPlayer(socket.id, name, payload?.avatar);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }

        socket.join(room.id);
        this.roomManager.registerSocket(socket.id, room.id);

        const snapshot = room.buildSnapshotFor(socket.id, true);
        socket.emit('game_state', snapshot);
        callback?.({ ok: true, roomId: room.id });
      }
    );

    socket.on(
      'join_room',
      (
        payload: {
          roomId?: string;
          playerName?: string;
          avatar?: PlayerAvatar;
        },
        callback?: (res: { ok: boolean; roomId?: string; error?: string }) => void
      ) => {
        const roomId = (payload?.roomId || '').trim().toUpperCase();
        const name = (payload?.playerName || '').trim();

        if (!name) {
          callback?.({ ok: false, error: 'Please enter your name.' });
          return;
        }
        if (!roomId) {
          callback?.({ ok: false, error: 'Please enter a valid room code.' });
          return;
        }

        const room = this.roomManager.getRoom(roomId);
        if (!room) {
          callback?.({ ok: false, error: `Room "${roomId}" not found.` });
          return;
        }

        this.leaveCurrentRoom(socket);

        const result = room.addPlayer(socket.id, name, payload?.avatar);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }

        socket.join(room.id);
        this.roomManager.registerSocket(socket.id, room.id);

        // Include full stroke history so late joiners see the live drawing
        const snapshot = room.buildSnapshotFor(socket.id, true);
        socket.emit('game_state', snapshot);
        room.broadcastGameState();
        callback?.({ ok: true, roomId: room.id });
      }
    );

    socket.on('leave_room', () => {
      this.leaveCurrentRoom(socket);
    });

    socket.on('update_settings', (settings: Partial<RoomSettings>) => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      room?.updateSettings(socket.id, settings);
    });

    socket.on('player_ready', () => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      room?.toggleReady(socket.id);
    });

    socket.on(
      'start_game',
      (callback?: (res: { ok: boolean; error?: string }) => void) => {
        const room = this.roomManager.getRoomForSocket(socket.id);
        if (!room) {
          callback?.({ ok: false, error: 'Not in a room.' });
          return;
        }
        const res = room.startGame(socket.id);
        if (!res.ok) {
          socket.emit('error_message', { message: res.error });
        }
        callback?.(res);
      }
    );

    socket.on('play_again', () => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      room?.returnToLobby(socket.id);
    });

    // ---- Game Flow ----

    socket.on('word_chosen', (payload: { word?: string }) => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      if (!room || !payload?.word) return;
      room.chooseWord(socket.id, payload.word);
    });

    // ---- Drawing ----

    socket.on('draw_start', (payload: DrawStartPayload) => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      if (!room || !payload) return;
      room.handleDrawStart(socket.id, payload);
    });

    socket.on('draw_move', (payload: DrawMovePayload) => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      if (!room || !payload) return;
      room.handleDrawMove(socket.id, payload);
    });

    socket.on('draw_end', () => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      room?.handleDrawEnd(socket.id);
    });

    socket.on('canvas_clear', () => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      room?.handleCanvasClear(socket.id);
    });

    socket.on('draw_undo', () => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      room?.handleDrawUndo(socket.id);
    });

    // ---- Chat & Guessing ----

    socket.on('guess', (payload: { text?: string }) => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      if (!room || typeof payload?.text !== 'string') return;
      room.handleGuessOrChat(socket.id, payload.text);
    });

    socket.on('chat', (payload: { text?: string }) => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      if (!room || typeof payload?.text !== 'string') return;
      room.handleGuessOrChat(socket.id, payload.text);
    });

    // ---- Moderation ----

    socket.on('kick_player', (payload: { targetId?: string; ban?: boolean }) => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      if (!room || !payload?.targetId) return;
      room.kickPlayer(socket.id, payload.targetId, Boolean(payload.ban));
    });

    socket.on('votekick', (payload: { targetId?: string }) => {
      const room = this.roomManager.getRoomForSocket(socket.id);
      if (!room || !payload?.targetId) return;
      room.voteKick(socket.id, payload.targetId);
    });

    // ---- Disconnect ----

    socket.on('disconnect', () => {
      this.roomManager.unregisterSocket(socket.id);
    });
  }

  private leaveCurrentRoom(socket: Socket): void {
    const existing = this.roomManager.getRoomForSocket(socket.id);
    if (existing) {
      socket.leave(existing.id);
      this.roomManager.unregisterSocket(socket.id);
    }
  }
}
