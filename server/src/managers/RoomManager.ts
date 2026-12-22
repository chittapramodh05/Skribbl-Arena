import { Server } from 'socket.io';
import { PublicRoomSummary, RoomSettings } from '../types';
import { WordService } from '../services/WordService';
import { Room } from '../models/Room';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class RoomManager {
  private readonly rooms: Map<string, Room> = new Map();
  private readonly socketToRoom: Map<string, string> = new Map();
  private readonly io: Server;
  private readonly wordService: WordService;

  constructor(io: Server, wordService: WordService) {
    this.io = io;
    this.wordService = wordService;
  }

  public generateRoomId(): string {
    let code = '';
    do {
      code = Array.from({ length: 6 }, () =>
        ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)]
      ).join('');
    } while (this.rooms.has(code));
    return code;
  }

  public createRoom(settings?: Partial<RoomSettings>): Room {
    const id = this.generateRoomId();
    const room = new Room(id, this.io, this.wordService, settings);
    this.rooms.set(id, room);
    return room;
  }

  public getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId.trim().toUpperCase());
  }

  public getRoomForSocket(socketId: string): Room | undefined {
    const roomId = this.socketToRoom.get(socketId);
    return roomId ? this.rooms.get(roomId) : undefined;
  }

  public registerSocket(socketId: string, roomId: string): void {
    this.socketToRoom.set(socketId, roomId);
  }

  public unregisterSocket(socketId: string): void {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(roomId);
    if (!room) return;

    room.removePlayer(socketId);
    if (room.players.size === 0) {
      room.game.destroy();
      this.rooms.delete(roomId);
    }
  }

  public listPublicRooms(): PublicRoomSummary[] {
    return Array.from(this.rooms.values())
      .filter((r) => r.settings.isPublic && r.players.size > 0 && r.players.size < r.settings.maxPlayers)
      .map((r) => r.toPublicSummary());
  }

  public getStats(): { activeRooms: number; activePlayers: number } {
    let activePlayers = 0;
    for (const room of this.rooms.values()) {
      activePlayers += room.players.size;
    }
    return { activeRooms: this.rooms.size, activePlayers };
  }
}
