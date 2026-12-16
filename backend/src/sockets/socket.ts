import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { Config } from '../config';
import { isOriginAllowed } from '../middleware/origin';
import { RateLimiter } from '../middleware/rate-limit';
import { RoomManager } from '../rooms/room-manager';
import { RoomService } from '../rooms/room-service';
import { broadcastRoom } from './broadcast';
import type { Context, GameServer } from './context';
import { registerGameHandlers } from './handlers/game';
import { registerRoomHandlers } from './handlers/room';

export function attachSockets(httpServer: HttpServer, config: Config): Context {
  const io: GameServer = new Server(httpServer, {
    maxHttpBufferSize: 4096,
    serveClient: false,
    cors: {
      origin: (origin, callback) =>
        callback(null, isOriginAllowed(config, origin, undefined)),
    },
    // CORS headers do not stop WebSocket upgrades, so check the origin here too.
    allowRequest: (req, callback) =>
      callback(null, isOriginAllowed(config, req.headers.origin, req.headers.host)),
  });

  const rooms = new RoomManager(config.maxRooms);
  const service = new RoomService(rooms, config.reconnectGraceMs, (room) => broadcastRoom(io, room));
  const entryLimiter = new RateLimiter(20, 0.5);
  const eventLimiter = new RateLimiter(30, 10);
  const ctx: Context = { io, rooms, service, entryLimiter };

  io.on('connection', (socket) => {
    socket.use((packet, next) => {
      if (eventLimiter.take(socket.id)) return next();
      const ack = packet[packet.length - 1];
      if (typeof ack === 'function') ack({ ok: false, error: 'You are doing that too fast.' });
      socket.emit('server:error', { message: 'You are doing that too fast.' });
    });
    socket.on('error', (error) => console.error('Socket error', error));
    socket.on('disconnect', () => eventLimiter.forget(socket.id));
    registerRoomHandlers(ctx, socket, config.trustProxy);
    registerGameHandlers(ctx, socket);
  });

  const pruning = setInterval(() => entryLimiter.prune(), 60_000);
  pruning.unref();
  httpServer.on('close', () => {
    clearInterval(pruning);
    rooms.clear();
  });

  return ctx;
}
