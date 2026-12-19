import {
  BOARD_SIZE, CENTER, WALL_ERROR_MESSAGES, WALL_GRID, legalMoves, samePosition, wallError,
  type GameState, type Orientation, type Position, type Seat, type Wall,
} from '@bullseye/shared';
import type { KeyboardEvent, PointerEvent, Ref } from 'react';
import { useState } from 'react';
import { SEAT_STYLE } from '../../utils/players';
import { TokenShape } from '../ui/Token';
import { BoardSurface } from './BoardSurface';
import { CELL, PITCH, boardExtent, cellCenter, wallRect, wallSlotAt } from './geometry';

interface Props {
  ref: Ref<SVGSVGElement>;
  game: GameState;
  mySeat: Seat;
  names: Partial<Record<Seat, string>>;
  canAct: boolean;
  /** Set while the player is positioning a wall. */
  placing: Orientation | null;
  pending: Wall | null;
  onPending: (wall: Wall | null) => void;
  onConfirmWall: () => void;
  onRotate: () => void;
  onMove: (to: Position) => void;
  onHint: (text: string) => void;
}

const clamp = (n: number) => Math.min(WALL_GRID - 1, Math.max(0, n));

export function Board(props: Props) {
  const { game, mySeat, names, canAct, placing, pending, onPending } = props;
  const [selected, setSelected] = useState<number | null>(null);
  const [hover, setHover] = useState<Wall | null>(null);

  // A selection only lasts for the turn it was made in.
  const isSelected = canAct && !placing && selected === game.turnNumber;
  const targets = isSelected ? legalMoves(game.pawns, game.walls, mySeat) : [];
  const preview = canAct ? (pending ?? (placing && hover ? { ...hover, orientation: placing } : null)) : null;
  const previewError = preview && wallError(game.pawns, game.walls, mySeat, preview);
  const extent = boardExtent(BOARD_SIZE);

  const slotAt = (event: PointerEvent<SVGRectElement>) =>
    placing && wallSlotAt(event.currentTarget.ownerSVGElement!, event.clientX, event.clientY, placing);

  const track = (event: PointerEvent<SVGRectElement>) => {
    const slot = slotAt(event);
    if (!slot) return;
    // A held finger or mouse button drags the preview; a free mouse only hovers.
    if (event.currentTarget.hasPointerCapture(event.pointerId)) onPending(slot);
    else if (event.pointerType === 'mouse') setHover(slot);
  };

  const clickCell = (cell: Position) => {
    if (!canAct) return props.onHint('Wait for your turn.');
    const mine = game.pawns.find((p) => p.seat === mySeat)!;
    if (samePosition(mine.position, cell)) {
      setSelected(isSelected ? null : game.turnNumber);
    } else if (!isSelected) {
      props.onHint('Tap your own pawn first to see your moves.');
    } else if (targets.some((t) => samePosition(t, cell))) {
      setSelected(null);
      props.onMove(cell);
    } else {
      props.onHint('You cannot move there.');
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!canAct || !placing) return;
    const base = pending ?? { row: 4, col: 4, orientation: placing };
    const shift: Record<string, [number, number]> = {
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    };
    const delta = shift[event.key];
    if (delta) {
      onPending({ row: clamp(base.row + delta[0]), col: clamp(base.col + delta[1]), orientation: placing });
    } else if (event.key === 'Enter') props.onConfirmWall();
    else if (event.key === 'r' || event.key === 'R') props.onRotate();
    else if (event.key === 'Escape') onPending(null);
    else return;
    event.preventDefault();
  };

  const lastWall = game.history.at(-1)?.type === 'wall' ? game.walls.length - 1 : -1;

  return (
    <BoardSurface
      ref={props.ref}
      cells={BOARD_SIZE}
      goal={CENTER}
      className={`block aspect-square size-full select-none rounded-2xl shadow-2xl shadow-black/40 outline-none focus-visible:ring-2 focus-visible:ring-gold ${
        placing ? 'touch-none' : 'touch-manipulation'
      }`}
      role="group"
      aria-label="Game board"
      tabIndex={0}
      onKeyDown={onKeyDown}
      data-testid="board"
    >
      {game.walls.map((wall, i) => (
        <rect
          key={`${wall.row}-${wall.col}`}
          {...wallRect(wall)}
          rx={8}
          fill="#f6ead0"
          stroke={SEAT_STYLE[wall.seat].color}
          strokeWidth={4}
          className={i === lastWall ? 'wall-new' : undefined}
          data-testid="wall"
        />
      ))}

      {Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => {
        const cell = { row: Math.floor(i / BOARD_SIZE), col: i % BOARD_SIZE };
        return (
          <rect
            key={i}
            x={cell.col * PITCH}
            y={cell.row * PITCH}
            width={CELL}
            height={CELL}
            fill="transparent"
            onClick={() => clickCell(cell)}
            data-testid={`cell-${cell.row}-${cell.col}`}
          />
        );
      })}

      {game.pawns.map((pawn) => {
        const { x, y } = cellCenter(pawn.position);
        const active = game.status === 'playing' && pawn.seat === game.currentSeat;
        const winner = game.winner === pawn.seat;
        return (
          <g
            key={pawn.seat}
            className="pawn pointer-events-none"
            style={{ transform: `translate(${x}px, ${y}px)` }}
            data-testid={`pawn-${pawn.seat}`}
            data-position={`${pawn.position.row},${pawn.position.col}`}
          >
            <title>{names[pawn.seat]}</title>
            {(active || winner) && (
              <circle r={48} fill="none" stroke={winner ? '#ffd34d' : SEAT_STYLE[pawn.seat].color} strokeWidth={8} className="turn-halo" />
            )}
            {isSelected && pawn.seat === mySeat && <circle r={48} fill="none" stroke="#fff" strokeWidth={7} />}
            <TokenShape seat={pawn.seat} />
          </g>
        );
      })}

      {targets.map((target) => {
        const { x, y } = cellCenter(target);
        return (
          <g
            key={`${target.row}-${target.col}`}
            role="button"
            tabIndex={0}
            aria-label={`Move to row ${target.row + 1}, column ${target.col + 1}`}
            className="cursor-pointer outline-none"
            onClick={() => clickCell(target)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && clickCell(target)}
            data-testid={`target-${target.row}-${target.col}`}
          >
            <rect x={x - CELL / 2} y={y - CELL / 2} width={CELL} height={CELL} rx={14} fill={SEAT_STYLE[mySeat].color} opacity={0.22} />
            <circle cx={x} cy={y} r={17} fill={SEAT_STYLE[mySeat].color} className="target-dot" />
          </g>
        );
      })}

      {preview && (
        <rect
          {...wallRect(preview)}
          rx={8}
          fill={previewError ? '#ff4d5e' : '#f6ead0'}
          stroke={previewError ? '#ffffff' : SEAT_STYLE[mySeat].color}
          strokeWidth={8}
          pointerEvents="none"
          data-testid="wall-preview"
          data-slot={`${preview.row},${preview.col},${preview.orientation}`}
        >
          {previewError && <title>{WALL_ERROR_MESSAGES[previewError]}</title>}
        </rect>
      )}

      {canAct && placing && (
        <rect
          width={extent}
          height={extent}
          fill="transparent"
          className="cursor-crosshair"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const slot = slotAt(e);
            if (slot) onPending(slot);
          }}
          onPointerMove={track}
          onPointerLeave={() => setHover(null)}
          data-testid="wall-layer"
        />
      )}
    </BoardSurface>
  );
}
