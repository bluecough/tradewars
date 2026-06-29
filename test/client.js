// Quick smoke-test client: drives the game over the WebSocket protocol exactly
// like the browser client would, to exercise login, movement, trading, combat.
const WebSocket = require('ws');

const url = process.argv[2] || 'ws://localhost:8099/ws';
const script = JSON.parse(process.argv[3] || '[]');

const ws = new WebSocket(url);
let i = 0;
let buf = '';

function stripAnsi(s) {
  return s.replace(/\x1b\[[0-9;]*m/g, '');
}

ws.on('open', () => {
  console.log('[test] connected');
});

ws.on('message', (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.t === 'out') {
    process.stdout.write(stripAnsi(msg.s));
  } else if (msg.t === 'mode') {
    console.log(`\n[test] mode -> ${msg.m}`);
  }
  // Send next scripted line after a short delay so output settles.
  if (i < script.length) {
    const line = script[i++];
    setTimeout(() => {
      console.log(`\n[test] >> ${line}`);
      ws.send(JSON.stringify({ t: 'line', v: line }));
    }, 80);
  } else {
    setTimeout(() => ws.close(), 300);
  }
});

ws.on('close', () => {
  console.log('\n[test] connection closed');
  process.exit(0);
});

ws.on('error', (err) => {
  console.error('[test] error', err);
  process.exit(1);
});
