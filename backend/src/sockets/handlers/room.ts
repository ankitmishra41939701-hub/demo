import type { Joined, Session } from '@bullseye/shared';
import { toRoomView, type Member, type Room } from '../../rooms/room-manager';
import { GameError } from '../../rooms/room-service';
import { broadcastRoom } from '../broadcast';
import { parse, requireSession, respond, type Context, type GameSocket } from '../context';
import { schemas } from '../schemas';

const clientKey = (socket: GameSocket, trustProxy: number): string => {
  const forwarded = String(socket.handshake.headers['x-forwarded-for'] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  // Count from the right: earlier entries are supplied by the client.
  return (trustProxy > 0 && forwarded[forwarded.length - trustProxy]) || socket.handshake.address;
};

export function registerRoomHandlers(ctx: Context, socket: GameSocket, trustProxy: number): void {
  const { io, service } = ctx;

  const guardEntry = () => {
    if (!ctx.entryLimiter.take(clientKey(socket, trustProxy))) {
      throw new GameError('Too many attempts. Wait a few seconds and try again.');
    }
  };
  const guardFree = () => {
    const { roomCode, seat } = socket.data;
    const current = roomCode ? ctx.rooms.get(roomCode) : undefined;
    if (current && seat !== undefined && current.members.get(seat)?.socketId === socket.id) {
      throw new GameError('You are already in a room. Leave it first.');
    }
  };
  const bind = (room: Room, member: Member): Joined => {
    socket.data = { roomCode: room.code, seat: member.seat };
    void socket.join(room.code);
    const session: Session = {
      roomCode: room.code,
      token: member.token,
      seat: member.seat,
      name: member.name,
    };
    return { session, room: toRoomView(room) };
  };

  socket.on('room:create', (payload, ack) =>
    respond(ack, () => {
      guardEntry();
      guardFree();
      const { name } = parse(schemas.create, payload);
      const { room, member } = service.createRoom(name, socket.id);
      const joined = bind(room, member);
      socket.emit('room:created', joined.room);
      broadcastRoom(io, room);
      return joined;
    }),
  );

  socket.on('room:join', (payload, ack) =>
    respond(ack, () => {
      guardEntry();
      guardFree();
      const { name, code } = parse(schemas.join, payload);
      const { room, member } = service.joinRoom(code, name, socket.id);
      const joined = bind(room, member);
      socket.emit('room:joined', joined.room);
      socket.to(room.code).emit('player:joined', { seat: member.seat, name: member.name });
      broadcastRoom(io, room);
      return joined;
    }),
  );

  socket.on('player:reconnect', (payload, ack) =>
    respond(ack, () => {
      guardEntry();
      const { code, token } = parse(schemas.reconnect, payload);
      const { room, member, replacedSocketId } = service.reconnect(code, token, socket.id);
      if (replacedSocketId) {
        const old = io.sockets.sockets.get(replacedSocketId);
        if (old) {
          old.data = {};
          void old.leave(room.code);
          old.emit('session:replaced');
        }
      }
      const joined = bind(room, member);
      broadcastRoom(io, room);
      return joined;
    }),
  );

  socket.on('room:leave', (ack) =>
    respond(ack, () => {
      const { room, seat } = requireSession(ctx, socket);
      const { name } = room.members.get(seat)!;
      service.leave(room, seat);
      socket.data = {};
      void socket.leave(room.code);
      io.to(room.code).emit('player:left', { seat, name });
      broadcastRoom(io, room);
      return undefined;
    }),
  );

  socket.on('disconnect', () => {
    const { roomCode, seat } = socket.data;
    const room = roomCode ? ctx.rooms.get(roomCode) : undefined;
    if (!room || seat === undefined || !service.disconnect(room, seat, socket.id)) return;
    io.to(room.code).emit('player:disconnected', { seat, name: room.members.get(seat)!.name });
    broadcastRoom(io, room);
  });
}
