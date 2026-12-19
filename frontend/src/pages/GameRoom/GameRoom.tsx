import type { Orientation, Position, RoomView, Seat, Session, Wall } from '@bullseye/shared';
import { BookOpen, Check, Menu, RotateCw, Trophy, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Board } from '../../components/Board/Board';
import { WallTray } from '../../components/Board/WallTray';
import { Celebration } from '../../components/Celebration/Celebration';
import { PlayerCard } from '../../components/PlayerCard/PlayerCard';
import { LeaveButton } from '../../components/ui/LeaveButton';
import { MuteButton } from '../../components/ui/MuteButton';
import { TapButton } from '../../components/ui/TapButton';
import { request } from '../../sockets/connection';
import { useGameStore } from '../../store/useGameStore';
import { randomId } from '../../utils/browser';
import { SEAT_STYLE } from '../../utils/players';
import { isMuted, playTurnChime } from '../../utils/sound';
import { MoveHistory } from './MoveHistory';

/** The wall being positioned. It is discarded when the turn moves on. */
interface Draft {
  turn: number;
  orientation: Orientation;
  slot: { row: number; col: number } | null;
}

export function GameRoom({ room, session, onHowToPlay }: {
  room: RoomView;
  session: Session;
  onHowToPlay: () => void;
}) {
  const game = room.game!;
  const toast = useGameStore((s) => s.toast);
  const connected = useGameStore((s) => s.connected);
  const boardRef = useRef<SVGSVGElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dismissed, setDismissed] = useState<number | null>(null);

  const names: Partial<Record<Seat, string>> = Object.fromEntries(
    room.players.map((p) => [p.seat, p.name]),
  );
  const me = room.players.find((p) => p.seat === session.seat)!;
  const myPawn = game.pawns.find((p) => p.seat === session.seat)!;
  const myTurn = game.status === 'playing' && game.currentSeat === session.seat;
  const canAct = myTurn && connected && !sending;
  const placing = canAct && draft?.turn === game.turnNumber ? draft.orientation : null;
  const pending: Wall | null = placing && draft?.slot ? { ...draft.slot, orientation: placing } : null;
  const winner = room.players.find((p) => p.seat === game.winner);
  const absent = room.players.filter((p) => !p.connected);
  const current = names[game.currentSeat];

  useEffect(() => {
    if (!myTurn) return;
    playTurnChime();
    // A short buzz on phones that support it.
    if (!isMuted() && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60);
  }, [myTurn, game.turnNumber]);

  const run = async (event: 'game:move' | 'game:place-wall' | 'game:start' | 'game:return-to-lobby', payload?: object) => {
    setSending(true);
    const result = await request(event, payload);
    setSending(false);
    if (!result.ok) toast(result.error, 'error');
  };
  const turn = () => ({ actionId: randomId(), turnNumber: game.turnNumber });
  const move = (to: Position) => void run('game:move', { ...turn(), to });

  const pick = (orientation: Orientation | null) =>
    setDraft((old) =>
      orientation === null
        ? null
        : { turn: game.turnNumber, orientation, slot: old?.turn === game.turnNumber ? old.slot : null },
    );
  const position = (wall: Wall | null) =>
    setDraft(wall && { turn: game.turnNumber, orientation: wall.orientation, slot: { row: wall.row, col: wall.col } });
  const dragTo = (wall: Wall | null) =>
    setDraft((old) => old && { ...old, slot: wall && { row: wall.row, col: wall.col } });
  const rotate = () =>
    setDraft((old) => old && { ...old, orientation: old.orientation === 'horizontal' ? 'vertical' : 'horizontal' });
  const confirmWall = () => {
    if (!pending || !canAct) return;
    setDraft(null);
    void run('game:place-wall', { ...turn(), wall: pending });
  };

  const status = game.status === 'finished'
    ? winner ? `${winner.name} won the match` : 'The match is over'
    : myTurn ? 'Your turn' : `${current}'s turn`;

  const hint = !myTurn
    ? `Waiting for ${current}.`
    : pending
      ? 'Happy with it? Place it, or drag to adjust.'
      : placing
        ? 'Tap or slide on the board to position the wall.'
        : myPawn.wallsLeft === 0
          ? 'No walls left. Tap your pawn to move.'
          : 'Tap your pawn to move, or drag a wall onto the board.';

  return (
    <main className="game-layout">
      <header className="flex items-center gap-2 [grid-area:status]">
        <p
          className="min-w-0 flex-1 truncate rounded-xl border-2 bg-panel px-3 py-1.5 text-center font-display text-lg font-bold lg:py-2 lg:text-xl"
          style={{ borderColor: SEAT_STYLE[game.winner ?? game.currentSeat].color }}
          aria-live="polite"
          data-testid="turn-indicator"
        >
          {status}
        </p>
        <button type="button" className="btn-secondary px-3 lg:hidden" aria-label="Game menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
          <Menu size={20} />
        </button>
      </header>

      <aside className="grid grid-cols-4 gap-1.5 [grid-area:players] lg:grid-cols-1 lg:content-start lg:gap-3">
        {room.players.map((player) => (
          <PlayerCard key={player.seat} player={player} game={game} isMe={player.seat === session.seat} />
        ))}
      </aside>

      <section className="board-area">
        <div className="board-square">
          <Board
            ref={boardRef}
            game={game}
            mySeat={session.seat}
            names={names}
            canAct={canAct}
            placing={placing}
            pending={pending}
            onPending={position}
            onConfirmWall={confirmWall}
            onRotate={rotate}
            onMove={move}
            onHint={toast}
          />
        </div>
      </section>

      <div className="grid content-start gap-2 [grid-area:dock]">
        {absent.length > 0 && game.status === 'playing' && (
          <div className="panel p-2 text-center text-xs lg:text-sm" role="status">
            <p>Waiting for {absent.map((p) => p.name).join(', ')} to reconnect. Their seat is saved.</p>
            {me.isHost && absent.some((p) => p.gone) && (
              <button type="button" className="btn-secondary mt-2 w-full" onClick={() => void run('game:return-to-lobby')}>
                End match and return to lobby
              </button>
            )}
          </div>
        )}

        {game.status === 'playing' && (
          <div className="panel grid gap-2 p-2">
            {/* The tray stays mounted during a drag, which keeps the finger tracked. */}
            <WallTray
              board={boardRef}
              disabled={!canAct || myPawn.wallsLeft === 0}
              active={placing}
              onPick={pick}
              onDrag={dragTo}
            />
            {placing && (
              <div className="grid grid-cols-[auto_1fr_auto] gap-2">
                <TapButton className="btn-secondary px-3" onTap={rotate} aria-label="Rotate wall">
                  <RotateCw size={18} />
                </TapButton>
                <TapButton className="btn-primary" disabled={!pending} onTap={confirmWall}>
                  <Check size={18} /> Place wall
                </TapButton>
                <TapButton className="btn-secondary px-3" onTap={() => setDraft(null)} aria-label="Cancel wall">
                  <X size={18} />
                </TapButton>
              </div>
            )}
            <p className="text-center text-xs text-mist">{hint}</p>
          </div>
        )}

        {game.status === 'finished' && winner && (
          <button type="button" className="btn-primary" onClick={() => setDismissed(null)}>
            <Trophy size={18} /> Show result
          </button>
        )}
      </div>

      {/* A slide-up sheet on phones, a sidebar on wide screens. */}
      {menuOpen && <div className="fixed inset-0 z-20 bg-black/60 lg:hidden" onClick={() => setMenuOpen(false)} />}
      <aside className={`side-panel ${menuOpen ? 'grid' : 'hidden'}`}>
        <div className="flex items-center justify-between lg:hidden">
          <h2 className="font-display text-xl font-bold">Game menu</h2>
          <button type="button" className="btn-ghost px-3" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
            <X size={20} />
          </button>
        </div>
        <MoveHistory game={game} names={names} />
        <div className="flex flex-wrap items-center justify-center gap-1">
          <button type="button" className="btn-ghost" onClick={() => { setMenuOpen(false); onHowToPlay(); }}>
            <BookOpen size={18} /> Instructions
          </button>
          <MuteButton />
          <LeaveButton label="Exit game" warning="Ends the match for all. Press again" />
        </div>
        <p className="text-center text-xs text-mist">Room {room.code}</p>
      </aside>

      {winner && dismissed !== game.matchId && (
        <Celebration
          room={room}
          winner={winner}
          mySeat={session.seat}
          isHost={me.isHost}
          onPlayAgain={() => void run('game:start')}
          onLobby={() => void run('game:return-to-lobby')}
          onClose={() => setDismissed(game.matchId)}
        />
      )}
    </main>
  );
}
