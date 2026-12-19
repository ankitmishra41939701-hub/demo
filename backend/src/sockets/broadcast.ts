import { toRoomView, type Room } from '../rooms/room-manager';
import type { GameServer } from './context';

/** Sends the authoritative snapshot to everyone in one room, and nobody else. */
export function broadcastRoom(
  io: GameServer,
  room: Room,
  event: 'room:updated' | 'game:started' | 'game:state-updated' = 'room:updated',
): void {
  room.version += 1;
  io.to(room.code).emit(event, toRoomView(room));
}
