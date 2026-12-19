import type { GameState, PlayerView, RoomView, Seat } from '@bullseye/shared';
import { generateRoomCode } from '../utils/codes';

export interface Member {
  seat: Seat;
  name: string;
  /** Secret that proves ownership of this seat. Never broadcast. */
  token: string;
  /** null while disconnected. */
  socketId: string | null;
  ready: boolean;
  /** Set once the reconnection grace period has run out. */
  gone: boolean;
  graceTimer: NodeJS.Timeout | null;
}

export interface Room {
  code: string;
  hostSeat: Seat;
  members: Map<Seat, Member>;
  game: GameState | null;
  matchCount: number;
  processedActions: Set<string>;
  version: number;
}

/** All active rooms, held in memory only. */
export class RoomManager {
  private rooms = new Map<string, Room>();

  constructor(private readonly maxRooms: number) {}

  create(): Room | null {
    if (this.rooms.size >= this.maxRooms) return null;
    let code = generateRoomCode();
    while (this.rooms.has(code)) code = generateRoomCode();
    const room: Room = {
      code,
      hostSeat: 0,
      members: new Map(),
      game: null,
      matchCount: 0,
      processedActions: new Set(),
      version: 0,
    };
    this.rooms.set(code, room);
    return room;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  delete(code: string): void {
    for (const member of this.rooms.get(code)?.members.values() ?? []) {
      if (member.graceTimer) clearTimeout(member.graceTimer);
    }
    this.rooms.delete(code);
  }

  clear(): void {
    for (const code of [...this.rooms.keys()]) this.delete(code);
  }

  get size(): number {
    return this.rooms.size;
  }
}

export function toRoomView(room: Room): RoomView {
  const players: PlayerView[] = [...room.members.values()]
    .sort((a, b) => a.seat - b.seat)
    .map((m) => ({
      seat: m.seat,
      name: m.name,
      connected: m.socketId !== null,
      ready: m.ready,
      isHost: m.seat === room.hostSeat,
      gone: m.gone,
    }));
  return {
    code: room.code,
    status: room.game ? room.game.status : 'lobby',
    players,
    game: room.game,
    version: room.version,
  };
}
