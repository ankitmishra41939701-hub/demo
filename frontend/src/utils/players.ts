import type { Seat } from '@bullseye/shared';

export type Shape = 'circle' | 'triangle' | 'square' | 'diamond';

export const SEAT_STYLE: Record<Seat, { color: string; label: string; shape: Shape; side: string }> = {
  0: { color: '#3ddc97', label: 'Green', shape: 'circle', side: 'Top' },
  1: { color: '#ff6b6b', label: 'Red', shape: 'triangle', side: 'Right' },
  2: { color: '#5aa9ff', label: 'Blue', shape: 'square', side: 'Bottom' },
  3: { color: '#ffc23d', label: 'Yellow', shape: 'diamond', side: 'Left' },
};
