import type { ClientToServerEvents, Seat, ServerToClientEvents } from '@bullseye/shared';
import type { Server, Socket } from 'socket.io';
import { RateLimiter } from '../middleware/rate-limit';
import type { Room, RoomManager } from '../rooms/room-manager';
import { GameError, type RoomService } from '../rooms/room-service';

/** Server-side identity of a socket. Set only by create, join and reconnect. */
export interface SocketData {
  roomCode?: string;
  seat?: Seat;
}

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, object, SocketData>;
export type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, SocketData>;

export interface Context {
  io: GameServer;
  rooms: RoomManager;
  service: RoomService;
  /** Limits room creation and code guessing per client address. */
  entryLimiter: RateLimiter;
}

type Reply = (result: { ok: true; data: unknown } | { ok: false; error: string }) => void;

/** Runs a handler and turns any failure into a safe acknowledgement. */
export function respond(ack: unknown, handler: () => unknown): void {
  const reply: Reply = typeof ack === 'function' ? (ack as Reply) : () => {};
  try {
    reply({ ok: true, data: handler() });
  } catch (error) {
    if (error instanceof GameError) return reply({ ok: false, error: error.message });
    console.error('Unexpected socket error', error);
    reply({ ok: false, error: 'Something went wrong. Please try again.' });
  }
}

export function parse<T>(
  schema: { safeParse(input: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string; code?: string }[] } } },
  input: unknown,
): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const issue = result.error.issues.find((i) => i.code === 'custom' || i.code === 'invalid_format');
  throw new GameError(issue?.message ?? 'That request was not valid.');
}

/** Who is this socket? Also checks that it still owns the seat. */
export function requireSession(ctx: Context, socket: GameSocket): { room: Room; seat: Seat } {
  const { roomCode, seat } = socket.data;
  const room = roomCode ? ctx.rooms.get(roomCode) : undefined;
  if (!room || seat === undefined || room.members.get(seat)?.socketId !== socket.id) {
    throw new GameError('You are not in an active room.');
  }
  return { room, seat };
}
