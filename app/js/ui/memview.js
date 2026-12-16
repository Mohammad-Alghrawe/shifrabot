// ShifraBot — memory viewer. Shows the bytes of face (each field in its own colour), the program's
// variables (globals + the call stack) with their addresses and values, and hex dumps of the
// globals and stack frames. Hover a variable to light up its bytes. Bytes that just changed flash.
(function () {
  'use strict';
  var Face = ShifraBot.Face, C = ShifraBot.C, MAP = C.MAP;
  var FC = ['f-msg', 'f-mood', 'f-lx', 'f-ly', 'f-open', 'f-color', 'f-bright', 'f-fx'];
  var VARC = ['#7986CB', '#4DB6AC', '#FFB74D', '#BA68C8', '#E57373', '#A1887F', '#64B5F6', '#DCE775', '#F48FB1', '#80CBC4'];
  var ROW = 8;

  function hex(v, w) { var s = (v >>> 0).toString(16).toUpperCase(); while (s.length < (w || 4)) s = '0' + s; return '0x' + s; }
  function h2(v) { return (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function chr(b) { return b >= 32 && b < 127 ? String.fromCharCode(b) : '·'; }
  function cstr(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i];
      s += b === 10 ? '\\n' : b === 9 ? '\\t' : b === 34 ? '\\"' : b === 92 ? '\\\\' : (b >= 32 && b < 127 ? String.fromCharCode(b) : '\\x' + h2(b));
    }
    return '"' + s + '"';
  }

  function MemView(root) {
    var self = this;
    this.root = root;
    this.prev = null;
    this.style = document.createElement('style');
    document.head.appendChild(this.style);
    root.classList.add('mv');
    root.addEventListener('mouseover', function (e) {
      var t = e.target.closest('[data-o]');
      self.style.textContent = t ? '.mv [data-o="' + t.dataset.o + '"]{outline:1px solid #fff;outline-offset:-1px;z-index:1}' : '';
    });
    root.addEventListener('mouseleave', function () { self.style.textContent = ''; });
  }
  var M = MemView.prototype;

  M.reset = function () { this.prev = null; };

  // ---- reading values without throwing ----
  function rd(mem, a, ty) {
    if (a < 0 || a + ty.size > mem.length) return null;
    var dv = new DataView(mem.buffer, mem.byteOffset);
    switch (ty.k) {
      case 'int':
        if (ty.size === 1) return ty.signed ? dv.getInt8(a) : dv.getUint8(a);
        if (ty.size === 2) return ty.signed ? dv.getInt16(a, true) : dv.getUint16(a, true);
        return ty.signed ? dv.getInt32(a, true) : dv.getUint32(a, true);
      case 'float': return ty.size === 4 ? dv.getFloat32(a, true) : dv.getFloat64(a, true);
      case 'ptr': return dv.getUint32(a, true);
    }
    return null;
  }
  // path inside a variable: off → "[2].x"
  function pathIn(ty, off) {
    if (ty.k === 'array') {
      var es = ty.of.size, i = Math.floor(off / es);
      return '[' + i + ']' + pathIn(ty.of, off - i * es);
    }
    if (ty.k === 'struct') {
      for (var k = ty.fields.length - 1; k >= 0; k--) {
        var f = ty.fields[k];
        if (off >= f.offset) return off < f.offset + f.ty.size ? '.' + f.name + pathIn(f.ty, off - f.offset) : ' (padding)';
      }
    }
    if (ty.size > 1 && off) return ' (byte ' + off + ')';
    return '';
  }

  // ---- collect everything that lives in memory ----
  M.layout = function (vm) {
    var p = vm.p, objs = [], ci = 0;
    objs.push({ key: 'face', name: 'face', ty: C.FACE_T, addr: MAP.FACE, face: true });
    p.globals.forEach(function (g) { objs.push({ key: 'g' + g.addr, name: g.label || g.name, ty: g.ty, addr: g.addr, color: VARC[ci++ % VARC.length], scope: g.isStatic ? 'static' : 'global' }); });
    // program arguments (main(int argc, char **argv)): on top of the stack
    if (vm.argv) {
      var A = vm.argv;
      objs.push({ key: 'argv', name: 'argv[]', ty: C.arr(C.ptr(C.ptr(C.T.char)).to, A.argc + 1), addr: A.argv, color: '#B0BEC5', scope: 'args' });
      var s0 = A.argv + (A.argc + 1) * 4;
      objs.push({ key: 'argstr', name: 'argument text', ty: C.arr(C.T.char, A.hi - s0), addr: s0, color: '#B0BEC5', scope: 'args' });
    }
    // heap blocks (malloc): typed by the first pointer variable that points at their start
    var heapObjs = [];
    (vm.heap ? vm.heap.blocks : []).forEach(function (b) {
      heapObjs.push({ key: 'h' + b.id, name: 'malloc #' + b.id + (b.freed ? ' (freed)' : ''), ty: C.arr(C.T.uchar, Math.max(b.size, 1)), addr: b.addr, color: b.freed ? '#616161' : '#FFB74D',
        scope: 'heap', freed: b.freed, block: b });
    });
    var frames = vm.frames, top = frames.length - 1;
    var cur = vm.cur;
    for (var k = top; k >= 0; k--) {
      var fr = frames[k], here = k === top ? (cur ? cur.pos : 0) : frames[k + 1].callPos;
      fr.fn.locals.forEach(function (s) {
        var live = s.isParam || (s.declPos < here && here <= s.scopeEnd);
        if (!live) return;
        objs.push({ key: 'l' + k + '_' + s.off, name: s.name, ty: s.ty, addr: fr.fp + s.off, color: VARC[ci++ % VARC.length], scope: fr.fn.name + '()', frame: k, param: s.isParam });
      });
    }
    // give each heap block the type of a pointer that points at its start (int *p → int[n])
    heapObjs.forEach(function (h) {
      for (var i = 0; i < objs.length; i++) {
        var o = objs[i];
        if (o.ty.k !== 'ptr' || !o.ty.to || !(o.ty.to.size > 0) || o.ty.to.k === 'void') continue;
        if (rd(vm.mem, o.addr, o.ty) !== h.addr) continue;
        var es = o.ty.to.size, n = Math.floor(h.block.size / es);
        if (n >= 1 && n * es === h.block.size) { h.ty = C.arr(o.ty.to, n); break; }
      }
    });
    return objs.concat(heapObjs);
  };

  M.owner = function (objs, a) {
    for (var i = 0; i < objs.length; i++) { var o = objs[i]; if (a >= o.addr && a < o.addr + o.ty.size) return o; }
    return null;
  };
  M.describe = function (vm, objs, v) {
    if (v === 0) return 'NULL';
    var o = this.owner(objs, v);
    if (o) return '→ ' + o.name + pathIn(o.ty, v - o.addr);
    if (vm) for (var i = 0; i < vm.p.strings.length; i++) {
      var s = vm.p.strings[i];
      if (v >= s.addr && v < s.addr + s.bytes.length) return '→ ' + cstr(s.bytes.slice(v - s.addr, -1).slice(0, 12)) + (v > s.addr ? ' (inside a string)' : '');
    }
    if (v < MAP.NULL_END) return '(bad: NULL zone)';
    if (v >= MAP.HEAP && v < MAP.HEAP_END) return '(heap, not a block)';
    return '(not a variable)';
  };

  M.value = function (vm, objs, mem, a, ty, depth) {
    depth = depth || 0;
    if (ty.k === 'int') {
      var v = rd(mem, a, ty);
      if (ty.bool) return v ? 'true' : 'false';
      if (ty.size === 1 && /char/.test(ty.name) && v >= 32 && v < 127) return v + " '" + String.fromCharCode(v) + "'";
      return String(v);
    }
    if (ty.k === 'float') { var f = rd(mem, a, ty); return String(Number(f.toPrecision(ty.size === 4 ? 7 : 12))); }
    if (ty.k === 'ptr') { var p = rd(mem, a, ty); return hex(p) + ' ' + this.describe(vm, objs, p); }
    if (ty.k === 'array') {
      if (ty.of.k === 'int' && ty.of.size === 1 && /char/.test(ty.of.name)) {
        var bytes = [], term = false;
        for (var i = 0; i < ty.len; i++) { var b = mem[a + i]; if (!b) { term = true; break; } bytes.push(b); }
        return cstr(bytes) + (term ? '' : ' (no \\0!)');
      }
      if (depth > 1) return '{…}';
      var parts = [];
      for (var j = 0; j < Math.min(ty.len, 8); j++) parts.push(this.value(vm, objs, mem, a + j * ty.of.size, ty.of, depth + 1));
      return '{' + parts.join(', ') + (ty.len > 8 ? ', …' : '') + '}';
    }
    if (ty.k === 'struct') {
      if (depth > 1) return '{…}';
      var self = this;
      return '{' + ty.fields.slice(0, 6).map(function (fl) { return fl.name + ': ' + self.value(vm, objs, mem, a + fl.offset, fl.ty, depth + 1); }).join(', ') + (ty.fields.length > 6 ? ', …' : '') + '}';
    }
    return '?';
  };

  // ---- rendering ----
  M.cellAttrs = function (o, a) {
    if (!o) return { cls: 'mv-b none', style: '', title: hex(a) + ' (unused)', key: '' };
    if (o.face) {
      var off = a - MAP.FACE, fi = off < 16 ? 0 : off - 15, fd = Face.FIELDS[fi];
      return { cls: 'mv-b ' + FC[fi], style: '', title: hex(a) + ' · face.' + fd.name + (fi === 0 ? '[' + off + ']' : '') + ' (+' + off + ')', key: 'face.' + fd.name };
    }
    return { cls: 'mv-b' + (o.freed ? ' freed' : ''), style: '--c:' + o.color, title: hex(a) + ' · ' + o.name + pathIn(o.ty, a - o.addr), key: o.key };
  };

  M.hexRows = function (mem, from, to, objs, maxRows) {
    var h = '', rows = 0;
    var start = from - (from % ROW);
    for (var r = start; r < to; r += ROW) {
      if (rows++ >= maxRows) { h += '<div class="mv-more">… ' + (to - r) + ' more bytes</div>'; break; }
      h += '<div class="mv-row"><span class="mv-ad">' + hex(r) + '</span>';
      var asc = '';
      for (var a = r; a < r + ROW; a++) {
        if (a < from || a >= to) { h += '<span class="mv-b out"></span>'; asc += ' '; continue; }
        var o = this.owner(objs, a), at = this.cellAttrs(o, a), b = mem[a];
        var chg = this.prev && this.prev[a] !== b ? ' chg' : '';
        h += '<span class="' + at.cls + chg + '"' + (at.style ? ' style="' + at.style + '"' : '') + (at.key ? ' data-o="' + esc(at.key) + '"' : '') + ' title="' + esc(at.title + ' = ' + b) + '">' + h2(b) + '</span>';
        asc += chr(b);
      }
      h += '<span class="mv-asc">' + esc(asc) + '</span></div>';
    }
    return h;
  };

  M.faceSection = function (mem, base, objs, label) {
    var f = Face.decode(mem.slice(base, base + 23));
    var h = '<div class="mv-sec"><div class="mv-h">face <span class="mv-addr">@ ' + hex(MAP.FACE) + '</span><span class="mv-sub">' + (label || 'struct Face · 23 bytes') + '</span></div>';
    h += '<div class="mv-hex">' + this.hexRows(mem, base, base + 23, objs, 4) + '</div>';
    var raw = mem.slice(base, base + 16), term = false;
    for (var i = 0; i < 16; i++) if (!raw[i]) term = true;
    var rows = [
      ['message', 'char[16]', esc(cstr(Array.prototype.slice.call(raw, 0, term ? Array.prototype.indexOf.call(raw, 0) : 16))) + (term ? '' : ' <em>no \\0</em>')],
      ['mood', 'uint8_t', f.mood + ' · ' + (Face.MOOD_NAMES[f.mood] || 'unknown (drawn as neutral)')],
      ['look_x', 'int8_t', f.look_x + (Math.abs(f.look_x) > 100 ? ' <em>(robot uses ' + (f.look_x > 0 ? 100 : -100) + ')</em>' : '')],
      ['look_y', 'int8_t', f.look_y + (Math.abs(f.look_y) > 100 ? ' <em>(robot uses ' + (f.look_y > 0 ? 100 : -100) + ')</em>' : '')],
      ['eye_open', 'uint8_t', f.eye_open + (f.eye_open > 100 ? ' <em>(= 100)</em>' : '')],
      ['eye_color', 'uint8_t', f.eye_color + ' <i class="mv-sw" style="background:' + Face.PALETTE[f.eye_color & 7] + '"></i>' + Face.PALETTE_NAMES[f.eye_color & 7] + (f.eye_color > 7 ? ' <em>(' + f.eye_color + ' & 7)</em>' : '')],
      ['brightness', 'uint8_t', String(f.brightness)],
      ['effect', 'uint8_t', '0x' + h2(f.effect) + ' ' + Face.FX_NAMES.filter(function (n, b) { return f.effect & (1 << b); }).map(function (n) { return n.replace('FX_', ''); }).join(' | ')]
    ];
    h += '<table class="mv-t">';
    rows.forEach(function (r, i) {
      var fd = Face.FIELDS[i];
      h += '<tr data-o="face.' + r[0] + '" class="' + FC[i] + '"><td><i class="mv-dot"></i>' + r[0] + '</td><td class="mv-ty">' + r[1] + '</td><td class="mv-off">+' + fd.offset + '</td><td class="mv-val">' + r[2] + '</td></tr>';
    });
    return h + '</table></div>';
  };

  // Idle: just the robot's current struct
  M.showFace = function (bytes) {
    var mem = new Uint8Array(MAP.SIZE);
    mem.set(bytes, MAP.FACE);
    var objs = [{ key: 'face', name: 'face', ty: C.FACE_T, addr: MAP.FACE, face: true }];
    var h = this.faceSection(mem, MAP.FACE, objs, 'the robot\'s struct now');
    h += '<div class="mv-empty">Run or step a program to see its variables, globals and stack here.</div>';
    this.root.innerHTML = h;
    var p = this.prev || new Uint8Array(MAP.SIZE);
    p.set(bytes, MAP.FACE); this.prev = p;
  };

  M.showVM = function (vm) {
    var mem = vm.mem, objs = this.layout(vm), self = this;
    var h = this.faceSection(mem, MAP.FACE, objs);

    // variables
    var vars = objs.filter(function (o) { return !o.face; });
    h += '<div class="mv-sec"><div class="mv-h">Variables</div>';
    if (!vars.length) h += '<div class="mv-empty">No variables yet.</div>';
    else {
      h += '<table class="mv-t mv-vars">';
      var lastScope = null;
      vars.forEach(function (o) {
        var sc = o.scope === 'global' || o.scope === 'static' ? 'globals' : o.scope;
        if (sc !== lastScope) { h += '<tr class="mv-scope"><td colspan="4">' + esc(sc) + '</td></tr>'; lastScope = sc; }
        h += '<tr data-o="' + o.key + '" style="--c:' + o.color + '"><td><i class="mv-dot"></i>' + esc(o.name) + '</td><td class="mv-ty">' + esc(C.typeName(o.ty)) +
          '</td><td class="mv-off">' + hex(o.addr) + '</td><td class="mv-val">' + esc(self.value(vm, objs, mem, o.addr, o.ty)) + '</td></tr>';
      });
      h += '</table>';
    }
    h += '</div>';

    // globals hex
    if (vm.p.globalsEnd > MAP.GLOBALS) {
      h += '<div class="mv-sec"><div class="mv-h">Globals <span class="mv-addr">' + hex(MAP.GLOBALS) + '</span><span class="mv-sub">' + (vm.p.globalsEnd - MAP.GLOBALS) + ' bytes</span></div>';
      h += '<div class="mv-hex">' + this.hexRows(mem, MAP.GLOBALS, vm.p.globalsEnd, objs, 32) + '</div></div>';
    }

    // heap blocks
    var hb = objs.filter(function (o) { return o.scope === 'heap'; });
    if (hb.length) {
      h += '<div class="mv-sec"><div class="mv-h">Heap <span class="mv-addr">' + hex(MAP.HEAP) + '</span><span class="mv-sub">' + hb.filter(function (o) { return !o.freed; }).length + ' live block(s)</span></div>';
      hb.slice(-6).forEach(function (o) {
        h += '<div class="mv-fh' + (o.freed ? ' freed' : '') + '">' + esc(o.name) + ' · ' + o.block.size + ' bytes · line ' + o.block.line + ' <span class="mv-addr">' + hex(o.addr) + '</span></div>';
        if (o.block.size) h += '<div class="mv-hex">' + self.hexRows(mem, o.addr, o.addr + o.block.size, objs, 6) + '</div>';
      });
      h += '</div>';
    }

    // stack frames, innermost first
    if (vm.frames.length) {
      h += '<div class="mv-sec"><div class="mv-h">Stack <span class="mv-addr">sp ' + hex(vm.sp) + '</span><span class="mv-sub">grows down from ' + hex(MAP.STACK_TOP) + '</span></div>';
      for (var k = vm.frames.length - 1, shown = 0; k >= 0 && shown < 4; k--, shown++) {
        var fr = vm.frames[k];
        h += '<div class="mv-fh">' + esc(fr.fn.name) + '() <span class="mv-addr">' + hex(fr.fp) + '..' + hex(fr.top - 1) + '</span></div>';
        h += fr.top > fr.fp ? '<div class="mv-hex">' + this.hexRows(mem, fr.fp, fr.top, objs, 16) + '</div>' : '<div class="mv-empty">no local variables</div>';
      }
      if (vm.frames.length > 4) h += '<div class="mv-more">… ' + (vm.frames.length - 4) + ' more frames</div>';
      h += '</div>';
    }

    var st = this.root.scrollTop;
    this.root.innerHTML = h;
    this.root.scrollTop = st;
    if (!this.prev) this.prev = new Uint8Array(MAP.SIZE);
    this.prev.set(mem);
  };

  ShifraBot.MemView = MemView;
})();
