import { MIN_PLAYERS, SEATS, type RoomView, type Session } from '@bullseye/shared';
import { BookOpen, Check, Copy, Crown, Play, Share2, WifiOff } from 'lucide-react';
import { LeaveButton } from '../../components/ui/LeaveButton';
import { Token } from '../../components/ui/Token';
import { request } from '../../sockets/connection';
import { useGameStore } from '../../store/useGameStore';
import { copyText } from '../../utils/browser';
import { SEAT_STYLE } from '../../utils/players';

export function GameLobby({ room, session, onHowToPlay }: {
  room: RoomView;
  session: Session;
  onHowToPlay: () => void;
}) {
  const toast = useGameStore((s) => s.toast);
  const me = room.players.find((p) => p.seat === session.seat);
  const readyCount = room.players.filter((p) => p.ready && p.connected).length;
  const canStart = readyCount >= MIN_PLAYERS && readyCount === room.players.length;
  const host = room.players.find((p) => p.isHost);

  const copy = async (text: string, what: string) =>
    toast((await copyText(text)) ? `${what} copied` : `Could not copy. The code is ${room.code}`);
  const invite = async () => {
    const url = `${location.origin}/?room=${room.code}`;
    // Phones get their native share sheet (WhatsApp, Messages and so on).
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Bullseye', text: `Join my Bullseye room ${room.code}`, url });
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
      }
    }
    await copy(url, 'Invitation link');
  };
  const send = async (event: 'player:ready' | 'game:start', payload?: object) => {
    const result = await request(event, payload);
    if (!result.ok) toast(result.error, 'error');
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-3 px-3 py-4 sm:gap-5 sm:px-4 sm:py-8">
      <section className="panel p-5 text-center">
        <p className="text-sm text-mist">Room code</p>
        <p className="font-display text-5xl font-extrabold tracking-widest text-gold" data-testid="room-code">{room.code}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-secondary" onClick={() => void copy(room.code, 'Room code')}>
            <Copy size={18} /> Copy room code
          </button>
          <button type="button" className="btn-secondary" onClick={() => void invite()}>
            <Share2 size={18} /> Share invite
          </button>
        </div>
      </section>

      <ul className="grid gap-2 sm:grid-cols-2 sm:gap-3">
        {SEATS.map((seat) => {
          const player = room.players.find((p) => p.seat === seat);
          const style = SEAT_STYLE[seat];
          return (
            <li
              key={seat}
              className={`panel flex items-center gap-3 p-3 sm:p-4 ${player ? '' : 'border-dashed opacity-60'}`}
              style={player ? { borderColor: style.color } : undefined}
              data-testid={`slot-${seat}`}
            >
              <Token seat={seat} size={46} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-lg font-semibold">
                  <span className="truncate">{player?.name ?? 'Waiting…'}</span>
                  {player?.isHost && <Crown size={16} className="shrink-0 text-gold" aria-label="Host" />}
                </p>
                <p className="text-xs text-mist">
                  Player {seat + 1}, {style.label}, {style.side.toLowerCase()}
                  {player?.seat === session.seat && ' (you)'}
                </p>
              </div>
              {player && (
                <span className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                  !player.connected ? 'bg-red-500/20 text-red-300' : player.ready ? 'bg-emerald-500/20 text-emerald-300' : 'bg-raised text-mist'
                }`}>
                  {!player.connected ? <><WifiOff size={12} /> Offline</> : player.ready ? <><Check size={12} /> Ready</> : 'Not ready'}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <section className="sticky bottom-0 -mx-3 grid gap-2 bg-ink/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:bg-transparent sm:p-0">
        <button
          type="button"
          className={me?.ready ? 'btn-secondary' : 'btn-primary'}
          onClick={() => void send('player:ready', { ready: !me?.ready })}
        >
          <Check size={18} /> {me?.ready ? 'Not ready after all' : "I'm ready"}
        </button>
        {me?.isHost ? (
          <button type="button" className="btn-primary" disabled={!canStart} onClick={() => void send('game:start')}>
            <Play size={18} /> Start game
          </button>
        ) : null}
        <p className="text-center text-sm text-mist">
          {canStart
            ? me?.isHost ? 'Everyone is ready.' : `Waiting for ${host?.name} to start.`
            : room.players.length < MIN_PLAYERS
              ? 'Waiting for at least one more player to join.'
              : `${readyCount} of ${room.players.length} players ready`}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-ghost" onClick={onHowToPlay}>
            <BookOpen size={18} /> How to play
          </button>
          <LeaveButton label="Leave room" warning="Press again to leave" />
        </div>
      </section>
    </main>
  );
}
