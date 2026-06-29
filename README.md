# TradeWars :: Container Edition

A modernized take on the classic BBS door game *TradeWars 2002*. Same core loop —
warp between sectors, trade commodities at ports, fight pirates and rival
traders, colonize planets, climb the leaderboard — but it ships as a single
Docker container and is played entirely in a web browser (no telnet client,
no terminal emulator required).

The galaxy is a shared, persistent, real-time multiplayer universe: every
connection drops into the same 200-sector map, NPCs and the economy keep
ticking whether you're online or not, and other players' actions (warping
in/out, attacks, broadcasts) show up live.

## Quick start

```bash
docker compose up --build
```

Then open **http://localhost:8080** in a browser. That's it — the terminal
UI (built on xterm.js) loads in the page and connects over WebSocket.

Game state is written to `./data/universe.json` on the host (mounted as a
volume), so `docker compose down && docker compose up` resumes the same
galaxy, players, and economy.

### Without Docker

```bash
npm install
npm run build
npm start
```

Requires Node 20+. Same `http://localhost:8080` URL.

## Playing

1. Open the page, you'll get a callsign prompt. Type `NEW` to register a
   trader, or enter an existing callsign to log back in.
2. You start at sector 1 (the StarDock, Federation-protected) with a
   Merchant Cruiser, 1,000 credits, and a full tank of turns.
3. Type `HELP` at any time for the full command list. Highlights:
   - `LOOK` — describe the current sector (warps, port, planets, ships)
   - `MOVE <sector>` — warp to an adjacent sector (costs turns)
   - `P` then `BUY`/`SELL <ore|organics|equipment> <qty>` — trade at a port
   - `ATTACK <player|pirate|federation>` — combat (disabled in the safe zone)
   - `SHIPYARD`, `BUYSHIP`, `BUYFIGHTERS`, `BUYSHIELDS`, `REPAIR` — StarDock
     upgrades (sector 1 only)
   - `CLAIM`, `DEPOSIT <qty> <planet>`, `COLLECT <planet>` — colonize planets
     and harvest their production
   - `RANK`, `WHO`, `SAY <msg>` — leaderboard, online list, subspace chat

Turns regenerate automatically over real time even while you're offline, so
there's no daily reset to wait for — just play whenever and the universe
will be there.

## Configuration

Environment variables (set in `docker-compose.yml` or your shell):

| Variable      | Default      | Purpose                                  |
|---------------|--------------|-------------------------------------------|
| `PORT`        | `8080`       | HTTP/WebSocket listen port                |
| `TW_DATA_DIR` | `/app/data`  | Where `universe.json` is read/written     |

To regenerate a fresh galaxy, stop the container and delete
`data/universe.json`.

## Architecture

```
src/
  types.ts            shared data model
  auth.ts              pbkdf2 password hashing
  persistence.ts        atomic JSON save/load
  galaxy/
    generate.ts          procedural sector graph, safe zone, beacons
    ports.ts              port classes & dynamic supply/demand pricing
    ships.ts               ship class table
  engine/
    Universe.ts            in-memory world state + session registry
    combat.ts                player/NPC combat resolution
    trade.ts                  port buy/sell
    stardock.ts                ship & equipment purchases
    planets.ts                  colonization & resource production
    npc.ts                       pirate/Federation spawn + AI ticking
    ticking.ts                    economy/NPC/autosave clock
  session/
    Session.ts               per-connection login + command state machine
    commands.ts                command parser/dispatcher
    render.ts                    ANSI screen rendering
    ansi.ts                       color/formatting helpers
  server.ts             Express + ws bootstrap, serves the web client
public/                client: xterm.js terminal page (index.html, app.js)
```

The server and browser speak a tiny JSON protocol over one WebSocket per
connection: `{t:'out', s:text}` / `{t:'mode', m:'normal'|'password'}` from
server to client, `{t:'line', v:text}` from client to server. The client does
local line-editing (backspace, password masking) and only sends complete
lines, so the server logic stays a simple line-oriented command processor —
the same shape as the original BBS door game, just over WebSocket instead of
a modem.

## Notes

- Up to 200 sectors are generated once per fresh galaxy (guaranteed
  connected, plus extra cross-links) with ports, planets, and flavor beacons
  scattered through them.
- Passwords are hashed with PBKDF2-SHA256 (100k iterations) — fine for a fun
  multiplayer game, not vetted for anything security-sensitive.
- There's no built-in TLS; put it behind a reverse proxy (nginx, Caddy,
  Traefik) if you expose it beyond localhost/LAN.
