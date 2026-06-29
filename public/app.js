(function () {
  const term = new Terminal({
    cursorBlink: true,
    fontFamily: "'Courier New', monospace",
    fontSize: 15,
    theme: {
      background: '#000000',
      foreground: '#d6d6d6',
      cursor: '#ffd75f',
    },
    convertEol: false,
    scrollback: 2000,
  });

  const fitAddon = new FitAddon.FitAddon();
  term.loadAddon(fitAddon);
  term.open(document.getElementById('terminal'));
  fitAddon.fit();
  window.addEventListener('resize', () => fitAddon.fit());

  const connState = document.getElementById('connstate');

  let lineBuffer = '';
  let passwordMode = false;
  let socket = null;
  let reconnectDelay = 1000;

  function setConnected(isConnected) {
    connState.textContent = isConnected ? 'connected' : 'disconnected';
    connState.className = 'conn ' + (isConnected ? 'connected' : 'disconnected');
  }

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    socket = new WebSocket(`${proto}://${location.host}/ws`);

    socket.addEventListener('open', () => {
      setConnected(true);
      reconnectDelay = 1000;
    });

    socket.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch (err) {
        return;
      }
      if (msg.t === 'out') {
        term.write(msg.s);
      } else if (msg.t === 'mode') {
        passwordMode = msg.m === 'password';
      }
    });

    socket.addEventListener('close', () => {
      setConnected(false);
      term.write('\r\n\x1b[31m-- connection lost, reconnecting... --\x1b[0m\r\n');
      setTimeout(connect, reconnectDelay);
      reconnectDelay = Math.min(reconnectDelay * 1.5, 10000);
    });

    socket.addEventListener('error', () => {
      setConnected(false);
    });
  }

  function sendLine(text) {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ t: 'line', v: text }));
    }
  }

  term.onData((data) => {
    for (const ch of data) {
      const code = ch.charCodeAt(0);
      if (ch === '\r' || ch === '\n') {
        term.write('\r\n');
        const submitted = lineBuffer;
        lineBuffer = '';
        sendLine(submitted);
      } else if (code === 127 || code === 8) {
        // backspace / delete
        if (lineBuffer.length > 0) {
          lineBuffer = lineBuffer.slice(0, -1);
          term.write('\b \b');
        }
      } else if (code === 3) {
        // Ctrl+C: clear current line
        lineBuffer = '';
        term.write('^C\r\n');
      } else if (code < 32) {
        // ignore other control characters
      } else {
        lineBuffer += ch;
        term.write(passwordMode ? '*' : ch);
      }
    }
  });

  connect();
})();
