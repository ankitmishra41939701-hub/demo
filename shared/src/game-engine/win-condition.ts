import type { Position } from '../types';
import { CENTER, samePosition } from './board';

export const isWinningPosition = (position: Position): boolean => samePosition(position, CENTER);
