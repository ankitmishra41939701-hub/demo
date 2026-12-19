import {
  MIN_PLAYERS, SEATS, applyAction, createGame, nextSeat,
  type GameAction, type GameState, type Seat,
} from '@bullseye/shared';
import { generateToken, tokensMatch } from '../utils/codes';
import { RoomManager, type Member, type Room } from './room-manager';

/** An error whose message is safe to show to a player. */
export class GameError extends Error {}

const fail = (message: string): never => {
  throw new GameError(message);
};

/**
 * Room rules, independent of Socket.IO. Callers identify a player by a seat
 * taken from their authenticated session, never from client input.
 */
export class RoomService {
  constructor(
    private readonly rooms: RoomManager,
    private readonly graceMs: number,
    /** Called when something changes on a timer rather than a request. */
    private readonly onTimedChange: (room: Room) => void = () => {},
  ) {}

  createRoom(name: string, socketId: string): { room: Room; member: Member } {
    const room = this.rooms.create() ?? fail('The server is full. Try again in a few minutes.');
    return { room, member: this.addMember(room, name, socketId) };
  }

  joinRoom(code: string, name: string, socketId: string): { room: Room; member: Member } {
    const room = this.requireRoom(code);
    if (room.game) fail('That match has already started.');
    if (room.members.size >= SEATS.length) fail('That room is full.');
    const lower = name.toLocaleLowerCase();
    if ([...room.members.values()].some((m) => m.name.toLocaleLowerCase() === lower)) {
      fail('Someone in that room already uses this name.');
    }
    return { room, member: this.addMember(room, name, socketId) };
  }

  reconnect(
    code: string,
    token: string,
    socketId: string,
  ): { room: Room; member: Member; replacedSocketId: string | null } {
    const room = this.requireRoom(code);
    const member =
      [...room.members.values()].find((m) => tokensMatch(m.token, token)) ??
      fail('Your seat in that room is no longer available.');
    const replacedSocketId = member.socketId !== socketId ? member.socketId : null;
    this.clearGrace(member);
    member.socketId = socketId;
    this.ensureConnectedHost(room);
    return { room, member, replacedSocketId };
  }

  setReady(room: Room, seat: Seat, ready: boolean): void {
    if (room.game) fail('The match has already started.');
    this.requireMember(room, seat).ready = ready;
  }

  /** Starts from the lobby, or starts a rematch after a finished game. */
  startGame(room: Room, seat: Seat): void {
    this.requireHost(room, seat);
    if (room.game?.status === 'playing') fail('The match is already running.');
    const members = [...room.members.values()];
    if (members.length < MIN_PLAYERS) fail('At least two players are needed to start.');
    if (members.some((m) => !m.socketId)) fail('Every player must be connected.');
    if (!room.game && members.some((m) => !m.ready)) fail('Every player must be ready.');
    room.matchCount += 1;
    room.processedActions.clear();
    room.game = createGame(room.matchCount, members.map((m) => m.seat));
  }

  /**
   * Host only. Allowed after a match, or during one when a player has been gone
   * longer than the grace period.
   */
  returnToLobby(room: Room, seat: Seat): void {
    this.requireHost(room, seat);
    if (!room.game) return;
    const abandoned = [...room.members.values()].filter((m) => m.gone);
    if (room.game.status === 'playing' && abandoned.length === 0) {
      fail('The match is still running.');
    }
    this.resetToLobby(room);
  }

  act(
    room: Room,
    seat: Seat,
    actionId: string,
    turnNumber: number,
    action: GameAction,
  ): { before: GameState; after: GameState } {
    const before = room.game ?? fail('There is no match running.');
    const key = `${seat}:${actionId}`;
    if (room.processedActions.has(key)) fail('That action was already received.');
    if (before.status !== 'playing') fail('The game is over.');
    if (turnNumber !== before.turnNumber) fail('The board has changed. Try again.');
    const result = applyAction(before, seat, action);
    if (!result.ok) return fail(result.error);
    room.processedActions.add(key);
    room.game = result.state;
    return { before, after: result.state };
  }

  /** Keeps the seat reserved. Returns false if that socket no longer owns it. */
  disconnect(room: Room, seat: Seat, socketId: string): boolean {
    const member = room.members.get(seat);
    if (!member || member.socketId !== socketId) return false;
    member.socketId = null;
    if (!room.game) member.ready = false;
    member.graceTimer = setTimeout(() => this.expireGrace(room, member), this.graceMs);
    member.graceTimer.unref();
    this.ensureConnectedHost(room);
    return true;
  }

  /** A deliberate exit: the seat is freed, which ends any match in progress. */
  leave(room: Room, seat: Seat): void {
    const member = this.requireMember(room, seat);
    this.clearGrace(member);
    room.members.delete(seat);
    if (room.members.size === 0) {
      this.rooms.delete(room.code);
      return;
    }
    if (room.game) this.resetToLobby(room);
    this.ensureConnectedHost(room);
  }

  private expireGrace(room: Room, member: Member): void {
    if (this.rooms.get(room.code) !== room || member.socketId) return;
    member.graceTimer = null;
    member.gone = true;
    const nobodyLeft = [...room.members.values()].every((m) => m.gone);
    if (nobodyLeft) {
      this.rooms.delete(room.code);
      return;
    }
    if (!room.game) {
      room.members.delete(member.seat);
      this.ensureConnectedHost(room);
    }
    this.onTimedChange(room);
  }

  private resetToLobby(room: Room): void {
    room.game = null;
    room.processedActions.clear();
    for (const member of [...room.members.values()]) {
      member.ready = false;
      if (member.gone) room.members.delete(member.seat);
    }
    this.ensureConnectedHost(room);
  }

  /** If the host is away, pass the role to the next connected seat clockwise. */
  private ensureConnectedHost(room: Room): void {
    if (room.members.get(room.hostSeat)?.socketId) return;
    let seat = room.hostSeat;
    for (let i = 0; i < SEATS.length; i++) {
      seat = nextSeat(seat);
      if (room.members.get(seat)?.socketId) {
        room.hostSeat = seat;
        return;
      }
    }
  }

  private addMember(room: Room, name: string, socketId: string): Member {
    const seat = SEATS.find((s) => !room.members.has(s))!;
    const member: Member = {
      seat,
      name,
      token: generateToken(),
      socketId,
      ready: false,
      gone: false,
      graceTimer: null,
    };
    room.members.set(seat, member);
    this.ensureConnectedHost(room);
    return member;
  }

  private clearGrace(member: Member): void {
    if (member.graceTimer) clearTimeout(member.graceTimer);
    member.graceTimer = null;
    member.gone = false;
  }

  private requireRoom(code: string): Room {
    return this.rooms.get(code) ?? fail('No room with that code. Check it and try again.');
  }

  private requireMember(room: Room, seat: Seat): Member {
    return room.members.get(seat) ?? fail('You are not in this room.');
  }

  private requireHost(room: Room, seat: Seat): void {
    if (room.hostSeat !== seat) fail('Only the host can do that.');
  }
}
