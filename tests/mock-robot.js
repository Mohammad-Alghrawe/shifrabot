// ShifraBot — mock robot for testing the app without hardware (protocol v1). NOT part of the app.
//   cd tests && npm install ws && node mock-robot.js [port] [--events]
// Then connect the app to localhost:8181 (or whatever port). --events sends a demo event every 3 s.
// Type in the terminal: t = touch, s = secret, h = hacker toggle, m = mood, q = quit.
const { WebSocketServer } = require('ws');
const port = +process.argv.find(a => /^\d+$/.test(a)) || 8181;
const demo = process.argv.includes('--events');

const face = Buffer.alloc(23);
function resetFace() { face.fill(0); face[19] = 100; face[20] = 0; face[21] = 180; }
resetFace();
let mode = 'local', controller = null, hacker = false;

const wss = new WebSocketServer({ port });
const all = (msg) => wss.clients.forEach(c => c.readyState === 1 && c.send(typeof msg === 'string' ? msg : JSON.stringify(msg)));
function setMode(m) { if (m === mode) return; mode = m; if (m === 'local') { controller = null; resetFace(); } all({ type: 'mode', mode: m }); }

wss.on('connection', (ws, req) => {
  console.log('client connected', req.socket.remoteAddress);
  ws.isAlive = true; ws.on('pong', () => ws.isAlive = true);
  const hello = () => ws.send(JSON.stringify({ type: 'hello', name: 'ShifraBot', proto: 1, face_size: 23, mode, host: 'mock.local', ip: '127.0.0.1' }));
  hello(); ws.send(face);
  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      if (data.length !== 23) return ws.send(JSON.stringify({ type: 'error', msg: 'bad_size', expected: 23, got: data.length }));
      data.copy(face); controller = ws; setMode('remote');
      return;
    }
    const s = data.toString();
    if (s.length > 127) return;
    let m; try { m = JSON.parse(s); } catch { return ws.send('{"type":"error","msg":"bad_json"}'); }
    if (m.cmd === 'get') ws.send(face);
    else if (m.cmd === 'release') setMode('local');
    else if (m.cmd === 'ping') ws.send(JSON.stringify({ type: 'pong', t: Math.floor(process.uptime() * 1000) }));
    else if (m.cmd === 'hello') hello();
    else ws.send('{"type":"error","msg":"unknown_cmd"}');
  });
  ws.on('close', () => { console.log('client left'); if (ws === controller) setMode('local'); });
});
// WebSocket ping every 15 s, drop after 2 misses
setInterval(() => wss.clients.forEach(ws => { if (ws.missed >= 2) return ws.terminate(); ws.missed = ws.isAlive ? 0 : (ws.missed || 0) + 1; ws.isAlive = false; ws.ping(); }), 15000);

const MOODS = ['neutral', 'happy', 'annoyed', 'surprised', 'sleep', 'hacker'];
const ZONES = ['face', 'eye_left', 'eye_right', 'cheek_left', 'cheek_right'];
const ev = {
  t: () => all({ type: 'touch', gesture: Math.random() < .8 ? 'tap' : 'long', zone: ZONES[Math.random() * 5 | 0], x: Math.random() * 480 | 0, y: Math.random() * 320 | 0 }),
  s: () => all({ type: 'secret', code: 'LRLR' }),
  h: () => { hacker = !hacker; all({ type: 'hacker', on: hacker }); },
  m: () => { const i = Math.random() * 5 | 0; all({ type: 'mood', mood: i, name: MOODS[i] }); },
};
if (demo) { const k = Object.keys(ev); setInterval(() => ev[k[Math.random() * k.length | 0]](), 3000); }
if (process.stdin.isTTY) { process.stdin.setRawMode(true); process.stdin.on('data', d => { const c = d.toString(); if (c === 'q' || c === '\u0003') process.exit(0); ev[c] && ev[c](); }); }
console.log(`mock ShifraBot on ws://localhost:${port}${demo ? ' (demo events on)' : ''}`);
