import { MAX_NAME_LENGTH, normalizeName, normalizeRoomCode, ROOM_CODE_PATTERN } from '@bullseye/shared';
import { BookOpen, DoorOpen, Plus, Undo2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { InstallButton } from '../../components/ui/InstallButton';
import { Logo } from '../../components/ui/Logo';
import { enterRoom, forgetLastSession, lastSession } from '../../sockets/connection';
import { useGameStore } from '../../store/useGameStore';
import { deviceStorage } from '../../utils/storage';

const invitedCode = () => {
  const raw = new URLSearchParams(location.search).get('room');
  return raw ? normalizeRoomCode(raw) : '';
};

export function Home({ onHowToPlay }: { onHowToPlay: () => void }) {
  const connected = useGameStore((s) => s.connected);
  const toast = useGameStore((s) => s.toast);
  const [name, setName] = useState(() => deviceStorage.get('bullseye.name') ?? '');
  const [code, setCode] = useState(invitedCode);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [previous, setPrevious] = useState(lastSession);
  const invited = invitedCode() !== '';

  const submit = async (action: 'room:create' | 'room:join') => {
    const clean = normalizeName(name);
    if (!clean) return setError('Enter a name of 1 to 20 characters.');
    const roomCode = normalizeRoomCode(code);
    if (action === 'room:join' && !ROOM_CODE_PATTERN.test(roomCode)) {
      return setError('Enter a room code like BULL-8K2P.');
    }
    setError('');
    setBusy(true);
    deviceStorage.set('bullseye.name', clean);
    const result = await enterRoom(action, { name: clean, code: roomCode });
    setBusy(false);
    if (!result.ok) setError(result.error);
  };

  const rejoin = async () => {
    if (!previous) return;
    const result = await enterRoom('player:reconnect', { code: previous.roomCode, token: previous.token });
    if (result.ok) return;
    toast(result.error, 'error');
    forgetLastSession();
    setPrevious(null);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(code.trim() ? 'room:join' : 'room:create');
  };

  const disabled = busy || !connected;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:gap-6">
      <header className="flex flex-col items-center text-center">
        <Logo size={92} />
        <h1 className="mt-2 font-display text-5xl font-extrabold sm:text-6xl tracking-tight">BULLSEYE</h1>
        <p className="mt-1 text-mist">Four friends. One centre. Race to it, or use walls to send everyone else the long way round.</p>
      </header>

      <InstallButton />

      <form className="panel grid gap-4 p-5" onSubmit={onSubmit} noValidate>
        <label className="grid gap-1.5 text-sm font-semibold">
          Enter your name
          <input className="field" value={name} maxLength={MAX_NAME_LENGTH} autoComplete="nickname" placeholder="Ankit" onChange={(e) => setName(e.target.value)} />
        </label>

        {!invited && (
          <button type="button" className="btn-primary" disabled={disabled} onClick={() => void submit('room:create')}>
            <Plus size={18} /> Create room
          </button>
        )}

        <label className="grid gap-1.5 text-sm font-semibold">
          {invited ? "You're invited to room" : 'Or join with a code'}
          <input className="field font-display tracking-widest uppercase" value={code} maxLength={12} autoCapitalize="characters" autoComplete="off" placeholder="BULL-8K2P" onChange={(e) => setCode(e.target.value)} />
        </label>
        <button type="button" className={invited ? 'btn-primary' : 'btn-secondary'} disabled={disabled} onClick={() => void submit('room:join')}>
          <DoorOpen size={18} /> Join room
        </button>

        {error && <p className="text-sm font-semibold text-red-300" role="alert">{error}</p>}
        {!connected && <p className="text-sm text-mist">Connecting to the game server… a sleeping server can take a minute to wake.</p>}
      </form>

      <div className="flex flex-wrap justify-center gap-2">
        {previous && (
          <button type="button" className="btn-secondary" disabled={disabled} onClick={() => void rejoin()}>
            <Undo2 size={18} /> Rejoin {previous.roomCode} as {previous.name}
          </button>
        )}
        <button type="button" className="btn-ghost" onClick={onHowToPlay}>
          <BookOpen size={18} /> How to play
        </button>
      </div>
    </main>
  );
}
