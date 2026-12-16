import { BOARD_SIZE, WALL_GRID, type Orientation, type Position, type Wall } from '@bullseye/shared';

export const CELL = 100;
export const GAP = 16;
export const PITCH = CELL + GAP;
export const PAD = 16;

export const boardExtent = (cells: number) => cells * PITCH - GAP;

export const cellCenter = ({ row, col }: Position) => ({
  x: col * PITCH + CELL / 2,
  y: row * PITCH + CELL / 2,
});

export function wallRect({ row, col, orientation }: Wall) {
  const long = CELL * 2 + GAP;
  return orientation === 'horizontal'
    ? { x: col * PITCH, y: row * PITCH + CELL, width: long, height: GAP }
    : { x: col * PITCH + CELL, y: row * PITCH, width: GAP, height: long };
}

/**
 * The wall slot nearest to a screen point, or null when the point is well off
 * the board (which cancels a drag).
 */
export function wallSlotAt(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
  orientation: Orientation,
): Wall | null {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  const extent = boardExtent(BOARD_SIZE);
  const outside = (v: number) => v < -CELL / 2 || v > extent + CELL / 2;
  if (outside(point.x) || outside(point.y)) return null;
  const nearest = (v: number) =>
    Math.min(WALL_GRID - 1, Math.max(0, Math.round((v - CELL - GAP / 2) / PITCH)));
  return { row: nearest(point.y), col: nearest(point.x), orientation };
}
