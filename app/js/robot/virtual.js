// ShifraBot — virtual robot. Behaves like ShifraBot.ino behind the same interface as RobotLink,
// so the app (and later the C engine) can work without the hardware.
//
// - local mode: blinks, looks around, reacts to touch, falls asleep after 2 minutes (copied from localBehavior())
// - remote mode: starts when a struct arrives; the face is exactly the bytes received
// - touching the screen (mouse / finger on the canvas) sends the same touch / secret / mood / hacker events
(function () {
  'use strict';
  var Face = ShifraBot.Face, M = Face.MOOD, FX = Face.FX;
  var AUTO_SLEEP_MS = 120000;

  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function VirtualRobot() {
    ShifraBot.Emitter.call(this);
    this.kind = 'virtual';
    this.url = 'virtual';
    this.state = 'closed';
    this.mode = 'local';
    this.info = null;
    this.settings = { colorIdx: 0, brightness: 180, blinkMode: 1 };
    this.face = Face.defaults();
    this._timer = null;
    this._resetLocal(performance.now());
  }

  VirtualRobot.prototype.connect = function () {
    var self = this;
    if (this._timer) return;
    this.state = 'connecting';
    this.emit('state', { state: 'connecting', attempt: 1, url: 'virtual' });
    setTimeout(function () {
      self.state = 'open';
      self.emit('state', { state: 'open', attempt: 0, url: 'virtual', everOpened: true });
      self.info = { type: 'hello', name: 'ShifraBot', proto: 1, face_size: 23, mode: self.mode, host: 'virtual', ip: '—', virtual: true };
      self.emit('hello', self.info);
      self.emit('face', Face.clone(self.face));
      self._timer = setInterval(function () { self.tick(performance.now()); }, 33);
    }, 150);
  };

  VirtualRobot.prototype.disconnect = function () {
    clearInterval(this._timer); this._timer = null;
    if (this.mode === 'remote') this._setRemote(false);
    this.state = 'closed';
    this.emit('state', { state: 'closed', attempt: 0, url: 'virtual' });
  };

  VirtualRobot.prototype.isOpen = function () { return this.state === 'open'; };
  VirtualRobot.prototype.retryNow = function () {};

  VirtualRobot.prototype.sendFace = function (bytes) {
    if (!this.isOpen()) return false;
    if (bytes.length !== Face.SIZE) { this.emit('error', { type: 'error', msg: 'bad_size', expected: 23, got: bytes.length }); return false; }
    this.face = Face.decode(bytes);
    this._setRemote(true);
    return true;
  };
  VirtualRobot.prototype.get = function () { if (this.isOpen()) this.emit('face', Face.clone(this.face)); return this.isOpen(); };
  VirtualRobot.prototype.release = function () { this._setRemote(false); return true; };
  VirtualRobot.prototype.ping = function () { return true; };
  VirtualRobot.prototype.sendJson = function (obj) { if (this.onJson) this.onJson(obj); return this.isOpen(); };

  // ---------------- mode ----------------
  VirtualRobot.prototype._setRemote = function (on) {
    var m = on ? 'remote' : 'local';
    if (m === this.mode) return;
    this.mode = m;
    if (!on) {
      this._resetLocal(performance.now());
      this._setMood(M.NEUTRAL, 0);
    }
    this.emit('mode', m);
    this.emit('event', { type: 'mode', mode: m });
  };

  VirtualRobot.prototype._resetLocal = function (now) {
    var f = this.face;
    f.message = ''; f.messageRaw = new Uint8Array(16);
    f.look_x = 0; f.look_y = 0; f.eye_open = 100;
    f.eye_color = this.settings.colorIdx; f.brightness = this.settings.brightness; f.effect = 0;
    this.moodUntil = 0;
    this.targetX = 0; this.targetY = 0; this.nextLook = 0;
    this.blinking = false; this.doubleBlink = false; this.nextBlink = now + 1000; this.blinkStart = 0;
    this.winkL = this.winkR = this.glitchUntil = this.deniedUntil = 0;
    this.lastActivity = now;
    this.cheekTaps = 0; this.lastCheekTap = 0;
    this.seq = [0, 0, 0, 0]; this.seqT = [0, 0, 0, 0];
  };

  VirtualRobot.prototype._setMood = function (m, ms) {
    this.moodUntil = ms ? performance.now() + ms : 0;
    if (this.face.mood === m) return;
    this.face.mood = m;
    this.emit('event', { type: 'mood', mood: m, name: Face.MOOD_NAMES[m] });
  };

  VirtualRobot.prototype._setHacker = function (on) {
    var isH = this.face.mood === M.HACKER;
    if (on === isH) return;
    if (on) { this.moodUntil = 0; this.face.mood = M.HACKER; }
    else { this.face.mood = M.HAPPY; this.moodUntil = performance.now() + 1200; }
    this.emit('event', { type: 'hacker', on: on });
    this.emit('event', { type: 'mood', mood: this.face.mood, name: Face.MOOD_NAMES[this.face.mood] });
  };

  // ---------------- local behaviour (localBehavior() in the firmware) ----------------
  VirtualRobot.prototype._blinkInterval = function () {
    switch (this.settings.blinkMode) { case 0: return rnd(5000, 9000); case 2: return rnd(900, 2500); default: return rnd(2500, 5500); }
  };

  VirtualRobot.prototype.tick = function (now) {
    if (this.mode !== 'local') return;
    var f = this.face, hk = f.mood === M.HACKER;
    if (this.moodUntil && now > this.moodUntil) this._setMood(M.NEUTRAL, 0);
    if (!hk && f.mood !== M.SLEEP && now - this.lastActivity > AUTO_SLEEP_MS) this._setMood(M.SLEEP, 0);

    if (f.mood === M.SLEEP) { this.targetX = 0; this.targetY = 0; }
    else if (now > this.nextLook) {
      if (rnd(0, 100) < 30) { this.targetX = 0; this.targetY = 0; }
      else { this.targetX = rnd(-35, 36); this.targetY = rnd(-15, 16); }
      this.nextLook = now + (hk ? rnd(400, 1200) : rnd(1200, 4000));
    }
    f.look_x = clamp(Math.round(this.targetX * 100 / 35), -100, 100);
    f.look_y = clamp(Math.round(this.targetY * 100 / 15), -100, 100);

    if (!this.blinking && f.mood !== M.SLEEP && now > this.nextBlink) {
      this.blinking = true; this.blinkStart = now; this.doubleBlink = rnd(0, 100) < 20;
    }
    var open = 1;
    if (this.blinking) {
      var t = now - this.blinkStart;
      if (t >= 160) {
        if (this.doubleBlink) { this.doubleBlink = false; this.blinkStart = now; }
        else { this.blinking = false; this.nextBlink = now + this._blinkInterval(); }
      } else open = Math.abs(1 - 2 * t / 160);
    }
    if (f.mood === M.SURPRISED) open = 1;
    f.eye_open = Math.round(open * 100);

    var fx = 0;
    if (now < this.winkL) fx |= FX.WINK_L;
    if (now < this.winkR) fx |= FX.WINK_R;
    if (now < this.glitchUntil) fx |= FX.GLITCH;
    if (now < this.deniedUntil) fx |= FX.DENIED;
    f.effect = fx;
    f.eye_color = this.settings.colorIdx;
    f.brightness = this.settings.brightness;
  };

  // ---------------- touch (canvas coordinates 0..479 × 0..319) ----------------
  VirtualRobot.prototype.touchDown = function (x, y) {
    if (!this.isOpen()) return;
    var self = this, now = performance.now();
    this.press = { x: x, y: y, t: now, long: false };
    this.lastActivity = now;
    clearTimeout(this._longTimer);
    this._longTimer = setTimeout(function () {
      if (!self.press) return;
      self.press.long = true;
      self._onLong(self.press.x, self.press.y);
    }, 1500);
  };

  VirtualRobot.prototype.touchUp = function () {
    clearTimeout(this._longTimer);
    var p = this.press; this.press = null;
    if (!p || p.long) return;
    var now = performance.now();
    if (now - p.t < 500) this._onTap(Math.round(p.x), Math.round(p.y), now);
  };

  VirtualRobot.prototype._pushSecret = function (eye, now) {
    this.seq.shift(); this.seq.push(eye); this.seqT.shift(); this.seqT.push(now);
    var s = this.seq;
    if (s[0] === 1 && s[1] === 2 && s[2] === 1 && s[3] === 2 && now - this.seqT[0] < 3000) {
      this.seq = [0, 0, 0, 0];
      this.emit('event', { type: 'secret', code: 'LRLR' });
      return true;
    }
    return false;
  };

  VirtualRobot.prototype._cheekTap = function (now) {
    this.cheekTaps = (now - this.lastCheekTap < 700) ? this.cheekTaps + 1 : 1;
    this.lastCheekTap = now;
    if (this.cheekTaps >= 3) {
      // The virtual robot has no settings screen; it only reports it (open, then closed)
      var self = this;
      this.cheekTaps = 0;
      this.emit('event', { type: 'settings', open: true });
      setTimeout(function () { self.emit('event', { type: 'settings', open: false }); }, 1500);
      return true;
    }
    return false;
  };

  VirtualRobot.prototype._onTap = function (x, y, now) {
    var z = Face.zoneAt(x, y), f = this.face, hk = f.mood === M.HACKER;
    this.emit('event', { type: 'touch', gesture: 'tap', zone: z, x: x, y: y });
    var cheek = z === 'cheek_left' || z === 'cheek_right';
    var eye = z === 'eye_left' ? 1 : z === 'eye_right' ? 2 : 0;

    if (this.mode === 'remote') {     // events only
      if (cheek) this._cheekTap(now);
      if (eye) this._pushSecret(eye, now);
      return;
    }
    if (f.mood === M.SLEEP) { this._setMood(M.SURPRISED, 900); return; }
    if (cheek) {
      if (this._cheekTap(now)) return;
      if (!hk) this._setMood(M.HAPPY, 1500);
      this.targetX = x < 240 ? -30 : 30; this.targetY = 12; this.nextLook = now + 1500;
      return;
    }
    if (eye) {
      if (this._pushSecret(eye, now)) { this._setHacker(!hk); return; }
      if (eye === 1) this.winkL = now + 500; else this.winkR = now + 500;
      if (hk) { this.glitchUntil = now + 600; this.deniedUntil = now + 1200; }
      else this._setMood(M.ANNOYED, 1500);
      return;
    }
    if (!hk) this._setMood(M.SURPRISED, 800);
    this.targetX = (x - 240) / 240 * 35; this.targetY = (y - 160) / 160 * 15; this.nextLook = now + 2000;
  };

  VirtualRobot.prototype._onLong = function (x, y) {
    x = Math.round(x); y = Math.round(y);
    this.emit('event', { type: 'touch', gesture: 'long', zone: Face.zoneAt(x, y), x: x, y: y });
    if (this.mode === 'remote') return;
    if (this.face.mood === M.HACKER) { this._setHacker(false); return; }
    if (this.face.mood === M.SLEEP) this._setMood(M.SURPRISED, 900); else this._setMood(M.SLEEP, 0);
  };

  ShifraBot.VirtualRobot = VirtualRobot;
})();
