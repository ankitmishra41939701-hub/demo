import { createServer } from 'node:http';
import { createApp } from './app';
import { loadConfig } from './config';
import { attachSockets } from './sockets/socket';

try {
  process.loadEnvFile(); // optional backend/.env
} catch {
  // No .env file: rely on the real environment.
}

const config = loadConfig();
const httpServer = createServer(createApp(config));
const { io } = attachSockets(httpServer, config);

httpServer.listen(config.port, () => {
  console.log(`Bullseye server listening on port ${config.port}`);
});

let closing = false;
function shutdown(signal: string): void {
  if (closing) return;
  closing = true;
  console.log(`${signal} received, shutting down`);
  io.emit('server:error', { message: 'The server is restarting. Active games will be cleared.' });
  io.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
