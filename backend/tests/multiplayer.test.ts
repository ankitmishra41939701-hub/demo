import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type {
  Ack, ClientToServerEvents, Joined, RoomView, ServerToClientEvents,
} from '@bullseye/shared';
import { io as connect, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';
import { attachSockets } from '../src/sockets/socket';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let server: HttpServer;
let url: string;
let close: () => Promise<void>;
let clients: Client[] = [];

beforeEach(async () => {
  server = createServer();
  const { io } = attachSockets(server, { ...loadConfig({}), reconnectGraceMs: 150 });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
  close = () => new Promise<void>((resolve) => void io.close(() => resolve()));
});

afterEach(async () => {
  clients.forEach((c) => c.disconnect());
  clients = [];
  await close();
});

async function client(): Promise<Client> {
  const socket: Client = connect(url, { transports: ['websocket'], forceNew: true });
  clients.push(socket);
  await new Promise<void>((resolve) => socket.once('connect', resolve));
  return socket;
}

/** Emits an event and resolves with the acknowledgement. */
function send<T = undefined>(socket: Client, event: string, payload?: unknown): Promise<Ack<T>> {
  return new Promise((resolve) => {
    const emit = socket.emit.bind(socket) as (...args: unknown[]) => void;
    if (payload === undefined) emit(event, resolve);
    else emit(event, payload, resolve);
  });
}

async function data<T>(promise: Promise<Ack<T>>): Promise<T> {
  const result = await promise;
  if (!result.ok) throw new Error(result.error);
  return result.data;
}
const errorOf = async (promise: Promise<Ack<unknown>>) => {
  const result = await promise;
  return result.ok ? null : result.error;
};

const state = (socket: Client) => data(send<RoomView>(socket, 'game:request-state'));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function lobby(names = ['Ankit', 'Bela', 'Chen', 'Dev']) {
  const players: { socket: Client; joined: Joined }[] = [];
  let code = '';
  for (const name of names) {
    const socket = await client();
    const joined = await data(
      send<Joined>(socket, code ? 'room:join' : 'room:create', code ? { name, code } : { name }),
    );
    code = joined.session.roomCode;
    players.push({ socket, joined });
  }
  return { code, players, sockets: players.map((p) => p.socket) };
}

async function match() {
  const room = await lobby();
  for (const socket of room.sockets) await data(send(socket, 'player:ready', { ready: true }));
  await data(send(room.sockets[0]!, 'game:start'));
  return room;
}

let counter = 0;
const move = (socket: Client, turnNumber: number, row: number, col: number, actionId?: string) =>
  send(socket, 'game:move', {
    actionId: actionId ?? `action-${++counter}`,
    turnNumber,
    to: { row, col },
  });

/** Seat 0 walks straight to the centre; the others step back and forth. */
async function playToWin(sockets: Client[]) {
  const script: [number, number][] = [
    [1, 5], [5, 9], [9, 5], [5, 1],
    [2, 5], [5, 10], [10, 5], [5, 0],
    [3, 5], [5, 9], [9, 5], [5, 1],
    [4, 5], [5, 10], [10, 5], [5, 0],
    [5, 5],
  ];
  for (const [i, [row, col]] of script.entries()) {
    await data(move(sockets[i % 4]!, i + 1, row, col));
  }
}

describe('rooms', () => {
  it('seats four players with unique codes and rejects a fifth', async () => {
    const { code, players } = await lobby();
    expect(code).toMatch(/^BULL-[A-Z2-9]{4}$/);
    expect(players.map((p) => p.joined.session.seat)).toEqual([0, 1, 2, 3]);
    const fifth = await client();
    expect(await errorOf(send(fifth, 'room:join', { code, name: 'Eve' }))).toMatch(/full/);
  });

  it('rejects duplicate names, bad names, bad codes and double membership', async () => {
    const { code, sockets } = await lobby(['Ankit']);
    const other = await client();
    expect(await errorOf(send(other, 'room:join', { code, name: ' aNKIT ' }))).toMatch(/name/);
    expect(await errorOf(send(other, 'room:join', { code, name: '   ' }))).toMatch(/1 to 20/);
    expect(await errorOf(send(other, 'room:join', { code: 'nope', name: 'Z' }))).toMatch(/not valid/);
    expect(await errorOf(send(other, 'room:join', { code: 'BULL-ZZZZ', name: 'Z' }))).toMatch(/No room/);
    expect(await errorOf(send(sockets[0]!, 'room:create', { name: 'Again' }))).toMatch(/already/);
  });

  it('starts only for the host, with four ready players', async () => {
    const { sockets } = await lobby();
    expect(await errorOf(send(sockets[0]!, 'game:start'))).toMatch(/ready/);
    for (const socket of sockets) await data(send(socket, 'player:ready', { ready: true }));
    expect(await errorOf(send(sockets[1]!, 'game:start'))).toMatch(/host/);
    await data(send(sockets[0]!, 'game:start'));
    expect((await state(sockets[3]!)).status).toBe('playing');
  });

  it('starts with two or three ready players, but not with one', async () => {
    const solo = await lobby(['Ankit']);
    await data(send(solo.sockets[0]!, 'player:ready', { ready: true }));
    expect(await errorOf(send(solo.sockets[0]!, 'game:start'))).toMatch(/two players/);

    const trio = await lobby(['Ankit', 'Bela', 'Chen']);
    await data(send(trio.sockets[0]!, 'player:ready', { ready: true }));
    await data(send(trio.sockets[1]!, 'player:ready', { ready: true }));
    expect(await errorOf(send(trio.sockets[0]!, 'game:start'))).toMatch(/ready/);
    await data(send(trio.sockets[2]!, 'player:ready', { ready: true }));
    await data(send(trio.sockets[0]!, 'game:start'));
    const view = await state(trio.sockets[2]!);
    expect(view.game!.pawns.map((x) => x.seat)).toEqual([0, 1, 2]);
    const joiner = await client();
    expect(await errorOf(send(joiner, 'room:join', { code: trio.code, name: 'Late' }))).toMatch(/started/);
    await data(move(trio.sockets[0]!, 1, 1, 5));
    expect((await state(trio.sockets[1]!)).game!.currentSeat).toBe(1);
    await data(move(trio.sockets[1]!, 2, 5, 9));
    expect((await state(trio.sockets[1]!)).game!.currentSeat).toBe(2);
    await data(move(trio.sockets[2]!, 3, 9, 5));
    expect((await state(trio.sockets[1]!)).game!.currentSeat).toBe(0);
  });

  it('keeps rooms isolated', async () => {
    const first = await match();
    const second = await match();
    let leaked = 0;
    second.sockets[0]!.on('game:state-updated', () => leaked++);
    await data(move(first.sockets[0]!, 1, 1, 5));
    expect((await state(second.sockets[0]!)).game!.turnNumber).toBe(1);
    expect(leaked).toBe(0);
  });
});

describe('gameplay', () => {
  it('synchronises the same state to all four clients', async () => {
    const { sockets } = await match();
    const updates = sockets.map(
      (s) => new Promise<RoomView>((resolve) => s.once('game:state-updated', resolve)),
    );
    await data(move(sockets[0]!, 1, 1, 5));
    const views = await Promise.all(updates);
    expect(new Set(views.map((v) => JSON.stringify(v))).size).toBe(1);
  });

  it('refuses unauthorised, out-of-turn, stale, repeated and malformed actions', async () => {
    const { sockets } = await match();
    const outsider = await client();
    expect(await errorOf(move(outsider, 1, 1, 5))).toMatch(/not in an active room/);
    expect(await errorOf(move(sockets[1]!, 1, 5, 9))).toMatch(/not your turn/);
    expect(await errorOf(move(sockets[0]!, 7, 1, 5))).toMatch(/changed/);
    expect(await errorOf(send(sockets[0]!, 'game:move', { seat: 1 }))).toMatch(/not valid/);
    await data(move(sockets[0]!, 1, 1, 5, 'same-id-123'));
    expect(await errorOf(move(sockets[0]!, 1, 1, 5, 'same-id-123'))).toMatch(/already/);
  });

  it('applies only one of two simultaneous actions', async () => {
    const { sockets } = await match();
    const results = await Promise.all([move(sockets[0]!, 1, 1, 5), move(sockets[0]!, 1, 0, 4)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await state(sockets[0]!)).game!.history).toHaveLength(1);
  });

  it('announces one winner to everyone, stops the game and allows a clean rematch', async () => {
    const { code, sockets } = await match();
    const wins = sockets.map(() => [] as string[]);
    sockets.forEach((s, i) => s.on('game:won', (w) => wins[i]!.push(w.name)));
    await playToWin(sockets);
    await state(sockets[3]!);
    await wait(30);
    expect(wins).toEqual([['Ankit'], ['Ankit'], ['Ankit'], ['Ankit']]);
    expect(await errorOf(move(sockets[1]!, 18, 5, 9))).toMatch(/over/);

    expect(await errorOf(send(sockets[1]!, 'game:start'))).toMatch(/host/);
    await data(send(sockets[0]!, 'game:start'));
    const view = await state(sockets[2]!);
    expect(view.code).toBe(code);
    expect(view.players.map((p) => p.name)).toEqual(['Ankit', 'Bela', 'Chen', 'Dev']);
    expect(view.game).toMatchObject({
      matchId: 2, turnNumber: 1, currentSeat: 0, winner: null, history: [], walls: [],
    });
    expect(view.game!.pawns.every((p) => p.wallsLeft === 10)).toBe(true);
  });
});

describe('disconnection', () => {
  it('reserves the seat, moves the host role and restores the game on reconnect', async () => {
    const { code, players, sockets } = await match();
    await data(move(sockets[0]!, 1, 1, 5));
    sockets[0]!.disconnect();
    await wait(40);
    let view = await state(sockets[1]!);
    expect(view.players[0]).toMatchObject({ name: 'Ankit', connected: false, isHost: false });
    expect(view.players[1]).toMatchObject({ isHost: true });

    const back = await client();
    const { token } = players[0]!.joined.session;
    const rejoined = await data(send<Joined>(back, 'player:reconnect', { code, token }));
    expect(rejoined.session.seat).toBe(0);
    expect(rejoined.room.game!.pawns[0]!.position).toEqual({ row: 1, col: 5 });
    view = await state(back);
    expect(view.players).toHaveLength(4);
  });

  it('rejects a forged token and replaces an older connection for the same seat', async () => {
    const { code, players, sockets } = await lobby();
    const intruder = await client();
    expect(
      await errorOf(send(intruder, 'player:reconnect', { code, token: 'x'.repeat(43) })),
    ).toMatch(/no longer available/);
    const replaced = new Promise<void>((resolve) => sockets[2]!.once('session:replaced', resolve));
    const second = await client();
    await data(send(second, 'player:reconnect', { code, token: players[2]!.joined.session.token }));
    await replaced;
    expect(await errorOf(send(sockets[2]!, 'player:ready', { ready: true }))).toMatch(/not in/);
  });

  it('frees a lobby seat after the grace period', async () => {
    const { sockets } = await lobby();
    sockets[3]!.disconnect();
    await wait(300);
    expect((await state(sockets[0]!)).players).toHaveLength(3);
  });

  it('keeps a match seat after the grace period until the host ends the match', async () => {
    const { sockets } = await match();
    expect(await errorOf(send(sockets[0]!, 'game:return-to-lobby'))).toMatch(/still running/);
    sockets[3]!.disconnect();
    await wait(300);
    expect((await state(sockets[0]!)).players).toHaveLength(4);
    await data(send(sockets[0]!, 'game:return-to-lobby'));
    const view = await state(sockets[0]!);
    expect(view.status).toBe('lobby');
    expect(view.players).toHaveLength(3);
  });

  it('returns everyone to the lobby when a player leaves a match', async () => {
    const { sockets } = await match();
    await data(send(sockets[2]!, 'room:leave'));
    const view = await state(sockets[0]!);
    expect(view.status).toBe('lobby');
    expect(view.players.map((p) => p.seat)).toEqual([0, 1, 3]);
  });
});
