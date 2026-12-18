// ShifraBot — WebSocket link to the real robot (protocol v1), with automatic reconnection.
//
// Events (same as VirtualRobot, so the rest of the app does not care which one it talks to):
//   'state'  {state: 'connecting'|'open'|'waiting'|'closed', attempt, retryAt, url}
//   'hello'  the robot's hello object
//   'face'   decoded struct Face (after connect, or as a reply to get())
//   'event'  robot events: touch, secret, hacker, mood, mode, settings, focus, quiz_answer, quiz_done
//   'mode'   'local' | 'remote'
//   'error'  {msg, ...} from the robot, or {msg:'socket'}
(function () {
  'use strict';
  var Face = ShifraBot.Face;
  var BACKOFF = [1000, 2000, 3000, 5000, 8000, 10000];
  var CONNECT_TIMEOUT = 5000;   // give up on one attempt after this
  var SILENCE_LIMIT = 12000;    // no message for this long → assume the link is dead
  var PING_EVERY = 5000;

  function RobotLink(host) {
    ShifraBot.Emitter.call(this);
    this.kind = 'robot';
    this.host = host;
    this.url = RobotLink.urlFor(host);
    this.ws = null;
    this.state = 'closed';
    this.mode = 'local';
    this.info = null;
    this.face = null;
    this.attempt = 0;
    this.wanted = false;        // true between connect() and disconnect()
    this.everOpened = false;
    this._timers = {};
    this._pending = null;
  }

  // "shifrabot.local" → ws://shifrabot.local:81 ; "ws://1.2.3.4:81" is kept as is ; "1.2.3.4:8081" keeps its port
  RobotLink.urlFor = function (host) {
    host = String(host || '').trim();
    if (/^wss?:\/\//i.test(host)) return host;
    host = host.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    if (!/:\d+$/.test(host) || /^\[.*\]$/.test(host)) host += ':81';
    return 'ws://' + host;
  };

  RobotLink.prototype.connect = function () {
    this.wanted = true;
    this.attempt = 0;
    this._open();
  };

  RobotLink.prototype.disconnect = function () {
    this.wanted = false;
    this._clearTimers();
    if (this.ws) { try { this.ws.close(1000); } catch (e) {} }
    this.ws = null;
    this._setState('closed');
  };

  RobotLink.prototype.isOpen = function () { return !!this.ws && this.ws.readyState === 1; };

  // 23 bytes → robot (starts remote mode on the robot)
  RobotLink.prototype.sendFace = function (bytes) {
    if (!this.isOpen()) return false;
    if (bytes.length !== Face.SIZE) throw new Error('Face must be ' + Face.SIZE + ' bytes');
    // Latest wins: if the socket is backed up, keep only the newest frame
    if (this.ws.bufferedAmount > 256) {
      var self = this;
      this._pending = bytes;
      if (!this._timers.flush) this._timers.flush = setTimeout(function () {
        self._timers.flush = null;
        var p = self._pending; self._pending = null;
        if (p) self.sendFace(p);
      }, 20);
      return true;
    }
    this.ws.send(bytes);
    return true;
  };

  RobotLink.prototype.cmd = function (name) {
    if (!this.isOpen()) return false;
    this.ws.send(JSON.stringify({ cmd: name }));
    return true;
  };
  RobotLink.prototype.sendJson = function (obj) {
    if (!this.isOpen()) return false;
    this.ws.send(JSON.stringify(obj));
    return true;
  };
    RobotLink.prototype.get = function () { return this.cmd('get'); };
  RobotLink.prototype.release = function () { return this.cmd('release'); };
  RobotLink.prototype.ping = function () { return this.cmd('ping'); };

  // ---------------- internals ----------------
  RobotLink.prototype._open = function () {
    var self = this;
    this._clearTimers();
    this.attempt++;
    this._setState('connecting');
    var ws;
    try {
      ws = new WebSocket(this.url);
    } catch (e) {   // e.g. ws:// from an https:// page, or a malformed URL
      this.emit('error', { msg: 'socket', detail: String(e && e.message || e) });
      this._retry();
      return;
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    this._timers.connect = setTimeout(function () {
      if (ws.readyState !== 1) { try { ws.close(); } catch (e) {} }
    }, CONNECT_TIMEOUT);

    ws.onopen = function () {
      if (self.ws !== ws) return;
      clearTimeout(self._timers.connect);
      self.attempt = 0;
      self.everOpened = true;
      self.lastRx = Date.now();
      self._setState('open');
      self._timers.ping = setInterval(function () {
        if (Date.now() - self.lastRx > SILENCE_LIMIT) { try { ws.close(); } catch (e) {} return; }
        self.ping();
      }, PING_EVERY);
    };

    ws.onmessage = function (ev) {
      if (self.ws !== ws) return;
      self.lastRx = Date.now();
      if (typeof ev.data !== 'string') {
        var b = new Uint8Array(ev.data);
        if (b.length === Face.SIZE) { self.face = Face.decode(b); self.emit('face', self.face); }
        return;
      }
      var msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      self._onJson(msg);
    };

    ws.onclose = function () {
      if (self.ws !== ws) return;
      self.ws = null;
      clearInterval(self._timers.ping);
      clearTimeout(self._timers.connect);
      if (self.wanted) self._retry(); else self._setState('closed');
    };
    ws.onerror = function () { /* onclose follows */ };
  };

  RobotLink.prototype._onJson = function (msg) {
    // Anything on the network can answer on this address: accept only {"type": "...", ...} objects
    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || typeof msg.type !== 'string') return;
    switch (msg.type) {
      case 'hello':
        this.info = msg;
        this._setMode(msg.mode || 'local');
        this.emit('hello', msg);
        break;
      case 'pong':
        break;
      case 'error':
        this.emit('error', msg);
        break;
      case 'mode':
        this._setMode(msg.mode);
        this.emit('event', msg);
        break;
      default:
        this.emit('event', msg);
    }
  };

  RobotLink.prototype._setMode = function (m) {
    if (m === this.mode) return;
    this.mode = m;
    this.emit('mode', m);
  };

  RobotLink.prototype._retry = function () {
    var self = this;
    var delay = BACKOFF[Math.min(this.attempt - 1, BACKOFF.length - 1)] || 1000;
    this._setState('waiting', Date.now() + delay);
    this._timers.retry = setTimeout(function () { self._open(); }, delay);
  };

  // Skip the wait and try right now (e.g. the "Retry now" button)
  RobotLink.prototype.retryNow = function () {
    if (this.state === 'waiting') this._open();
  };

  RobotLink.prototype._setState = function (s, retryAt) {
    this.state = s;
    this.emit('state', { state: s, attempt: this.attempt, retryAt: retryAt || 0, url: this.url, everOpened: this.everOpened });
  };

  RobotLink.prototype._clearTimers = function () {
    clearTimeout(this._timers.retry); clearTimeout(this._timers.connect);
    clearInterval(this._timers.ping); clearTimeout(this._timers.flush);
    this._timers = {};
  };

  ShifraBot.RobotLink = RobotLink;
})();
