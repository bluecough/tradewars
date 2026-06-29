import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import { Universe } from './engine/Universe';
import { loadUniverse, saveUniverse } from './persistence';
import { startUniverseClock } from './engine/ticking';
import { OutputMode, Session, SessionTransport } from './session/Session';

const PORT = parseInt(process.env.PORT ?? '8080', 10);

const existingSave = loadUniverse();
const universe = new Universe(existingSave ?? undefined);
console.log(
  existingSave
    ? `[universe] loaded existing galaxy (${universe.sectors.length} sectors, ${universe.players.length} traders)`
    : `[universe] generated a new galaxy (${universe.sectors.length} sectors)`,
);

const stopClock = startUniverseClock(universe);

const app = express();
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/vendor/xterm', express.static(path.join(__dirname, '..', 'node_modules', '@xterm', 'xterm', 'lib')));
app.use('/vendor/xterm-css', express.static(path.join(__dirname, '..', 'node_modules', '@xterm', 'xterm', 'css')));
app.use(
  '/vendor/xterm-addon-fit',
  express.static(path.join(__dirname, '..', 'node_modules', '@xterm', 'addon-fit', 'lib')),
);

app.get('/healthz', (_req, res) => {
  res.json({ ok: true, players: universe.players.length, online: universe.onlineCount() });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws: WebSocket) => {
  const transport: SessionTransport = {
    sendOutput(text: string) {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'out', s: text }));
    },
    setMode(mode: OutputMode) {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'mode', m: mode }));
    },
    close() {
      ws.close();
    },
  };

  const session = new Session(universe, transport);
  session.start();

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg && msg.t === 'line' && typeof msg.v === 'string') {
        session.handleLine(msg.v);
      }
    } catch (err) {
      console.error('[ws] malformed message', err);
    }
  });

  ws.on('close', () => session.handleDisconnect());
  ws.on('error', (err) => console.error('[ws] socket error', err));
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\n[server] shutting down, saving universe...');
  stopClock();
  try {
    saveUniverse(universe.toSave());
  } catch (err) {
    console.error('[server] failed to save on shutdown', err);
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => {
  console.log(`TradeWars container listening on port ${PORT}`);
});
