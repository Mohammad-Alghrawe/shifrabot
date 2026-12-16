// ShifraBot — temporary dev panel: edit every field of struct Face by hand, see the raw bytes,
// send them to the robot, and fire fake events to test the effects layer.
// The model is the raw 23 bytes, so anything C code could write (overflow, int8 wrap…) can be tried here.
(function () {
  'use strict';
  var Face = ShifraBot.Face, FX = Face.FX;
  var FIELD_CLASS = ['f-msg', 'f-mood', 'f-lx', 'f-ly', 'f-open', 'f-color', 'f-bright', 'f-fx'];

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function fieldOfByte(i) { return i < 16 ? 0 : i - 15; }

  function Panel(root, opts) {
    this.root = root;
    this.opts = opts;               // {onSend, onGet, onRelease, onFakeEvent}
    this.bytes = Face.encode(Face.defaults());
    this.dirty = false;             // user changed something not yet sent
    this.sendOnce = false;
    this.autoSend = true;
    this.unsafeCopy = false;
    this.blink = null;              // running blink animation {t0, double}
    this.autoBlink = false;
    this.nextAutoBlink = 0;
    this.c = {};
    this.build();
    this.sync();
  }

  Panel.prototype.face = function () { return Face.decode(this.bytes); };

  Panel.prototype.setBytes = function (b) { this.bytes = new Uint8Array(b); this.sync(); };

  Panel.prototype.edit = function (fn) {
    fn(this.bytes); this.dirty = true; this.sync();
    if (this.opts.onEdit) this.opts.onEdit();
  };

  Panel.prototype.setField = function (name, v) {
    var f = Face.FIELDS.filter(function (x) { return x.name === name; })[0];
    this.edit(function (b) { b[f.offset] = v & 0xFF; });
  };

  // message: strncpy(face.message, s, 16) — or strcpy(face.message, s) with "no bounds check"
  Panel.prototype.setMessage = function (s) {
    var unsafe = this.unsafeCopy;
    this.edit(function (b) {
      for (var i = 0; i < 16; i++) b[i] = 0;
      var n = unsafe ? Math.min(s.length, 22) : Math.min(s.length, 16);
      for (i = 0; i < n; i++) b[i] = s.charCodeAt(i) & 0xFF;
      if (unsafe && n >= 16 && n < 23) b[n] = 0;   // strcpy also writes the '\0' … past the array
    });
  };

  // The bytes to send right now (model + running blink animation)
  Panel.prototype.output = function (now) {
    if (!this.blink) return this.bytes;
    var t = now - this.blink.t0;
    if (t >= 160) {
      if (this.blink.double) { this.blink = { t0: now, double: false }; t = 0; }
      else { this.blink = null; this.nextAutoBlink = now + 2500 + Math.random() * 3000; this.dirty = true; return this.bytes; }
    }
    var out = this.bytes.slice();
    out[19] = Math.round(Math.abs(1 - 2 * t / 160) * Math.min(this.bytes[19], 100));
    return out;
  };

  Panel.prototype.isAnimating = function () { return !!this.blink; };
  Panel.prototype.startBlink = function (now, dbl) { this.blink = { t0: now, double: !!dbl }; };

  // Does the app need to send output() now?
  Panel.prototype.wantsSend = function (now) {
    if (this.autoBlink && !this.blink && now > this.nextAutoBlink) this.startBlink(now, Math.random() < 0.2);
    return this.sendOnce || this.blink || (this.autoSend && this.dirty);
  };
  Panel.prototype.markSent = function () { this.sendOnce = false; this.dirty = false; };

  // ---------------- UI ----------------
  Panel.prototype.build = function () {
    var self = this, c = this.c;
    var r = this.root;
    r.innerHTML = '';

    r.appendChild(h('div', { class: 'p-head' }, [
      h('div', { class: 'p-title', text: 'struct Face' }),
      h('div', { class: 'p-note', text: 'Dev panel (temporary) · 23 bytes' })
    ]));

    function row(label, cls, kids) {
      return h('div', { class: 'p-row ' + cls }, [h('label', { class: 'p-label' }, [h('span', { class: 'p-dot' }), label])].concat(kids));
    }
    function num(min, max, onchange) {
      return h('input', { type: 'number', min: min, max: max, class: 'p-num', oninput: function (e) {
        var v = parseInt(e.target.value, 10); if (!isNaN(v)) onchange(v);
      } });
    }
    function range(min, max, onchange) {
      return h('input', { type: 'range', min: min, max: max, class: 'p-range', oninput: function (e) { onchange(parseInt(e.target.value, 10)); } });
    }

    // message
    c.msg = h('input', { type: 'text', class: 'p-text', maxlength: 16, spellcheck: 'false', placeholder: '(empty)',
      oninput: function (e) { self.setMessage(e.target.value); } });
    c.unsafe = h('input', { type: 'checkbox', onchange: function (e) {
      self.unsafeCopy = e.target.checked; c.msg.maxLength = e.target.checked ? 22 : 16;
    } });
    c.msgLen = h('span', { class: 'p-hint' });
    r.appendChild(row('message', 'f-msg', [c.msg]));
    r.appendChild(h('div', { class: 'p-sub' }, [h('label', { class: 'p-check' }, [c.unsafe, ' unsafe strcpy']), c.msgLen]));

    // mood
    c.mood = h('select', { class: 'p-select', onchange: function (e) { self.setField('mood', +e.target.value); } },
      Face.MOOD_NAMES.map(function (n, i) { return h('option', { value: i, text: i + ' ' + n }); }).concat([h('option', { value: -1, text: '? other', disabled: 'disabled' })]));
    c.moodN = num(0, 255, function (v) { self.setField('mood', v); });
    r.appendChild(row('mood', 'f-mood', [c.mood, c.moodN]));

    // look_x / look_y (int8_t: the sliders cover the whole type, the robot clamps to ±100)
    c.lx = range(-128, 127, function (v) { self.setField('look_x', v); }); c.lxN = num(-128, 127, function (v) { self.setField('look_x', v); });
    c.ly = range(-128, 127, function (v) { self.setField('look_y', v); }); c.lyN = num(-128, 127, function (v) { self.setField('look_y', v); });
    r.appendChild(row('look_x', 'f-lx', [c.lx, c.lxN]));
    r.appendChild(row('look_y', 'f-ly', [c.ly, c.lyN]));

    // eye_open
    c.open = range(0, 255, function (v) { self.setField('eye_open', v); }); c.openN = num(0, 255, function (v) { self.setField('eye_open', v); });
    r.appendChild(row('eye_open', 'f-open', [c.open, c.openN]));

    // eye_color
    c.sw = Face.PALETTE.map(function (col, i) {
      return h('button', { class: 'p-sw', title: i + ' ' + Face.PALETTE_NAMES[i], style: 'background:' + col, onclick: function () { self.setField('eye_color', i); } });
    });
    c.colorN = num(0, 255, function (v) { self.setField('eye_color', v); });
    r.appendChild(row('eye_color', 'f-color', [h('div', { class: 'p-sws' }, c.sw), c.colorN]));

    // brightness
    c.br = range(0, 255, function (v) { self.setField('brightness', v); }); c.brN = num(0, 255, function (v) { self.setField('brightness', v); });
    r.appendChild(row('brightness', 'f-bright', [c.br, c.brN]));

    // effect bits
    c.fx = Face.FX_NAMES.map(function (n, bit) {
      return h('input', { type: 'checkbox', onchange: function (e) {
        self.edit(function (b) { b[22] = e.target.checked ? (b[22] | (1 << bit)) : (b[22] & ~(1 << bit)); });
      } });
    });
    c.fxN = h('span', { class: 'p-hint p-mono' });
    r.appendChild(row('effect', 'f-fx', [c.fxN]));
    r.appendChild(h('div', { class: 'p-bits' }, Face.FX_NAMES.map(function (n, i) {
      return h('label', { class: 'p-check' }, [c.fx[i], ' ' + n.replace('FX_', '')]);
    })));

    // raw bytes
    c.hex = [];
    var grid = h('div', { class: 'p-hex' });
    for (var i = 0; i < 23; i++) {
      (function (i) {
        var inp = h('input', { class: 'p-byte ' + FIELD_CLASS[fieldOfByte(i)], maxlength: 2, spellcheck: 'false',
          title: '+' + i + ' ' + Face.FIELDS[fieldOfByte(i)].name,
          onfocus: function (e) { e.target.select(); },
          oninput: function (e) {
            var v = parseInt(e.target.value, 16);
            if (/^[0-9a-fA-F]{1,2}$/.test(e.target.value)) self.edit(function (b) { b[i] = v; });
          },
          onblur: function () { self.sync(); } });
        c.hex.push(inp);
        grid.appendChild(h('div', { class: 'p-cell' }, [h('span', { class: 'p-off', text: i }), inp]));
      })(i);
    }
    r.appendChild(h('div', { class: 'p-section', text: 'Memory (hex, editable)' }));
    r.appendChild(grid);

    // actions
    c.auto = h('input', { type: 'checkbox', checked: 'checked', onchange: function (e) { self.autoSend = e.target.checked; } });
    c.autoBlink = h('input', { type: 'checkbox', onchange: function (e) { self.autoBlink = e.target.checked; self.nextAutoBlink = 0; } });
    r.appendChild(h('div', { class: 'p-actions' }, [
      h('button', { class: 'btn btn-sm btn-primary', text: 'Send', onclick: function () { self.sendOnce = true; } }),
      h('button', { class: 'btn btn-sm', text: 'Blink', onclick: function () { self.startBlink(performance.now(), false); } }),
      h('button', { class: 'btn btn-sm', text: 'Get', title: 'Load the robot’s current struct', onclick: function () { self.opts.onGet(); } }),
      h('button', { class: 'btn btn-sm', text: 'Release', title: 'Give the face back to the robot (local mode)', onclick: function () { self.opts.onRelease(); } }),
      h('button', { class: 'btn btn-sm', text: 'Reset', onclick: function () { self.edit(function (b) { b.set(Face.encode(Face.defaults())); }); } })
    ]));
    r.appendChild(h('div', { class: 'p-sub' }, [
      h('label', { class: 'p-check' }, [c.auto, ' Auto-send']),
      h('label', { class: 'p-check' }, [c.autoBlink, ' Auto-blink (remote)'])
    ]));

    // fake events
    var fakes = [
      ['tap eye', { type: 'touch', gesture: 'tap', zone: 'eye_left', x: 130, y: 110 }],
      ['long', { type: 'touch', gesture: 'long', zone: 'face', x: 240, y: 270 }],
      ['secret', { type: 'secret', code: 'LRLR' }],
      ['hacker on', { type: 'hacker', on: true }],
      ['hacker off', { type: 'hacker', on: false }],
      ['mood', { type: 'mood', mood: 1, name: 'happy' }],
      ['remote', { type: 'mode', mode: 'remote' }],
      ['settings', { type: 'settings', open: true }]
    ];
    r.appendChild(h('div', { class: 'p-section', text: 'Test effects (fake events)' }));
    r.appendChild(h('div', { class: 'p-fakes' }, fakes.map(function (f) {
      return h('button', { class: 'btn btn-sm', text: f[0], onclick: function () { self.opts.onFakeEvent(f[1]); } });
    })));

    // log
    r.appendChild(h('div', { class: 'p-section', text: 'Events' }));
    c.log = h('div', { class: 'p-log' });
    r.appendChild(c.log);
  };

  function setVal(el, v) { if (document.activeElement !== el && String(el.value) !== String(v)) el.value = v; }

  Panel.prototype.sync = function () {
    var c = this.c, b = this.bytes, f = Face.decode(b);
    setVal(c.msg, f.message);
    var shown = Face.displayText(f);
    c.msgLen.textContent = shown.length + '/16' + (b[15] && shown.length === 16 ? ' · no \\0' : '');
    setVal(c.mood, f.mood <= 5 ? f.mood : -1); setVal(c.moodN, f.mood);
    setVal(c.lx, f.look_x); setVal(c.lxN, f.look_x);
    setVal(c.ly, f.look_y); setVal(c.lyN, f.look_y);
    setVal(c.open, f.eye_open); setVal(c.openN, f.eye_open);
    setVal(c.br, f.brightness); setVal(c.brN, f.brightness);
    setVal(c.colorN, f.eye_color);
    c.sw.forEach(function (s, i) { s.classList.toggle('on', (f.eye_color & 7) === i); });
    c.fx.forEach(function (x, i) { x.checked = !!(f.effect & (1 << i)); });
    c.fxN.textContent = '0x' + (f.effect < 16 ? '0' : '') + f.effect.toString(16).toUpperCase();
    for (var i = 0; i < 23; i++) {
      var hx = (b[i] < 16 ? '0' : '') + b[i].toString(16).toUpperCase();
      setVal(c.hex[i], hx);
    }
  };

  Panel.prototype.log = function (ev, dir) {
    var t = new Date();
    var ts = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + ':' + String(t.getSeconds()).padStart(2, '0');
    var line = h('div', { class: 'p-logline' + (dir === 'fake' ? ' fake' : '') }, [
      h('span', { class: 'p-ts', text: ts }), ' ',
      h('span', { text: (dir === 'fake' ? '(test) ' : '') + JSON.stringify(ev) })
    ]);
    this.c.log.insertBefore(line, this.c.log.firstChild);
    while (this.c.log.childElementCount > 40) this.c.log.removeChild(this.c.log.lastChild);
  };

  ShifraBot.Panel = Panel;
})();
