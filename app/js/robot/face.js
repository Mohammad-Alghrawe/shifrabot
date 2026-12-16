// ShifraBot — struct Face (23 bytes, protocol v1). Single source of truth for the layout.
// Classic script (no ES modules) so the app also works when opened from file://.
var ShifraBot = window.ShifraBot || {};
window.ShifraBot = ShifraBot;

(function () {
  'use strict';

  var Face = {
    SIZE: 23,
    PROTO: 1,

    // offset, size, C type — used by the panel's hex view (and the memory viewer in phase 3)
    FIELDS: [
      { name: 'message',    offset: 0,  size: 16, type: 'char[16]' },
      { name: 'mood',       offset: 16, size: 1,  type: 'uint8_t' },
      { name: 'look_x',     offset: 17, size: 1,  type: 'int8_t' },
      { name: 'look_y',     offset: 18, size: 1,  type: 'int8_t' },
      { name: 'eye_open',   offset: 19, size: 1,  type: 'uint8_t' },
      { name: 'eye_color',  offset: 20, size: 1,  type: 'uint8_t' },
      { name: 'brightness', offset: 21, size: 1,  type: 'uint8_t' },
      { name: 'effect',     offset: 22, size: 1,  type: 'uint8_t' }
    ],

    MOOD: { NEUTRAL: 0, HAPPY: 1, ANNOYED: 2, SURPRISED: 3, SLEEP: 4, HACKER: 5 },
    MOOD_NAMES: ['neutral', 'happy', 'annoyed', 'surprised', 'sleep', 'hacker'],

    FX: { BLUSH: 0x01, WINK_L: 0x02, WINK_R: 0x04, GLITCH: 0x08, DENIED: 0x10 },
    FX_NAMES: ['FX_BLUSH', 'FX_WINK_L', 'FX_WINK_R', 'FX_GLITCH', 'FX_DENIED'],

    // eye_color index → colour (values > 7 use the low 3 bits, like the firmware)
    PALETTE: ['#00E5FF', '#39FF6A', '#FF4FD8', '#FFA21F', '#FF3B3B', '#FFE83B', '#FFFFFF', '#9B6BFF'],
    PALETTE_NAMES: ['cyan', 'green', 'pink', 'orange', 'red', 'yellow', 'white', 'purple'],

    // Same values the robot uses after `release` (with default settings)
    defaults: function () {
      return { message: '', mood: 0, look_x: 0, look_y: 0, eye_open: 100, eye_color: 0, brightness: 180, effect: 0 };
    },

    // Object → 23 raw bytes. message is copied like strncpy(dst, src, 16).
    encode: function (f) {
      var b = new Uint8Array(23);
      var s = String(f.message || '');
      for (var i = 0; i < 16 && i < s.length; i++) b[i] = s.charCodeAt(i) & 0xFF;
      b[16] = f.mood & 0xFF;
      b[17] = f.look_x & 0xFF;       // int8 → two's complement byte
      b[18] = f.look_y & 0xFF;
      b[19] = f.eye_open & 0xFF;
      b[20] = f.eye_color & 0xFF;
      b[21] = f.brightness & 0xFF;
      b[22] = f.effect & 0xFF;
      return b;
    },

    // 23 raw bytes → object. `message` stops at the first \0 (max 16 chars, no \0 needed).
    // `messageRaw` keeps all 16 bytes for the hex view.
    decode: function (bytes) {
      var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      var msg = '';
      for (var i = 0; i < 16 && b[i]; i++) msg += String.fromCharCode(b[i]);
      return {
        message: msg,
        messageRaw: b.slice(0, 16),
        mood: b[16],
        look_x: (b[17] << 24) >> 24,
        look_y: (b[18] << 24) >> 24,
        eye_open: b[19],
        eye_color: b[20],
        brightness: b[21],
        effect: b[22]
      };
    },

    // The text the robot actually shows in the top strip (non-printable → '?')
    displayText: function (f) {
      var raw = f.messageRaw || Face.encode(f).slice(0, 16);
      var out = '';
      for (var i = 0; i < 16 && raw[i]; i++) {
        var c = raw[i];
        out += (c >= 32 && c < 127) ? String.fromCharCode(c) : '?';
      }
      return out;
    },

    clone: function (f) {
      var c = {};
      for (var k in f) c[k] = (f[k] instanceof Uint8Array) ? f[k].slice() : f[k];
      return c;
    },

    hex: function (bytes) {
      return Array.prototype.map.call(bytes, function (v) { return (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); }).join(' ');
    }
  };

  // Touch zones (screen coordinates 480×320), same rules as the firmware
  Face.zoneAt = function (x, y) {
    if (y > 195 && x < 130) return 'cheek_left';
    if (y > 195 && x > 350) return 'cheek_right';
    if (y > 30 && y < 190) {
      if (Math.abs(x - 130) < 80) return 'eye_left';
      if (Math.abs(x - 350) < 80) return 'eye_right';
    }
    return 'face';
  };

  ShifraBot.Face = Face;

  // Tiny event emitter shared by the links
  ShifraBot.Emitter = function () {
    var h = {};
    this.on = function (ev, fn) { (h[ev] = h[ev] || []).push(fn); return this; };
    this.off = function (ev, fn) { h[ev] = (h[ev] || []).filter(function (x) { return x !== fn; }); };
    this.emit = function (ev, a) { (h[ev] || []).slice().forEach(function (fn) { fn(a); }); };
  };
})();
