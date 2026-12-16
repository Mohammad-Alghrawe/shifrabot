// ShifraBot — draws a struct Face on a 480×320 canvas, the same way ShifraBot.ino draws it.
// Coordinates, sizes and timings are copied from renderFace() / renderHacker() in the firmware.
(function () {
  'use strict';
  var Face = ShifraBot.Face, M = Face.MOOD, FX = Face.FX;

  var BG = '#000000', BLUSH = '#FF5A8A';
  var HK_GREEN = '#00FF66', HK_DIM = '#0B6A30', HK_DARK = '#053A1C', HK_HEAD = '#B8FFD0', HK_RED = '#FF2244';
  var HK_LINES = ['> whoami', '> root', '> sudo su', '> ssh shifrabot', '> ping 8.8.8.8', '> decrypting...', '> access granted', '> hack --all'];
  var HEX_CH = '0123456789ABCDEF';
  var RAIN_COLS = 36;

  // Font stand-ins for the LovyanGFX fonts
  var F_SANS_B12 = 'bold 23px Arial, Helvetica, sans-serif';   // FreeSansBold12pt7b
  var F_MONO9 = '18px "Courier New", Courier, monospace';      // FreeMono9pt7b
  var F_MONO_B12 = 'bold 24px "Courier New", Courier, monospace'; // FreeMonoBold12pt7b
  var F_FONT0 = 'bold 10px "Courier New", Courier, monospace';  // Font0 (6×8)

  // EYES sprite 440×160 at (20,30), MOUTH sprite 200×60 at (140,215)
  var EYES = { x: 20, y: 30, w: 440, h: 160 }, MOUTH = { x: 140, y: 215, w: 200, h: 60 };

  function rnd(a, b) { if (b === undefined) { b = a; a = 0; } return a + Math.floor(Math.random() * (b - a)); }
  function idiv(a, b) { return Math.trunc(a / b); }   // C integer division
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fill();
  }
  function ellipse(g, cx, cy, rx, ry) { g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
  // LovyanGFX fillArc: ring between two radii, angles in degrees, 0° = right, clockwise (y down)
  function fillArc(g, x, y, r0, r1, a0, a1) {
    var d = Math.PI / 180;
    g.beginPath();
    g.arc(x, y, Math.max(r0, r1), a0 * d, a1 * d, false);
    g.arc(x, y, Math.min(r0, r1), a1 * d, a0 * d, true);
    g.closePath();
    g.fill();
  }
  function tri(g, x0, y0, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fill(); }

  function FaceRenderer(canvas) {
    this.canvas = canvas;
    canvas.width = 480; canvas.height = 320;
    this.g = canvas.getContext('2d');
    this.lookX = 0; this.lookY = 0;
    this.lastHk = -1;
    this.rainY = []; this.rainSpeed = [];
    this.hkLine = 0; this.hkChars = 0; this.hkNext = 0;
    this.hkBarNext = 0; this.hexStrip = ''; this.status = '';
    this.trans = null;          // ACCESS GRANTED / LOGOUT transition in progress
    this.brightness = 1;        // 0..1, applied by the caller as a CSS filter
    this.initRain();
  }

  FaceRenderer.prototype.initRain = function () {
    for (var i = 0; i < RAIN_COLS; i++) { this.rainY[i] = rnd(-160, 160); this.rainSpeed[i] = rnd(3, 9); }
  };

  // Call ~30 times a second. `now` in ms.
  FaceRenderer.prototype.render = function (f, now) {
    var g = this.g;
    var hk = f.mood === M.HACKER;

    // Entering / leaving hacker mode plays a glitch transition (~1.4 s), like glitchTransition()
    if (this.lastHk !== -1 && (hk ? 1 : 0) !== this.lastHk) {
      if (hk) { this.initRain(); this.hkLine = 0; this.hkChars = 0; this.hkNext = 0; }
      this.trans = { t0: now, msg: hk ? 'ACCESS GRANTED' : 'LOGOUT', col: hk ? HK_GREEN : Face.PALETTE[f.eye_color & 7] };
      this.hkBarNext = 0;
    }
    if (this.lastHk === -1 && hk) this.initRain();
    this.lastHk = hk ? 1 : 0;

    var m = f.mood <= M.HACKER ? f.mood : M.NEUTRAL;
    var eb = m === M.SLEEP ? idiv(f.brightness, 5) : f.brightness;
    this.brightness = Math.sqrt(eb / 255);   // perceived backlight level

    if (this.trans) { if (this.drawTransition(now)) return; }

    // Smooth gaze (pixels): look_x ±100 → ±35 px, look_y ±100 → ±15 px
    var tx = clamp(f.look_x, -100, 100) * 0.35, ty = clamp(f.look_y, -100, 100) * 0.15;
    this.lookX += (tx - this.lookX) * 0.25;
    this.lookY += (ty - this.lookY) * 0.25;

    g.fillStyle = BG; g.fillRect(0, 0, 480, 320);
    if (hk) this.renderHacker(f, now); else this.renderNormal(f, m, now);
  };

  FaceRenderer.prototype.renderNormal = function (f, m, now) {
    var g = this.g, col = Face.PALETTE[f.eye_color & 7];
    var open = Math.min(f.eye_open, 100) / 100;
    var w = 110, h = 120;
    if (m === M.SURPRISED) { w = 124; h = 140; }

    var cy = 80 + Math.trunc(this.lookY);
    var lx = 110 + Math.trunc(this.lookX), rx = 330 + Math.trunc(this.lookX);
    var lo = (f.effect & FX.WINK_L) ? 0.08 : open;
    var ro = (f.effect & FX.WINK_R) ? 0.08 : open;

    this.sprite(EYES, function () {
      drawEye(g, lx, cy, w, h, lo, true, m, col);
      drawEye(g, rx, cy, w, h, ro, false, m, col);
    });
    this.sprite(MOUTH, function () { drawMouth(g, m, col); });

    if (m === M.HAPPY || (f.effect & FX.BLUSH)) {
      g.fillStyle = BLUSH; ellipse(g, 60, 255, 34, 16); ellipse(g, 420, 255, 34, 16);
    }
    if (m === M.SLEEP) {
      g.fillStyle = col; g.font = F_SANS_B12; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('z Z z', 390, 4);
    }
    var txt = Face.displayText(f);
    if (txt) {
      g.save(); g.beginPath(); g.rect(0, 0, 365, 30); g.clip();
      g.fillStyle = col; g.font = F_SANS_B12; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, 182, 16);
      g.restore();
    }
  };

  function drawEye(g, cx, cy, w, h, open, isLeft, m, col) {
    g.fillStyle = col;
    if (m === M.SLEEP) { roundRect(g, cx - idiv(w, 2), cy + idiv(h, 4), w, 8, 4); return; }
    var hh = Math.trunc(h * open);
    if (hh < 8) hh = 8;
    var r = idiv(hh < w ? hh : w, 4) + 2;
    roundRect(g, cx - idiv(w, 2), cy - idiv(hh, 2), w, hh, r);
    if (hh < 20) return;
    g.fillStyle = BG;
    if (m === M.HAPPY) {                       // ^ ^
      ellipse(g, cx, cy + idiv(hh, 2) + 8, Math.trunc(w * 0.62), Math.trunc(hh * 0.6));
    } else if (m === M.ANNOYED) {              // angry brows
      var top = cy - idiv(hh, 2) - 2, drop = Math.trunc(hh * 0.45), L = cx - idiv(w, 2) - 2, R = cx + idiv(w, 2) + 2;
      if (isLeft) tri(g, L, top, R, top, R, top + drop);
      else tri(g, L, top, R, top, L, top + drop);
    }
  }

  function drawMouth(g, m, col) {
    g.fillStyle = col;
    switch (m) {
      case M.HAPPY: fillArc(g, 100, 8, 44, 36, 20, 160); break;
      case M.ANNOYED: fillArc(g, 100, 58, 30, 23, 215, 325); break;
      case M.SURPRISED: ellipse(g, 100, 30, 15, 19); g.fillStyle = BG; ellipse(g, 100, 30, 8, 12); break;
      case M.SLEEP: roundRect(g, 85, 30, 30, 6, 3); break;
      default: roundRect(g, 70, 28, 60, 8, 4);
    }
  }

  // Draw inside a "sprite" rectangle with its own origin and clipping
  FaceRenderer.prototype.sprite = function (r, fn) {
    var g = this.g;
    g.save(); g.translate(r.x, r.y); g.beginPath(); g.rect(0, 0, r.w, r.h); g.clip();
    fn(); g.restore();
  };

  // ---------------- hacker mode ----------------
  FaceRenderer.prototype.renderHacker = function (f, now) {
    var self = this, g = this.g;
    var glitch = (f.effect & FX.GLITCH) || rnd(40) === 0;
    var col = (glitch && rnd(3) === 0) ? HK_RED : HK_GREEN;
    var open = Math.min(f.eye_open, 100) / 100;
    var cy = 80 + Math.trunc(this.lookY);
    var lx = 110 + Math.trunc(this.lookX), rx = 330 + Math.trunc(this.lookX);
    var lo = (f.effect & FX.WINK_L) ? 0.1 : open;
    var ro = (f.effect & FX.WINK_R) ? 0.1 : open;

    this.sprite(EYES, function () {
      self.drawRain();
      self.drawHackerEye(lx, cy, 116, 120, lo, glitch, col);
      self.drawHackerEye(rx, cy, 116, 120, ro, glitch, col);
    });
    this.sprite(MOUTH, function () { self.drawHackerMouth(now, col, f.effect & FX.DENIED); });

    // top strip: "> message", or a moving HEX bar when there is no message
    if (now >= this.hkBarNext) {
      this.hkBarNext = now + 250;
      var hex = '';
      for (var i = 0; i < 26; i++) { var v = rnd(256); hex += (v < 16 ? '0' : '') + v.toString(16).toUpperCase() + ' '; }
      this.hexStrip = hex;
      this.status = 'ShifraBot//SEC   CPU ' + String(rnd(12, 97)).padStart(2, ' ') + '%   NET:' + (this.net || 'UP') + '   MODE: H4CK3R';
    }
    var txt = Face.displayText(f);
    g.textAlign = 'left';
    if (txt) {
      g.font = F_MONO9; g.textBaseline = 'middle'; g.fillStyle = HK_GREEN; g.fillText('> ' + txt, 8, 16);
    } else {
      g.font = F_FONT0; g.textBaseline = 'top'; g.fillStyle = HK_DIM; g.fillText(this.hexStrip, 8, 10);
    }
    g.font = F_FONT0; g.textBaseline = 'top'; g.fillStyle = HK_GREEN; g.fillText(this.status, 8, 300);
  };

  FaceRenderer.prototype.drawRain = function () {
    var g = this.g;
    g.font = F_FONT0; g.textAlign = 'left'; g.textBaseline = 'top';
    for (var i = 0; i < RAIN_COLS; i++) {
      var x = i * 12 + 2;
      for (var k = 0; k < 7; k++) {
        var y = this.rainY[i] - k * 10;
        if (y < -10 || y > 160) continue;
        var ch;
        if (k === 0) { ch = HEX_CH[rnd(16)]; g.fillStyle = HK_HEAD; }
        else {
          var hsh = (Math.imul(i, 2654435761) ^ Math.imul(idiv(y, 10), 40503)) >>> 0;
          ch = ((hsh >>> 5) % 4 === 0) ? HEX_CH[(hsh >>> 9) & 15] : String.fromCharCode(48 + ((hsh >>> 3) & 1));
          g.fillStyle = k < 3 ? HK_DIM : HK_DARK;
        }
        g.fillText(ch, x, y);
      }
      this.rainY[i] += this.rainSpeed[i];
      if (this.rainY[i] - 70 > 160) { this.rainY[i] = rnd(-60, 0); this.rainSpeed[i] = rnd(3, 9); }
    }
  };

  FaceRenderer.prototype.drawHackerEye = function (cx, cy, w, h, open, glitch, col) {
    var g = this.g;
    var hh = Math.trunc(h * 0.62 * open);
    if (hh < 6) hh = 6;
    var top = cy - idiv(hh, 2);
    g.fillStyle = col;
    for (var y = 0; y < hh; y += 4) {            // CRT scanlines
      var off = (glitch && rnd(4) === 0) ? rnd(-12, 13) : 0;
      g.fillRect(cx - idiv(w, 2) + off, top + y, w, 3);
    }
    if (hh > 20) {                                // square pupil
      var px = cx + Math.trunc(this.lookX * 0.6) - 9;
      g.fillStyle = BG; g.fillRect(px, top + idiv(hh, 4), 18, idiv(hh, 2));
    }
  };

  FaceRenderer.prototype.drawHackerMouth = function (now, col, denied) {
    var g = this.g;
    g.font = F_MONO9; g.textAlign = 'left'; g.textBaseline = 'middle';
    if (denied) { g.fillStyle = HK_RED; g.fillText('ACCESS DENIED', 8, 30); return; }
    var line = HK_LINES[this.hkLine];
    if (now > this.hkNext) {
      if (this.hkChars < line.length) {
        this.hkChars++;
        this.hkNext = now + (this.hkChars === line.length ? 1400 : rnd(40, 110));
      } else {
        this.hkLine = (this.hkLine + 1) % HK_LINES.length;
        this.hkChars = 0; this.hkNext = now + 200;
        line = HK_LINES[this.hkLine];
      }
    }
    var buf = line.slice(0, this.hkChars);
    g.fillStyle = col; g.fillText(buf, 8, 30);
    if (Math.floor(now / 300) % 2) g.fillRect(8 + g.measureText(buf).width + 2, 22, 10, 16);   // blinking cursor
  };

  // Returns true while the transition owns the screen
  FaceRenderer.prototype.drawTransition = function (now) {
    var g = this.g, t = this.trans, dt = now - t.t0;
    var GLITCH_MS = 12 * 30, TYPE_MS = t.msg.length * 45, HOLD_MS = 700;
    if (dt < GLITCH_MS) {                         // random bars, drawn on top of the last frame
      for (var b = 0; b < 8; b++) {
        var r = rnd(3);
        g.fillStyle = r === 0 ? HK_RED : (rnd(2) ? t.col : BG);
        g.fillRect(rnd(-40, 40), rnd(0, 320), 480, rnd(2, 18));
      }
      return true;
    }
    if (dt < GLITCH_MS + TYPE_MS + HOLD_MS) {     // message typed letter by letter
      var n = Math.min(t.msg.length, 1 + Math.floor((dt - GLITCH_MS) / 45));
      g.fillStyle = BG; g.fillRect(0, 0, 480, 320);
      g.font = F_MONO_B12; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = t.col;
      var x0 = 240 - g.measureText(t.msg).width / 2;
      g.fillText(t.msg.slice(0, n), x0, 160);
      return true;
    }
    this.trans = null;
    return false;
  };

  // ---------------- the quiz screen — same layout as renderQuizScreen() in ShifraBot.ino ----------------
  //   header y 0..30 · question y 34..120 (centred, wrapped) · answers: 2×2 boxes, A B on top, C D below
  var QZ = { bx: [6, 244], by: [126, 222], bh: [92, 94], bw: 230 };
  var F_SANS_B9 = 'bold 17px Arial, Helvetica, sans-serif';    // FreeSansBold9pt7b
  var F_SANS_9 = '17px Arial, Helvetica, sans-serif';          // FreeSans9pt7b
  var F_SANS_B24 = 'bold 44px Arial, Helvetica, sans-serif';   // FreeSansBold24pt7b
  var QZ_QFONTS = [{ f: F_SANS_B12, lh: 27, max: 3 }, { f: F_SANS_B9, lh: 21, max: 4 }, { f: F_SANS_9, lh: 21, max: 4 }];
  var QZ_OFONTS = [{ f: F_SANS_B12, lh: 25, max: 3 }, { f: F_SANS_B9, lh: 20, max: 4 }, { f: F_SANS_9, lh: 19, max: 4 }];
  var PAL = Face.PALETTE;

  // word-wrap with the current font, like qzWrap() in the firmware
  function wrap(g, s, maxW, maxLines) {
    var words = String(s).split(' ').filter(Boolean), lines = [], cur = '', i = 0;
    while (i < words.length) {
      var w = words[i], t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width <= maxW) { cur = t; i++; continue; }
      if (!cur) {                                   // one word wider than the line: cut it
        var k = w.length;
        while (k > 1 && g.measureText(w.slice(0, k)).width > maxW) k--;
        cur = w.slice(0, k); words[i] = w.slice(k);
      }
      lines.push(cur); cur = '';
      if (lines.length === maxLines) return { lines: lines, more: true };
    }
    if (cur) { if (lines.length === maxLines) return { lines: lines, more: true }; lines.push(cur); }
    return { lines: lines, more: false };
  }
  // the biggest font that fits the box; the last one cuts with ".."
  function fitText(g, s, w, h, fonts) {
    var r, k;
    for (k = 0; k < fonts.length; k++) {
      g.font = fonts[k].f;
      r = wrap(g, s, w, Math.min(fonts[k].max, Math.floor(h / fonts[k].lh)));
      if (!r.more) break;
    }
    if (k === fonts.length) {
      k--;
      var L = r.lines[r.lines.length - 1] || '';
      while (L.length && g.measureText(L + '..').width > w) L = L.slice(0, -1);
      r.lines[r.lines.length - 1] = L + '..';
    }
    return { lines: r.lines, font: fonts[k].f, lh: fonts[k].lh, level: k, cut: !!r.more };
  }
  function drawFitted(g, s, x, y, w, h, center, col, fonts) {
    var t = fitText(g, s, w, h, fonts), top = y + (h - t.lines.length * t.lh) / 2;
    g.font = t.font; g.fillStyle = col; g.textBaseline = 'top'; g.textAlign = center ? 'center' : 'left';
    t.lines.forEach(function (l, i) { g.fillText(l, center ? x + w / 2 : x, top + i * t.lh + 3); });
    return t;
  }

  // s = { phase: 'intro'|'question'|'reveal', i, n, score, q: {q, o, a}, pick }
  FaceRenderer.prototype.renderQuiz = function (s) {
    var g = this.g, acc = PAL[0];
    this.brightness = 1;
    this.lastHk = -1;
    g.fillStyle = BG; g.fillRect(0, 0, 480, 320);
    if (s.phase === 'intro') {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = F_SANS_B24; g.fillStyle = acc; g.fillText('QUIZ', 240, 95);
      g.font = F_SANS_B12; g.fillStyle = '#FFFFFF'; g.fillText(s.n + ' questions', 240, 155);
      g.font = F_SANS_9; g.fillStyle = '#9AA0AA';
      g.fillText('Read the question, then tap your answer', 240, 205);
      g.fillText('Hold 1.5 s anywhere to stop', 240, 232);
      return;
    }
    var q = s.q;
    g.font = F_SANS_B9; g.textBaseline = 'middle';
    g.textAlign = 'left'; g.fillStyle = '#9AA0AA'; g.fillText('Question ' + (s.i + 1) + ' / ' + s.n, 10, 14);
    g.textAlign = 'right'; g.fillStyle = PAL[1]; g.fillText('Score ' + s.score, 470, 14);
    g.fillStyle = '#262B38'; g.fillRect(10, 26, 460, 3);
    g.fillStyle = acc; g.fillRect(10, 26, Math.floor(460 * s.i / Math.max(1, s.n)), 3);
    drawFitted(g, q.q, 12, 34, 456, 86, true, '#FFFFFF', QZ_QFONTS);
    for (var k = 0; k < q.o.length; k++) {
      var x = QZ.bx[k % 2], y = QZ.by[k >> 1], w = QZ.bw, h = QZ.bh[k >> 1];
      var fill = '#1A1E29', border = '#2E3445', badge = acc, txt = '#FFFFFF';
      if (s.phase === 'reveal') {
        if (k === q.a) { fill = '#0F3D1E'; border = '#39FF6A'; badge = '#39FF6A'; }
        else if (k === s.pick) { fill = '#3D1010'; border = '#FF3B3B'; badge = '#FF3B3B'; }
        else { txt = '#9AA0AA'; badge = '#3A3F4A'; }
      }
      g.fillStyle = border; roundRect(g, x, y, w, h, 10);
      g.fillStyle = fill; roundRect(g, x + 2, y + 2, w - 4, h - 4, 9);
      g.fillStyle = badge; roundRect(g, x + 8, y + (h - 28) / 2, 28, 28, 6);
      g.font = F_SANS_B12; g.fillStyle = BG; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('ABCD'[k], x + 22, y + h / 2 + 1);
      drawFitted(g, q.o[k], x + 44, y + 6, w - 52, h - 12, false, txt, QZ_OFONTS);
    }
  };
  // for the tests: how a question would be laid out (font level 0 = biggest, cut = text did not fit)
  FaceRenderer.prototype.quizLayout = function (q) {
    var g = this.g, out = { q: fitText(g, q.q, 456, 86, QZ_QFONTS), o: [] };
    for (var k = 0; k < q.o.length; k++) out.o.push(fitText(g, q.o[k], QZ.bw - 52, QZ.bh[k >> 1] - 12, QZ_OFONTS));
    return out;
  };

  ShifraBot.FaceRenderer = FaceRenderer;
})();
