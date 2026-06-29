"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const path_1 = __importDefault(require("path"));
const ws_1 = require("ws");
const Universe_1 = require("./engine/Universe");
const persistence_1 = require("./persistence");
const ticking_1 = require("./engine/ticking");
const Session_1 = require("./session/Session");
const PORT = parseInt(process.env.PORT ?? '8080', 10);
const existingSave = (0, persistence_1.loadUniverse)();
const universe = new Universe_1.Universe(existingSave ?? undefined);
console.log(existingSave
    ? `[universe] loaded existing galaxy (${universe.sectors.length} sectors, ${universe.players.length} traders)`
    : `[universe] generated a new galaxy (${universe.sectors.length} sectors)`);
const stopClock = (0, ticking_1.startUniverseClock)(universe);
const app = (0, express_1.default)();
app.use(express_1.default.static(path_1.default.join(__dirname, '..', 'public')));
app.use('/vendor/xterm', express_1.default.static(path_1.default.join(__dirname, '..', 'node_modules', '@xterm', 'xterm', 'lib')));
app.use('/vendor/xterm-css', express_1.default.static(path_1.default.join(__dirname, '..', 'node_modules', '@xterm', 'xterm', 'css')));
app.use('/vendor/xterm-addon-fit', express_1.default.static(path_1.default.join(__dirname, '..', 'node_modules', '@xterm', 'addon-fit', 'lib')));
app.get('/healthz', (_req, res) => {
    res.json({ ok: true, players: universe.players.length, online: universe.onlineCount() });
});
const server = http_1.default.createServer(app);
const wss = new ws_1.WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws) => {
    const transport = {
        sendOutput(text) {
            if (ws.readyState === ws_1.WebSocket.OPEN)
                ws.send(JSON.stringify({ t: 'out', s: text }));
        },
        setMode(mode) {
            if (ws.readyState === ws_1.WebSocket.OPEN)
                ws.send(JSON.stringify({ t: 'mode', m: mode }));
        },
        close() {
            ws.close();
        },
    };
    const session = new Session_1.Session(universe, transport);
    session.start();
    ws.on('message', (data) => {
        try {
            const msg = JSON.parse(data.toString());
            if (msg && msg.t === 'line' && typeof msg.v === 'string') {
                session.handleLine(msg.v);
            }
        }
        catch (err) {
            console.error('[ws] malformed message', err);
        }
    });
    ws.on('close', () => session.handleDisconnect());
    ws.on('error', (err) => console.error('[ws] socket error', err));
});
let shuttingDown = false;
function shutdown() {
    if (shuttingDown)
        return;
    shuttingDown = true;
    console.log('\n[server] shutting down, saving universe...');
    stopClock();
    try {
        (0, persistence_1.saveUniverse)(universe.toSave());
    }
    catch (err) {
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
