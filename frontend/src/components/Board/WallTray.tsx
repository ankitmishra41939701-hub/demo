import type { Orientation, Wall } from '@bullseye/shared';
import { useRef, useState, type PointerEvent, type RefObject } from 'react';
import { wallSlotAt } from './geometry';

/** On touch screens the wall floats this far above the finger, so it stays visible. */
const TOUCH_LIFT = 56;
const DRAG_THRESHOLD = 8;

interface Props {
  board: RefObject<SVGSVGElement | null>;
  disabled: boolean;
  active: Orientation | null;
  /** A wall was picked up, or selected by tapping (null puts it back). */
  onPick: (orientation: Orientation | null) => void;
  onDrag: (slot: Wall | null) => void;
}

interface Drag {
  orientation: Orientation;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

export function WallTray({ board, disabled, active, onPick, onDrag }: Props) {
  const drag = useRef<Drag | null>(null);
  /** Where to draw the floating wall while it is not over the board. */
  const [ghost, setGhost] = useState<{ x: number; y: number; orientation: Orientation } | null>(null);

  const down = (event: PointerEvent<HTMLButtonElement>, orientation: Orientation) => {
    if (disabled || drag.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { orientation, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false };
  };

  const move = (event: PointerEvent) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.moved) {
      if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < DRAG_THRESHOLD) return;
      current.moved = true;
      onPick(current.orientation);
    }
    const y = event.clientY - (event.pointerType === 'mouse' ? 0 : TOUCH_LIFT);
    const slot = board.current && wallSlotAt(board.current, event.clientX, y, current.orientation);
    onDrag(slot);
    setGhost(slot ? null : { x: event.clientX, y, orientation: current.orientation });
  };

  const end = (event: PointerEvent, cancelled: boolean) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    setGhost(null);
    if (!current.moved) {
      if (!cancelled) onPick(active === current.orientation ? null : current.orientation);
      return;
    }
    const y = event.clientY - (event.pointerType === 'mouse' ? 0 : TOUCH_LIFT);
    const onBoard = board.current && wallSlotAt(board.current, event.clientX, y, current.orientation);
    // Dropping off the board puts the wall back.
    if (cancelled || !onBoard) onPick(null);
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {(['horizontal', 'vertical'] as const).map((orientation) => (
          <button
            key={orientation}
            type="button"
            disabled={disabled}
            aria-pressed={active === orientation}
            className={`btn min-h-16 touch-none flex-col gap-1 border-2 select-none ${
              active === orientation ? 'border-gold bg-gold/15' : 'border-line bg-raised'
            } ${disabled ? '' : 'cursor-grab active:cursor-grabbing'}`}
            onPointerDown={(e) => down(e, orientation)}
            onPointerMove={move}
            onPointerUp={(e) => end(e, false)}
            onPointerCancel={(e) => end(e, true)}
            // Keyboard activation; pointer taps are handled above.
            onClick={(e) => e.detail === 0 && onPick(active === orientation ? null : orientation)}
            onContextMenu={(e) => e.preventDefault()}
            data-testid={`tray-${orientation}`}
          >
            <span className="grid h-7 w-12 place-items-center">
              <span className={`rounded-full bg-[#f6ead0] ${orientation === 'horizontal' ? 'h-2 w-12' : 'h-7 w-2'}`} />
            </span>
            <span className="text-xs capitalize">{orientation} wall</span>
          </button>
        ))}
      </div>
      {ghost && (
        <span
          aria-hidden="true"
          className={`pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f6ead0] shadow-lg ${
            ghost.orientation === 'horizontal' ? 'h-2.5 w-16' : 'h-16 w-2.5'
          }`}
          style={{ left: ghost.x, top: ghost.y }}
        />
      )}
    </>
  );
}
