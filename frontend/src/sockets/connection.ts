import type {
  Ack, ClientToServerEvents, Joined, ServerToClientEvents, Session,
} from '@bullseye/shared';
import { io, type Socket } from 'socket.io-client';
import { useGameStore } from '../store/useGameStore';
import { deviceStorage, tabStorage } from '../utils/storage';

const TAB_KEY = 'bullseye.session';
const LAST_KEY = 'bullseye.last';

const serverUrl: string =
  import.meta.env.VITE_SERVER_URL ??
  (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3001` : location.origin);

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(serverUrl, {
  autoConnect: false,
});

function read(value: string | null): Session | null {
  try {
    const parsed = JSON.parse(value ?? 'null') as Session | null;
    return parsed?.roomCode && parsed.token ? parsed : null;
  } catch {
    return null;
  }
}

/** A seat from an earlier visit, offered as "Rejoin" on the home screen. */
export const lastSession = (): Session | null => read(deviceStorage.get(LAST_KEY));

export function forgetSession(): void {
  const current = read(tabStorage.get(TAB_KEY));
  tabStorage.set(TAB_KEY, null);
  if (current && lastSession()?.token === current.token) deviceStorage.set(LAST_KEY, null);
}

export function forgetLastSession(): void {
  deviceStorage.set(LAST_KEY, null);
}

/** Sends a request and always resolves, even if the server never answers. */
export function request<T = undefined>(
  event: keyof ClientToServerEvents,
  payload?: object,
): Promise<Ack<T>> {
  return new Promise((resolve) => {
    if (!socket.connected) {
      resolve({ ok: false, error: 'Not connected yet. Try again in a moment.' });
      return;
    }
    const timer = setTimeout(
      () => resolve({ ok: false, error: 'The server did not respond.' }),
      8000,
    );
    const done = (result: Ack<T>) => {
      clearTimeout(timer);
      resolve(result);
    };
    const emit = socket.emit.bind(socket) as (...args: unknown[]) => void;
    if (payload) emit(event, payload, done);
    else emit(event, done);
  });
}

export async function enterRoom(
  event: 'room:create' | 'room:join' | 'player:reconnect',
  payload: object,
): Promise<Ack<Joined>> {
  const result = await request<Joined>(event, payload);
  if (result.ok) {
    const { session, room } = result.data;
    tabStorage.set(TAB_KEY, JSON.stringify(session));
    deviceStorage.set(LAST_KEY, JSON.stringify(session));
    useGameStore.getState().enter(session, room);
  }
  return result;
}

export async function leaveRoom(): Promise<void> {
  await request('room:leave');
  forgetSession();
  useGameStore.getState().exit();
}

let started = false;

export function startConnection(): void {
  if (started) return;
  started = true;
  const store = useGameStore.getState;

  socket.on('connect', async () => {
    useGameStore.setState({ connected: true });
    const saved = read(tabStorage.get(TAB_KEY));
    if (!saved) return;
    useGameStore.setState({ restoring: true });
    const result = await enterRoom('player:reconnect', {
      code: saved.roomCode,
      token: saved.token,
    });
    useGameStore.setState({ restoring: false });
    // A timeout or rate limit is temporary, so only drop the seat if it is gone.
    if (!result.ok && /no room|no longer/i.test(result.error)) {
      forgetSession();
      store().exit();
      store().toast(result.error, 'error');
    }
  });
  socket.on('disconnect', (reason) => {
    useGameStore.setState({ connected: false });
    if (reason === 'io server disconnect') socket.connect();
  });

  socket.on('room:updated', (room) => store().applyRoom(room));
  socket.on('game:started', (room) => store().applyRoom(room));
  socket.on('game:state-updated', (room) => store().applyRoom(room));
  socket.on('player:joined', ({ name }) => store().toast(`${name} joined the room`));
  socket.on('player:left', ({ name }) => store().toast(`${name} left the room`));
  socket.on('player:disconnected', ({ name }) => store().toast(`${name} lost connection`));
  socket.on('game:player-skipped', ({ name }) =>
    store().toast(`${name} had no legal action and was skipped`),
  );
  socket.on('server:error', ({ message }) => store().toast(message, 'error'));
  socket.on('session:replaced', () => {
    tabStorage.set(TAB_KEY, null);
    store().exit();
    store().toast('Your seat was opened in another tab.', 'error');
  });

  socket.connect();
}
