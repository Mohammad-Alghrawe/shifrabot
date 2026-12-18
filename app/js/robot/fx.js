// ShifraBot — effects layer. Robot events rise from the bottom edge of the screen to the top,
// as if they come out of the robot sitting under the big screen.
(function () {
  'use strict';
  var Face = ShifraBot.Face;
  var MAX_ITEMS = 40;

  var MOOD_GLYPH = { neutral: '- -', happy: '^ ^', annoyed: '> <', surprised: 'O O', sleep: 'z z', hacker: '>_' };
  var ZONE_X = { eye_left: 0.3, cheek_left: 0.2, eye_right: 0.7, cheek_right: 0.8 };  // fraction of the width

  function Effects(root) {
    this.root = root;
    this.color = Face.PALETTE[0];   // follows the robot's eye colour
  }

  // Turn a robot event into an effect
  Effects.prototype.show = function (ev) {
    var c = this.color;
    // Focus / Quiz status events drive their own widgets; don't echo them as drifting captions.
    // during Quiz / Focus the robot's screen is busy: no TAP or REMOTE/LOCAL captions over it
    var A = ShifraBot.app, busy = A && ((A.quiz && A.quiz.running()) || (A.focus && A.focus.running()));
    if (busy && (ev.type === 'touch' || ev.type === 'mode')) return;
    if (ev.type === 'focus' || ev.type === 'focus_tick' || ev.type === 'quiz' || ev.type === 'quiz_answer' || ev.type === 'stopped' || ev.type === 'pong') return;
    switch (ev.type) {
      case 'touch': {
        var fx = ev.x != null ? ev.x / 479 : (ZONE_X[ev.zone] || 0.5);
        this.ripple(fx, c);
        this.rise({ x: fx, cls: ev.gesture === 'long' ? 'fx-md' : 'fx-sm', color: c,
          text: ev.gesture === 'long' ? 'LONG PRESS' : 'TAP', sub: String(ev.zone || '').replace('_', ' ') });
        break;
      }
      case 'secret':
        this.rise({ x: 0.5, cls: 'fx-xl fx-glow', color: '#FF4FD8', text: '← → ← →', sub: 'secret code ' + ev.code, dur: 4200 });
        this.burst(0.5, '#FF4FD8', 14);
        break;
      case 'hacker':
        if (ev.on) {
          this.matrix(4200);
          this.rise({ x: 0.5, cls: 'fx-xl fx-mono fx-glow', color: '#00FF66', text: 'ACCESS GRANTED', sub: 'hacker mode', dur: 4500 });
        } else {
          this.rise({ x: 0.5, cls: 'fx-lg fx-mono', color: '#00FF66', text: 'LOGOUT', sub: 'hacker mode off' });
        }
        break;
      case 'mood':
        this.rise({ x: 0.5 + (Math.random() - 0.5) * 0.3, cls: 'fx-md', color: ev.name === 'hacker' ? '#00FF66' : c,
          text: MOOD_GLYPH[ev.name] || '?', sub: 'mood: ' + ev.name });
        break;
      case 'mode':
        this.rise({ x: 0.5, cls: 'fx-md fx-mono', color: '#FFFFFF',
          text: ev.mode === 'remote' ? 'REMOTE' : 'LOCAL', sub: ev.mode === 'remote' ? 'the app controls the face' : 'the robot controls the face' });
        break;
      case 'settings':
        this.rise({ x: 0.5, cls: 'fx-sm', color: '#9AA0AA', text: ev.open ? 'SETTINGS' : 'SETTINGS CLOSED', sub: ev.open ? 'opened on the robot' : '' });
        break;
      case 'error':
        this.rise({ x: 0.5, cls: 'fx-sm fx-mono', color: '#FF3B3B', text: 'ERROR', sub: ev.msg + (ev.got != null ? ' (got ' + ev.got + ')' : '') });
        break;
      default:
        this.rise({ x: 0.5, cls: 'fx-sm fx-mono', color: '#9AA0AA', text: String(ev.type || '?') });
    }
  };

  Effects.prototype._add = function (el, ms) {
    var root = this.root;
    while (root.childElementCount >= MAX_ITEMS) root.removeChild(root.firstChild);
    root.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, ms + 100);
  };

  // A label that floats up the whole screen and fades out
  Effects.prototype.rise = function (o) {
    var dur = o.dur || 3200;
    var el = document.createElement('div');
    el.className = 'fx-rise ' + (o.cls || '');
    el.style.left = (o.x * 100).toFixed(1) + '%';
    el.style.color = o.color;
    el.style.animationDuration = dur + 'ms';
    var t = document.createElement('div'); t.className = 'fx-text'; t.textContent = o.text; el.appendChild(t);
    if (o.sub) { var s = document.createElement('div'); s.className = 'fx-sub'; s.textContent = o.sub; el.appendChild(s); }
    this._add(el, dur);
  };

  // Ring at the bottom edge, where the robot "touches" the screen
  Effects.prototype.ripple = function (x, color) {
    var el = document.createElement('div');
    el.className = 'fx-ripple';
    el.style.left = (x * 100).toFixed(1) + '%';
    el.style.borderColor = color;
    this._add(el, 900);
  };

  // Sparks that shoot up with a little spread
  Effects.prototype.burst = function (x, color, n) {
    for (var i = 0; i < n; i++) {
      var el = document.createElement('div');
      el.className = 'fx-spark';
      el.style.left = (x * 100 + (Math.random() - 0.5) * 30).toFixed(1) + '%';
      el.style.background = color;
      el.style.animationDuration = (1200 + Math.random() * 1400) + 'ms';
      el.style.animationDelay = (Math.random() * 300) + 'ms';
      this._add(el, 3000);
    }
  };

  // Matrix columns rising from the bottom (hacker mode)
  Effects.prototype.matrix = function (ms) {
    var cols = Math.min(28, Math.max(10, Math.floor(window.innerWidth / 48)));
    for (var i = 0; i < cols; i++) {
      var el = document.createElement('div');
      el.className = 'fx-matrix';
      el.style.left = ((i + 0.5) / cols * 100).toFixed(1) + '%';
      var s = '';
      for (var k = 0; k < 14; k++) s += '0123456789ABCDEF'[Math.floor(Math.random() * 16)] + '\n';
      el.textContent = s;
      var d = ms * (0.5 + Math.random() * 0.5);
      el.style.animationDuration = d + 'ms';
      el.style.animationDelay = (Math.random() * 600) + 'ms';
      this._add(el, d + 700);
    }
  };

  ShifraBot.Effects = Effects;
})();
