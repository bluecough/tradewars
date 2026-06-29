// Autonomous smoke-test: registers, wanders the galaxy parsing real server
// output, buys a commodity at the first willing port, sells it at a *later*
// port that wants it (ports are one-way: a port that sells you ore won't
// also buy ore back), fights the first pirate it finds, and reports a
// summary. Validates the full stack end-to-end.
//
// Each server reply can arrive as more than one WebSocket frame (a content
// frame plus a separate status-line/prompt frame, and the login handshake's
// final step emits three). Rather than reacting to every individual frame
// (which queues blind/premature commands and desyncs the bot from the real
// game state), this client buffers incoming frames and only reacts once the
// stream has been quiet for SETTLE_MS -- i.e. once the server has fully
// finished responding to the last command.
const WebSocket = require('ws');

const url = process.argv[2] || 'ws://localhost:8099/ws';
const name = 'Probe' + Math.floor(Math.random() * 100000);
const ws = new WebSocket(url);

function stripAnsi(s) {
  return s.replace(/\x1b\[[0-9;]*m/g, '');
}

const COMMODITY_CODE = { 'Fuel Ore': 'ore', Organics: 'organics', Equipment: 'equipment' };

let stage = 'register1';
let tradeMode = 'seeking'; // seeking -> evaluating_buy -> holding -> evaluating_sell -> done
let heldCommodity = null;
let triedBuy = false;
let triedSell = false;
let triedAttack = false;
let triedPlanet = false;
let currentWarps = [];
let hops = 0;
let quitSent = false;
const MAX_HOPS = 80;
const SETTLE_MS = 150;

function send(line) {
  if (quitSent) return;
  console.log(`>> ${line}`);
  if (line === 'quit') quitSent = true;
  ws.send(JSON.stringify({ t: 'line', v: line }));
}

ws.on('open', () => console.log('[connected]'));

let buffer = '';
let settleTimer = null;

ws.on('message', (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.t !== 'out') return;
  const text = stripAnsi(msg.s);
  process.stdout.write(text);
  buffer += text;
  if (settleTimer) clearTimeout(settleTimer);
  settleTimer = setTimeout(onSettle, SETTLE_MS);
});

function onSettle() {
  settleTimer = null;
  const text = buffer;
  buffer = '';
  if (quitSent) return;

  const warpsMatch = text.match(/Warps to sector\(s\): ([\d, ]+)/);
  if (warpsMatch) {
    currentWarps = warpsMatch[1]
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n));
  }

  react(text);
}

function react(text) {
  if (stage === 'register1') {
    stage = 'register2';
    return send('NEW');
  }
  if (stage === 'register2') {
    stage = 'register3';
    return send(name);
  }
  if (stage === 'register3') {
    stage = 'register4';
    return send('test1234');
  }
  if (stage === 'register4') {
    stage = 'playing';
    return send('test1234');
  }
  if (stage !== 'playing') return;
  handlePlaying(text);
}

function handlePlaying(text) {
  if (tradeMode === 'evaluating_buy') {
    tradeMode = 'seeking';
    const sellLine = text.match(/(Fuel Ore|Organics|Equipment)\s+SELLS to you\s+price:\s*(\d+)/);
    if (sellLine) {
      heldCommodity = sellLine[1];
      tradeMode = 'awaiting_buy_result';
      return send(`buy ${COMMODITY_CODE[heldCommodity]} 3`);
    }
    return finishUpOrContinue();
  }

  if (tradeMode === 'awaiting_buy_result') {
    if (/Purchased \d+/.test(text)) {
      triedBuy = true;
      tradeMode = 'holding';
    } else {
      heldCommodity = null;
      tradeMode = 'seeking';
    }
    return finishUpOrContinue();
  }

  if (tradeMode === 'evaluating_sell') {
    const re = new RegExp(`${heldCommodity}\\s+BUYS from you\\s+price:\\s*(\\d+)`);
    if (re.test(text)) {
      tradeMode = 'awaiting_sell_result';
      return send(`sell ${COMMODITY_CODE[heldCommodity]} 3`);
    }
    tradeMode = 'holding';
    return finishUpOrContinue();
  }

  if (tradeMode === 'awaiting_sell_result') {
    if (/Sold \d+/.test(text)) {
      triedSell = true;
      tradeMode = 'done';
    } else {
      tradeMode = 'holding';
    }
    return finishUpOrContinue();
  }

  if (/open fire|damage dealt|damage taken/.test(text)) {
    triedAttack = true;
    return finishUpOrContinue();
  }

  if (/Docking sensors detect a port/.test(text)) {
    if (tradeMode === 'seeking') {
      tradeMode = 'evaluating_buy';
      return send('p');
    }
    if (tradeMode === 'holding') {
      tradeMode = 'evaluating_sell';
      return send('p');
    }
  }

  if (!triedAttack && /pirate raider lurks here/.test(text)) {
    return send('attack pirate');
  }

  if (!triedPlanet && /\(unclaimed\)/.test(text)) {
    triedPlanet = true;
    console.log('\n[probe] found an unclaimed planet -- noted.');
  }

  return finishUpOrContinue();
}

function finishUpOrContinue() {
  hops++;
  if (hops >= MAX_HOPS || (triedBuy && triedSell && triedAttack)) {
    console.log(
      `\n[probe] summary: triedBuy=${triedBuy} triedSell=${triedSell} triedAttack=${triedAttack} triedPlanet=${triedPlanet} hops=${hops}`,
    );
    return send('quit');
  }
  if (!currentWarps.length) return send('look');
  const next = currentWarps[Math.floor(Math.random() * currentWarps.length)];
  return send(`m ${next}`);
}

ws.on('close', () => {
  console.log('\n[closed]');
  process.exit(0);
});
ws.on('error', (e) => {
  console.error('[error]', e);
  process.exit(1);
});

setTimeout(() => {
  console.log('\n[probe] timeout safeguard, closing.');
  ws.close();
}, 30000);
