// ShifraBot — hostile fake robot: sends HTML, wrong types and garbage to the app (SECURITY-TESTS 2.9). NOT part of the app.
//   cd tests && npm install ws && node evil-robot.js [port]      (used by tools/browser-security-check.py)
const { WebSocketServer } = require('ws');
const port = +process.argv[2] || 8191;
const P = '<img src=x onerror="window.__pwn=(window.__pwn||[]).concat(\'robot\')"><b id=pwn>x</b>';
const wss = new WebSocketServer({ port });
wss.on('connection', (ws) => {
  const j = (o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o));
  j({ type: 'hello', name: P, proto: 1, face_size: 23, mode: 'local', host: P, ip: P, fw: P });
  const face = Buffer.alloc(23); Buffer.from('<b id=pwn>XSS</b>').copy(face, 0, 0, 16); face[19] = 100; face[21] = 180;
  ws.send(face);
  const evs = [
    { type: P }, { type: 'error', msg: P, got: P }, { type: 'mood', name: P }, { type: 'secret', code: P },
    { type: 'touch', zone: P, gesture: P }, { type: 'touch', zone: 5 }, { type: 'touch' }, { type: 'touch', zone: null, x: P },
    { type: 'mode', mode: P }, { type: 'settings', open: P },
    { type: 'focus', phase: P, cycle: P, remaining: P }, { type: 'quiz_answer', q: '__proto__', pick: P, ms: P, score: P },
    { type: 'quiz', done: true, score: P }, { type: 'hacker', on: P },
    '{"type":"__proto__","polluted":1}', '{"__proto__":{"polluted":1},"type":"x"}', 'not json', '[]', 'null', '1', '"s"',
    'x'.repeat(1 << 20),
  ];
  let i = 0;
  const t = setInterval(() => {
    if (i < evs.length) { try { j(evs[i++]); } catch (e) {} }
    else { ws.send(Buffer.alloc(0)); ws.send(Buffer.alloc(22)); ws.send(Buffer.alloc(24)); clearInterval(t); }
  }, 60);
  ws.on('close', () => clearInterval(t));
});
console.log('evil robot on', port);
