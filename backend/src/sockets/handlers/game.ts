import type { AckFn, GameAction } from '@bullseye/shared';
import { toRoomView, type Room } from '../../rooms/room-manager';
import { GameError } from '../../rooms/room-service';
import { broadcastRoom } from '../broadcast';
import { parse, requireSession, respond, type Context, type GameSocket } from '../context';
import { schemas } from '../schemas';

export function registerGameHandlers(ctx: Context, socket: GameSocket): void {
  const { io, service } = ctx;

  const nameOf = (room: Room, seat: 0 | 1 | 2 | 3) => room.members.get(seat)?.name ?? '';

  const act = (
    ack: AckFn,
    read: () => { actionId: string; turnNumber: number; action: GameAction },
  ) =>
    respond(ack, () => {
      try {
        const { room, seat } = requireSession(ctx, socket);
        const { actionId, turnNumber, action } = read();
        const { before, after } = service.act(room, seat, actionId, turnNumber, action);
        broadcastRoom(io, room, 'game:state-updated');

        const target = io.to(room.code);
        for (const record of after.history.slice(before.history.length)) {
          if (record.type === 'skip') {
            target.emit('game:player-skipped', { seat: record.seat, name: nameOf(room, record.seat) });
          }
        }
        if (after.status === 'playing') {
          target.emit('game:turn-updated', {
            currentSeat: after.currentSeat,
            turnNumber: after.turnNumber,
          });
        } else {
          if (after.winner !== null) {
            target.emit('game:won', {
              matchId: after.matchId,
              seat: after.winner,
              name: nameOf(room, after.winner),
            });
          }
          target.emit('game:over', { matchId: after.matchId });
        }
        return undefined;
      } catch (error) {
        if (error instanceof GameError) {
          socket.emit('game:move-rejected', { reason: error.message });
        }
        throw error;
      }
    });

  socket.on('game:move', (payload, ack) =>
    act(ack, () => {
      const { actionId, turnNumber, to } = parse(schemas.move, payload);
      return { actionId, turnNumber, action: { type: 'move', to } };
    }),
  );

  socket.on('game:place-wall', (payload, ack) =>
    act(ack, () => {
      const { actionId, turnNumber, wall } = parse(schemas.wall, payload);
      return { actionId, turnNumber, action: { type: 'wall', wall } };
    }),
  );

  socket.on('player:ready', (payload, ack) =>
    respond(ack, () => {
      const { room, seat } = requireSession(ctx, socket);
      service.setReady(room, seat, parse(schemas.ready, payload).ready);
      broadcastRoom(io, room);
      return undefined;
    }),
  );

  socket.on('game:start', (ack) =>
    respond(ack, () => {
      const { room, seat } = requireSession(ctx, socket);
      service.startGame(room, seat);
      broadcastRoom(io, room, 'game:started');
      return undefined;
    }),
  );

  socket.on('game:return-to-lobby', (ack) =>
    respond(ack, () => {
      const { room, seat } = requireSession(ctx, socket);
      service.returnToLobby(room, seat);
      broadcastRoom(io, room);
      return undefined;
    }),
  );

  socket.on('game:request-state', (ack) =>
    respond(ack, () => toRoomView(requireSession(ctx, socket).room)),
  );
}
