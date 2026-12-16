// ShifraBot — Focus Mode (Pomodoro timer).
//
// A simple focus timer that takes over the robot's face. When the link is a real robot that supports
// the "focus" command, the app sends the configuration (work/break minutes, cycles) and the robot
// runs it standalone — the student can even disconnect and keep it running. When the link doesn't
// support it (the virtual robot, or an old firmware), the app drives the face itself by sending
// 23-byte frames at 1 Hz, so the student sees the same thing.
//
// Face states:
//   work  : mood NEUTRAL (focused), eye_color from settings, message = "Focus MM:SS"
//   alert : short wink + mood SURPRISED, message = "BREAK!"
//   break : mood HAPPY, eye_color green, message = "Break MM:SS"
//   done  : mood HAPPY with blush, message = "Done NN/NN"
//
// Public API: ShifraBot.Focus.init(app) → F; F.open() | F.start(cfg) | F.stop() | F.state()
(function () {
  'use strict';
  var SH = window.ShifraBot = window.ShifraBot || {};
  var Face = SH.Face;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var LS_CFG = 'shifra.focus.cfg';
  var LS_STATS = 'shifra.focus.stats';
  var DEFAULT_CFG = { work: 25, brk: 5, cycles: 4, longBrk: 15 };

  // short beep built with WebAudio (no sound file)
  function beep(hz, ms, vol) {
    try {
      if (!beep.ctx) beep.ctx = new (window.AudioContext || window.webkitAudioContext)();
      var ctx = beep.ctx;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = hz;
      g.gain.value = 0; o.connect(g); g.connect(ctx.destination);
      var t = ctx.currentTime;
      g.gain.linearRampToValueAtTime(vol || 0.15, t + 0.01);
      g.gain.linearRampToValueAtTime(0, t + ms / 1000);
      o.start(t); o.stop(t + ms / 1000 + 0.05);
    } catch (e) {}
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mmss(sec) { sec = Math.max(0, sec | 0); return pad((sec / 60) | 0) + ':' + pad(sec % 60); }

  function loadCfg() { try { return Object.assign({}, DEFAULT_CFG, JSON.parse(localStorage.getItem(LS_CFG) || '{}')); } catch (e) { return Object.assign({}, DEFAULT_CFG); } }
  function saveCfg(cfg) { try { localStorage.setItem(LS_CFG, JSON.stringify(cfg)); } catch (e) {} }
  function loadStats() { try { return JSON.parse(localStorage.getItem(LS_STATS) || 'null') || { sessions: 0, workMin: 0, days: {} }; } catch (e) { return { sessions: 0, workMin: 0, days: {} }; } }
  function saveStats(s) { try { localStorage.setItem(LS_STATS, JSON.stringify(s)); } catch (e) {} }

  function Focus(app) {
    this.app = app;
    this.cfg = loadCfg();
    this.st = null;            // null when idle, otherwise {phase, cycle, remain, endAt, paused}
    this.timer = null;
    this.widget = null;
    this.modal = null;
    this.linkFocusMode = false;  // true once the link accepted a {cmd:'focus'} and is now driving the robot
  }
  var F = Focus.prototype;

  F.state = function () { return this.st; };
  F.running = function () { return !!this.st; };

  // ---------------- main overlay (widget) ----------------
  F.ensureWidget = function () {
    if (this.widget) return this.widget;
    var w = el('div', 'focus-widget');
    w.innerHTML = '<div class="fw-head"><b class="fw-name">🍅 Focus</b><span class="fw-cycle"></span><button class="fw-min" title="Minimize">–</button><button class="fw-x" title="Stop">×</button></div>'
      + '<div class="fw-time">25:00</div>'
      + '<div class="fw-bar"><div class="fw-bar-in"></div></div>'
      + '<div class="fw-foot"><button class="fw-pause">Pause</button><span class="fw-phase">work</span></div>';
    document.body.appendChild(w);
    var self = this;
    w.querySelector('.fw-x').onclick = function () { self.stop(); };
    w.querySelector('.fw-min').onclick = function () { w.classList.toggle('min'); this.textContent = w.classList.contains('min') ? '+' : '–'; };
    w.querySelector('.fw-pause').onclick = function () { self.togglePause(); };
    this.widget = w;
    return w;
  };

  F.renderWidget = function () {
    if (!this.widget) return;
    var s = this.st, w = this.widget;
    if (!s) { w.classList.remove('on'); return; }
    w.classList.add('on');
    w.classList.toggle('break', s.phase === 'break');
    w.classList.toggle('done', s.phase === 'done');
    w.querySelector('.fw-time').textContent = mmss(s.remain);
    w.querySelector('.fw-phase').textContent = s.phase === 'work' ? 'work · stay focused' : s.phase === 'break' ? 'break · rest your eyes' : 'done · well done!';
    w.querySelector('.fw-cycle').textContent = s.phase === 'done' ? '✓' : (s.cycle + ' / ' + this.cfg.cycles);
    var total = s.phase === 'break' ? (s.cycle % this.cfg.cycles === 0 ? this.cfg.longBrk : this.cfg.brk) * 60 : this.cfg.work * 60;
    var p = s.phase === 'done' ? 1 : (total - s.remain) / Math.max(1, total);
    w.querySelector('.fw-bar-in').style.width = (p * 100).toFixed(1) + '%';
    w.querySelector('.fw-pause').textContent = s.paused ? '▶ Resume' : 'Pause';
  };

  // ---------------- setup modal ----------------
  F.open = function () {
    if (this.st) { this.renderWidget(); return; }
    if (this.modal) { this.modal.remove(); this.modal = null; }
    var self = this, cfg = this.cfg;
    var m = el('div', 'focus-modal');
    m.innerHTML = '<div class="fm-card"><div class="fm-head"><h3>🍅 Focus mode</h3><button class="fm-x">×</button></div>'
      + '<p class="fm-sub">A short-interval timer. The robot shows the countdown on its face and alerts you at the end of each interval.</p>'
      + '<div class="fm-row"><label>Work</label><input type="range" min="5" max="60" step="5" class="fm-work" value="' + cfg.work + '"/><span class="fm-work-v">' + cfg.work + ' min</span></div>'
      + '<div class="fm-row"><label>Short break</label><input type="range" min="1" max="30" step="1" class="fm-brk" value="' + cfg.brk + '"/><span class="fm-brk-v">' + cfg.brk + ' min</span></div>'
      + '<div class="fm-row"><label>Long break</label><input type="range" min="10" max="45" step="5" class="fm-long" value="' + cfg.longBrk + '"/><span class="fm-long-v">' + cfg.longBrk + ' min</span></div>'
      + '<div class="fm-row"><label>Cycles</label><input type="range" min="1" max="8" step="1" class="fm-cycles" value="' + cfg.cycles + '"/><span class="fm-cycles-v">' + cfg.cycles + '</span></div>'
      + '<div class="fm-stats"></div>'
      + '<div class="fm-foot"><button class="btn fm-cancel">Cancel</button><button class="btn btn-primary fm-start">▶ Start</button></div>'
      + '</div>';
    document.body.appendChild(m);
    this.modal = m;
    function bind(name, suffix) {
      var inp = m.querySelector('.fm-' + name), v = m.querySelector('.fm-' + name + '-v');
      inp.oninput = function () { v.textContent = inp.value + suffix; };
    }
    bind('work', ' min'); bind('brk', ' min'); bind('long', ' min'); bind('cycles', '');
    m.querySelector('.fm-x').onclick = m.querySelector('.fm-cancel').onclick = function () { m.remove(); self.modal = null; };
    m.querySelector('.fm-start').onclick = function () {
      var c = { work: +m.querySelector('.fm-work').value, brk: +m.querySelector('.fm-brk').value, longBrk: +m.querySelector('.fm-long').value, cycles: +m.querySelector('.fm-cycles').value };
      saveCfg(c); self.cfg = c; m.remove(); self.modal = null;
      self.start(c);
    };
    // stats
    var s = loadStats();
    m.querySelector('.fm-stats').innerHTML = '<div class="fm-stat"><b>' + s.sessions + '</b> sessions · <b>' + Math.round(s.workMin) + '</b> focus minutes · best streak <b>' + bestStreak(s.days) + '</b> days</div>';
  };

  function bestStreak(days) {
    var ks = Object.keys(days || {}).sort(), best = 0, cur = 0, last = null;
    for (var i = 0; i < ks.length; i++) {
      var d = ks[i], prev = ks[i - 1];
      if (i === 0 || diffDays(prev, d) === 1) cur++; else cur = 1;
      if (cur > best) best = cur;
      last = d; void last;
    }
    return best;
  }
  function diffDays(a, b) { var A = new Date(a), B = new Date(b); return Math.round((B - A) / 86400000); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  // ---------------- lifecycle ----------------
  F.start = function (cfg) {
    this.cfg = Object.assign({}, this.cfg, cfg || {});
    if (this.st) this.stop(true);
    // tell quiz to stop if running
    if (SH.Quiz && SH.Quiz.running && SH.Quiz.running()) SH.Quiz.stop(true);
    this.st = { phase: 'work', cycle: 1, remain: this.cfg.work * 60, paused: false };
    this.ensureWidget();
    this.renderWidget();
    this._tryLinkFocus();
    this._takeFace();
    this._schedule();
    this.app.events.rise({ x: 0.5, cls: 'fx-md', color: '#00E5FF', text: '🍅 FOCUS', sub: this.cfg.work + ' minutes · ' + this.cfg.cycles + ' cycles', dur: 2400 });
    beep(880, 120);
    if (this.app.events && this.app.quest) this.app.quest.toast && this.app.quest.toast('Focus mode on — cycle 1 of ' + this.cfg.cycles, '');
  };

  F.stop = function (silent) {
    this.linkFocusMode = false;
    if (this.app.link && this.app.link.sendJson && this.app.link.isOpen()) this.app.link.sendJson({ cmd: 'stop', what: 'focus' });
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.st = null;
    if (this.widget) this.widget.classList.remove('on');
    if (!silent) this._releaseFace();
    beep(440, 100, 0.08);
  };

  F.togglePause = function () {
    if (!this.st) return;
    this.st.paused = !this.st.paused;
    if (this.app.link && this.app.link.sendJson && this.app.link.isOpen()) this.app.link.sendJson({ cmd: 'focus', action: this.st.paused ? 'pause' : 'resume' });
    this.renderWidget();
    if (!this.st.paused) this._schedule();
    else if (this.timer) { clearTimeout(this.timer); this.timer = null; }
  };

  F._tryLinkFocus = function () {
    var link = this.app.link;
    if (!link || !link.sendJson || !link.isOpen()) { this.linkFocusMode = false; return; }
    // prefer firmware to run it standalone
    var ok = link.sendJson({ cmd: 'focus', work: this.cfg.work * 60, brk: this.cfg.brk * 60, longBrk: this.cfg.longBrk * 60, cycles: this.cfg.cycles });
    this.linkFocusMode = !!ok && link.kind === 'robot';     // only trust a real robot to run it standalone
  };

  // ---------------- tick ----------------
  F._schedule = function () {
    if (!this.st || this.st.paused) return;
    if (this.timer) clearTimeout(this.timer);
    var self = this;
    this.timer = setTimeout(function () { self._tick(); }, 1000);
  };
  F._tick = function () {
    if (!this.st || this.st.paused) return;
    this.st.remain--;
    if (this.st.remain <= 0) this._advance();
    else {
      // ping on last 3 seconds of work or break
      if (this.st.remain <= 3 && this.st.phase !== 'done') beep(this.st.phase === 'work' ? 880 : 620, 70, 0.1);
      this._pushFace();
      this.renderWidget();
    }
    this._schedule();
  };
  F._advance = function () {
    var cfg = this.cfg, s = this.st;
    if (s.phase === 'work') {
      // stat: this interval counts as work time
      var st = loadStats();
      st.sessions++;
      st.workMin += cfg.work;
      st.days[today()] = (st.days[today()] || 0) + cfg.work;
      saveStats(st);
      beep(990, 180, 0.2); setTimeout(function () { beep(780, 220, 0.2); }, 220);
      if (s.cycle >= cfg.cycles) {
        s.phase = 'done'; s.remain = 0;
        this._pushFace(); this.renderWidget();
        this.app.events.rise({ x: 0.5, cls: 'fx-xl fx-glow', color: '#39FF6A', text: '✓ FOCUS DONE', sub: cfg.cycles + ' cycles · ' + (cfg.cycles * cfg.work) + ' minutes', dur: 4000 });
        // auto-stop after showing the done face for 10s
        var self = this;
        setTimeout(function () { if (self.st && self.st.phase === 'done') self.stop(); }, 10000);
        return;
      }
      s.phase = 'break';
      s.remain = (s.cycle % cfg.cycles === 0 ? cfg.longBrk : cfg.brk) * 60;
      this.app.events.rise({ x: 0.5, cls: 'fx-md', color: '#39FF6A', text: 'BREAK', sub: s.remain / 60 + ' minutes · move around!', dur: 2400 });
    } else {
      // break ended → next work cycle
      beep(660, 120); setTimeout(function () { beep(880, 120); }, 140);
      s.cycle++;
      s.phase = 'work';
      s.remain = cfg.work * 60;
      this.app.events.rise({ x: 0.5, cls: 'fx-md', color: '#00E5FF', text: '🍅 FOCUS', sub: 'cycle ' + s.cycle + ' of ' + cfg.cycles, dur: 2400 });
    }
    this._pushFace();
    this.renderWidget();
  };

  // ---------------- face drive (when the firmware isn't running focus itself) ----------------
  F._takeFace = function () {
    if (this.linkFocusMode) return;   // firmware is driving the face itself
    // make sure the IDE isn't running something
    if (this.app.ide && this.app.ide.active && this.app.ide.active()) this.app.ide.stop(true);
    this._pushFace();
  };
  F._releaseFace = function () {
    if (!this.linkFocusMode && this.app.link && this.app.link.release) this.app.link.release();
    if (this.app.quest && this.app.quest.renderAll) this.app.quest.renderAll();
  };
  F._pushFace = function () {
    if (this.linkFocusMode) return;
    var f = this.faceFor(this.st);
    if (this.app.link && this.app.link.sendFace && this.app.link.isOpen()) {
      try { this.app.link.sendFace(Face.encode(f)); } catch (e) {}
    }
    if (this.app.showFace) this.app.showFace(Face.encode(f));
  };

  F.faceFor = function (s) {
    var cfg = this.cfg, f = Face.defaults(), msg;
    f.brightness = 200;
    if (s.phase === 'work') {
      f.mood = 0;           // NEUTRAL — focused
      f.eye_color = 0;      // cyan
      f.eye_open = 70;      // slight squint
      msg = 'Focus ' + mmss(s.remain);
      // last 30s: brightness pulses, eyes a bit wider
      if (s.remain <= 30) { f.brightness = 180 + ((s.remain % 2) * 60); f.eye_open = 85; }
    } else if (s.phase === 'break') {
      f.mood = 1;           // HAPPY
      f.eye_color = 1;      // green
      f.eye_open = 100;
      f.look_x = Math.sin((Date.now() / 800) % (2 * Math.PI)) * 60 | 0;
      msg = 'Break ' + mmss(s.remain);
      if (s.remain <= 30) { f.brightness = 160 + ((s.remain % 2) * 80); }
    } else { // done
      f.mood = 1;           // HAPPY
      f.eye_color = 2;      // pink
      f.eye_open = 100;
      f.effect = 0x01;      // FX_BLUSH
      msg = 'Done ' + cfg.cycles + '/' + cfg.cycles;
    }
    f.message = msg.length > 16 ? msg.slice(0, 16) : msg;
    return f;
  };

  // robot event (from firmware running focus itself)
  F.onLinkEvent = function (ev) {
    if (!ev) return;
    if (ev.type === 'focus') {
      if (ev.done) { this._onLinkDone(); return; }
      if (!this.st) {
        // the firmware started a focus without us — pick it up
        this.ensureWidget();
        this.st = { phase: ev.phase || 'work', cycle: ev.cycle || 1, remain: ev.remaining | 0, paused: false };
        this.linkFocusMode = true;
      } else {
        // sync with firmware
        this.st.phase = ev.phase || this.st.phase;
        this.st.cycle = ev.cycle || this.st.cycle;
        this.st.remain = ev.remaining | 0;
      }
      this.renderWidget();
    }
  };
  F._onLinkDone = function () {
    if (!this.st) return;
    this.st.phase = 'done'; this.st.remain = 0;
    this.renderWidget();
    var self = this;
    setTimeout(function () { if (self.st && self.st.phase === 'done') self.stop(); }, 10000);
  };

  // when the user connects/disconnects: re-check whether to drive the face ourselves
  F.onLinkChange = function () {
    if (!this.st) return;
    this._tryLinkFocus();
    if (!this.linkFocusMode) this._pushFace();
  };

  SH.Focus = {
    init: function (app) { return new Focus(app); },
    mmss: mmss, pad: pad      // handy for tests
  };
})();
