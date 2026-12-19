import type { GameState, Position, Seat, Wall } from './types';

export const ROOM_CODE_PATTERN = /^BULL-[A-HJ-NP-Z2-9]{4}$/;
export const MAX_NAME_LENGTH = 20;

/** Trims and collapses whitespace. Returns null when the name is not acceptable. */
export function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw
    .replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (name.length === 0 || [...name].length > MAX_NAME_LENGTH) return null;
  return name;
}

/** Accepts "bull-8k2p", "8K2P" and so on. */
export function normalizeRoomCode(raw: string): string {
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const suffix = compact.length > 4 && compact.startsWith('BULL') ? compact.slice(4) : compact;
  return `BULL-${suffix}`;
}

export interface PlayerView {
  seat: Seat;
  name: string;
  connected: boolean;
  ready: boolean;
  isHost: boolean;
  /** Disconnected for longer than the reconnection grace period. */
  gone: boolean;
}

export interface RoomView {
  code: string;
  status: 'lobby' | 'playing' | 'finished';
  players: PlayerView[];
  game: GameState | null;
  /** Grows with every broadcast, so stale snapshots can be ignored. */
  version: number;
}

export interface Session {
  roomCode: string;
  token: string;
  seat: Seat;
  name: string;
}

export type Ack<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
export type AckFn<T = undefined> = (result: Ack<T>) => void;

export interface Joined {
  session: Session;
  room: RoomView;
}

interface TurnAction {
  /** Unique per attempt, so a resent packet is never applied twice. */
  actionId: string;
  /** The turn the client believes it is acting on. */
  turnNumber: number;
}

export interface ClientToServerEvents {
  'room:create': (payload: { name: string }, ack: AckFn<Joined>) => void;
  'room:join': (payload: { name: string; code: string }, ack: AckFn<Joined>) => void;
  'player:reconnect': (payload: { code: string; token: string }, ack: AckFn<Joined>) => void;
  'room:leave': (ack: AckFn) => void;
  'player:ready': (payload: { ready: boolean }, ack: AckFn) => void;
  'game:start': (ack: AckFn) => void;
  'game:return-to-lobby': (ack: AckFn) => void;
  'game:move': (payload: TurnAction & { to: Position }, ack: AckFn) => void;
  'game:place-wall': (payload: TurnAction & { wall: Wall }, ack: AckFn) => void;
  'game:request-state': (ack: AckFn<RoomView>) => void;
}

export interface ServerToClientEvents {
  'room:created': (room: RoomView) => void;
  'room:joined': (room: RoomView) => void;
  'room:updated': (room: RoomView) => void;
  'player:joined': (info: { seat: Seat; name: string }) => void;
  'player:left': (info: { seat: Seat; name: string }) => void;
  'player:disconnected': (info: { seat: Seat; name: string }) => void;
  'game:started': (room: RoomView) => void;
  'game:state-updated': (room: RoomView) => void;
  'game:move-rejected': (info: { reason: string }) => void;
  'game:turn-updated': (info: { currentSeat: Seat; turnNumber: number }) => void;
  'game:player-skipped': (info: { seat: Seat; name: string }) => void;
  'game:won': (info: { matchId: number; seat: Seat; name: string }) => void;
  'game:over': (info: { matchId: number }) => void;
  'session:replaced': () => void;
  'server:error': (info: { message: string }) => void;
}
