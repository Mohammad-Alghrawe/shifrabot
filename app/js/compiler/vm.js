// ShifraBot — runs a program checked by cc.js, one statement at a time.
//
// The whole program lives in 64 KB of byte memory (little-endian, like the ESP32):
//   0x0000 NULL zone · 0x0100 strings · 0x1000 face (23 bytes) · 0x1100 globals · 0x8000 heap · 0xC000..0xFFFF stack
// The heap (malloc/free) keeps a list of blocks, so it can name every heap bug: overflow, use after free,
// double free, freeing a non-malloc address, and leaks at the end.
// run() is a generator. It yields:
//   {t:'step', line, pos, end, depth}  before each statement (the debugger pauses here)
//   {t:'sleep', ms}                     sleep_ms(), delay(), blink()
//   {t:'touch'}                         wait_touch(): resume with next(touchCode)
// Runtime errors are thrown as {shifra:true, runtime:true, msg, hint, line, pos, end}.
(function () {
  'use strict';
  var SH = window.ShifraBot;
  var C = SH.C, MAP = C.MAP, Face = SH.Face;
  var BRK = 1, CONT = 2, RET = 3;
  var MAX_DEPTH = 200;
  // sensors (read_battery, read_temp): the app or a mission test sets them through io.sensor(name)
  var SENSOR_DEFAULTS = { battery: 87, temp: 22 };

  function hex(v, w) { var s = (v >>> 0).toString(16).toUpperCase(); while (s.length < (w || 4)) s = '0' + s; return '0x' + s; }

  function VM(program, io) {
    this.p = program;
    this.io = io || {};
    this.mem = new Uint8Array(MAP.SIZE);
    this.dv = new DataView(this.mem.buffer);
    this.sp = MAP.STACK_TOP;
    this.frames = [];
    this.touches = [];
    this.notes = {};
    this.writes = [];          // [addr, size] since the memory viewer last looked
    this.steps = 0;
    this.cur = null;           // the statement being run
    this.seed = 1;
    this.heap = { next: MAP.HEAP, blocks: [], n: 0, frees: 0, bytes: 0 };
    this.t0 = this.now();
    var self = this;
    program.strings.forEach(function (s) { self.mem.set(s.bytes, s.addr); });
    this.mem.set(Face.encode(Face.defaults()), MAP.FACE);
  }
  var V = VM.prototype;
  VM.hex = hex;
  VM.SENSOR_DEFAULTS = SENSOR_DEFAULTS;

  V.now = function () { return this.io.now ? this.io.now() : Date.now(); };
  V.out = function (s, kind) { if (this.io.out) this.io.out(s, kind || 'out'); };
  V.sensor = function (name) {
    var v = this.io.sensor ? this.io.sensor(name) : null;
    return v == null ? SENSOR_DEFAULTS[name] : v | 0;
  };

  V.err = function (msg, n, hint) {
    var e = new Error(msg), at = (n && n.pos != null) ? n : this.cur;
    e.shifra = true; e.runtime = true; e.hint = hint || '';
    if (at) { e.line = at.line; e.pos = at.pos; e.end = at.end; }
    throw e;
  };

  // ---------------- memory ----------------
  V.chk = function (a, size, write, n) {
    var end = a + size;
    if (a < MAP.NULL_END) {
      this.err('Your program ' + (write ? 'wrote to' : 'read from') + ' address ' + hex(a) + ' — that is a NULL pointer.', n,
        'A pointer that is NULL (0) doesn\'t point to any variable yet. Give it an address first, like p = &x;');
    }
    if (end > MAP.SIZE || a < 0) this.err('Address ' + hex(a, 8) + ' is outside the robot\'s memory (64 KB, 0x0000..0xFFFF).', n,
      'A pointer has a wrong value. Check where it was set.');
    if (a < MAP.RODATA_END) {
      if (write) this.err('Your program tried to change a string literal at ' + hex(a) + ' (strings like "hi" are read-only).', n,
        'Copy the text into an array first: char s[16]; strcpy(s, "hi");');
      if (a >= this.p.rodataEnd) this.err('Address ' + hex(a) + " doesn't belong to any variable.", n);
      return;
    }
    if (end > MAP.FACE + MAP.FACE_SIZE && a < MAP.FACE_GUARD_END) {
      var off = Math.max(a, MAP.FACE + MAP.FACE_SIZE) - MAP.FACE;
      this.err('Your program ' + (write ? 'wrote' : 'read') + ' byte +' + off + ' of face (address ' + hex(MAP.FACE + off) +
        '), but struct Face has only 23 bytes (+0 .. +22).', n,
        'face.message[16] is still inside face (it is face.mood), but going further leaves the struct. Check your index or loop limit.');
    }
    if (a >= MAP.HEAP && a < MAP.HEAP_END) return this.chkHeap(a, size, write, n);
    if (a >= MAP.GLOBALS && a < MAP.HEAP && end > this.p.globalsEnd) {
      this.err('Address ' + hex(Math.max(a, this.p.globalsEnd)) + " doesn't belong to any variable.", n,
        'An index or pointer went past the end of your last global variable. Check array sizes and loop limits.');
    }
  };
  // ---------------- heap ----------------
  V.blockAt = function (a) {          // the block that contains address a (live or freed), or null
    var b = this.heap.blocks;
    for (var i = b.length - 1; i >= 0; i--) if (a >= b[i].addr && a < b[i].addr + Math.max(b[i].size, 1)) return b[i];
    return null;
  };
  V.chkHeap = function (a, size, write, n) {
    var b = this.blockAt(a), verb = write ? 'wrote' : 'read';
    if (b && b.freed) this.err('Use after free: your program ' + verb + ' heap memory at ' + hex(a) + ' that was freed at line ' + b.freeLine + '.', n,
      'After free(p) the block is no longer yours. Set p = NULL; right after free, and don\'t use it again.');
    if (b && a + size <= b.addr + b.size) return;
    if (b) this.err('Heap buffer overflow: your program ' + verb + ' byte +' + (b.addr + b.size - a > 0 ? b.size : a - b.addr) + ' of a block of ' + b.size + ' bytes (malloc at line ' + b.line + ').', n,
      'The block has bytes +0 .. +' + (b.size - 1) + '. Did you forget the \\0 in malloc(len + 1), or multiply by sizeof?');
    var prev = null;
    this.heap.blocks.forEach(function (x) { if (x.addr <= a && (!prev || x.addr > prev.addr)) prev = x; });
    if (prev && a < prev.addr + prev.size + 8) this.err('Heap buffer overflow: your program ' + verb + ' byte +' + (a - prev.addr) + ' of a block of ' + prev.size + ' bytes (malloc at line ' + prev.line + ').', n,
      'The block has bytes +0 .. +' + (prev.size - 1) + '. Check your loop limit, or malloc one more byte for the \\0.');
    this.err('Address ' + hex(a) + ' is in the heap, but no malloc() gave it to you.', n, 'Use only pointers that malloc() returned (or that point inside such a block).');
  };
  V.malloc = function (size, n, zero) {
    var H = this.heap, need = ((size + 7) & ~7) + 8;      // 8 bytes of gap after every block catch overflows
    if (size < 0 || size > MAP.HEAP_END - MAP.HEAP) return 0;
    var addr = 0;
    if (H.next + need <= MAP.HEAP_END) { addr = H.next; H.next += need; }
    else {                                                // full: reuse the first freed block that is big enough
      for (var i = 0; i < H.blocks.length; i++) {
        var o = H.blocks[i];
        if (o.freed && ((o.size + 7) & ~7) >= size) { addr = o.addr; H.blocks.splice(i, 1); break; }
      }
      if (!addr) return 0;                                // out of memory → NULL, like the real malloc
    }
    H.bytes += size;
    H.blocks.push({ addr: addr, size: size, line: n ? n.line : 0, pos: n ? n.pos : 0, end: n ? n.end : 0, id: ++H.n, freed: false });
    H.blocks.sort(function (x, y) { return x.addr - y.addr; });
    this.mem.fill(zero ? 0 : 0xBE, addr, addr + size);   // malloc doesn't clean: 0xBE is "garbage"
    this.touch(addr, size);
    return addr;
  };
  V.free = function (p, n) {
    if (!p) return;
    var b = this.blockAt(p);
    if (!b || (p < MAP.HEAP || p >= MAP.HEAP_END)) this.err('free(' + hex(p) + '): that address didn\'t come from malloc().', n,
      p >= MAP.STACK_BASE ? 'It points to a local variable on the stack. Only free what malloc() gave you.' : 'Only free what malloc() gave you.');
    if (b.freed) this.err('Double free: this block (malloc at line ' + b.line + ') was already freed at line ' + b.freeLine + '.', n,
      'Free every block exactly once. Setting p = NULL; after free(p) prevents this (free(NULL) does nothing).');
    if (p !== b.addr) this.err('free() needs the exact address that malloc() returned, but this one is +' + (p - b.addr) + ' inside the block.', n,
      'Keep the original pointer in a variable, and move a second pointer instead.');
    b.freed = true; b.freeLine = n ? n.line : 0; this.heap.frees++;
    this.touch(b.addr, Math.max(b.size, 1));
  };
  V.leaks = function () { return this.heap.blocks.filter(function (b) { return !b.freed; }); };

  V.touch = function (a, size) {
    if (this.writes.length < 4096) this.writes.push(a, size);
    if (a < MAP.FACE + MAP.FACE_SIZE && a + size > MAP.FACE) this.faceWritten = true;
  };
  V.load = function (a, ty, n) {
    this.chk(a, ty.size, false, n);
    var d = this.dv;
    switch (ty.k) {
      case 'int':
        if (ty.size === 1) return ty.signed ? d.getInt8(a) : d.getUint8(a);
        if (ty.size === 2) return ty.signed ? d.getInt16(a, true) : d.getUint16(a, true);
        return ty.signed ? d.getInt32(a, true) : d.getUint32(a, true);
      case 'float': return ty.size === 4 ? d.getFloat32(a, true) : d.getFloat64(a, true);
      case 'ptr': return d.getUint32(a, true);
    }
    this.err('Cannot read a ' + C.typeName(ty) + ' here.', n);
  };
  V.store = function (a, ty, v, n) {
    this.chk(a, ty.size, true, n);
    var d = this.dv;
    switch (ty.k) {
      case 'int':
        if (ty.bool) v = v ? 1 : 0;
        if (ty.size === 1) d.setUint8(a, v & 0xFF);
        else if (ty.size === 2) d.setUint16(a, v & 0xFFFF, true);
        else d.setUint32(a, v >>> 0, true);
        break;
      case 'float': if (ty.size === 4) d.setFloat32(a, v, true); else d.setFloat64(a, v, true); break;
      case 'ptr': d.setUint32(a, v >>> 0, true); break;
      default: this.err('Cannot write a ' + C.typeName(ty) + ' here.', n);
    }
    this.touch(a, ty.size);
  };
  V.copy = function (dst, src, size, n) {
    if (!size) return;
    this.chk(src, size, false, n); this.chk(dst, size, true, n);
    this.mem.copyWithin(dst, src, src + size);
    this.touch(dst, size);
  };
  V.fill = function (dst, val, size, n) {
    if (!size) return;
    this.chk(dst, size, true, n);
    this.mem.fill(val & 0xFF, dst, dst + size);
    this.touch(dst, size);
  };
  V.readStr = function (a, n, max) {
    var bytes = [];
    for (var i = 0; ; i++) {
      if (max != null && i >= max) break;
      this.chk(a + i, 1, false, n);
      var b = this.mem[a + i];
      if (!b) break;
      if (i > 4096) this.err('This text has no \\0 at its end, so C doesn\'t know where it stops.', n);
      bytes.push(b);
    }
    return bytes;
  };
  V.writeBytes = function (a, bytes, n) {
    if (!bytes.length) return;
    this.chk(a, bytes.length, true, n);
    this.mem.set(bytes, a);
    this.touch(a, bytes.length);
  };
  function decode(bytes) {
    var s = String.fromCharCode.apply(null, bytes);
    try { return decodeURIComponent(escape(s)); } catch (e) { return s; }
  }
  function encode(s) {
    var u = unescape(encodeURIComponent(s)), b = [];
    for (var i = 0; i < u.length; i++) b.push(u.charCodeAt(i));
    return b;
  }

  V.fp = function () { return this.frames.length ? this.frames[this.frames.length - 1].fp : MAP.STACK_TOP; };
  V.addrOf = function (sym) { return sym.storage === 'global' ? sym.addr : this.fp() + sym.off; };

  // ---------------- values ----------------
  function conv(v, from, to) {
    if (to.k === 'void') return 0;
    if (to.k === 'float') return to.size === 4 ? Math.fround(v) : v;
    if (to.k === 'ptr') return v >>> 0;
    if (to.bool) return v ? 1 : 0;
    if (from && from.k === 'float') { if (!isFinite(v)) v = 0; v = Math.trunc(v); }
    if (to.size === 1) return to.signed ? (v << 24) >> 24 : v & 0xFF;
    if (to.size === 2) return to.signed ? (v << 16) >> 16 : v & 0xFFFF;
    return to.signed ? v | 0 : v >>> 0;
  }
  VM.conv = conv;

  V.arith = function (o, a, b, ty, n) {
    if (ty.k === 'float') {
      var f;
      switch (o) {
        case '+': f = a + b; break; case '-': f = a - b; break; case '*': f = a * b; break; case '/': f = a / b; break;
        case '==': return +(a === b); case '!=': return +(a !== b); case '<': return +(a < b);
        case '>': return +(a > b); case '<=': return +(a <= b); case '>=': return +(a >= b);
      }
      return ty.size === 4 ? Math.fround(f) : f;
    }
    var r;
    switch (o) {
      case '+': r = a + b; break;
      case '-': r = a - b; break;
      case '*': r = Math.imul(a, b); break;
      case '/': if (b === 0) this.err('Division by zero: ' + srcOf(this, n) + ' divides by 0.', n, 'Check that the number you divide by is never 0, for example with an if.');
        r = Math.trunc(a / b); break;
      case '%': if (b === 0) this.err('Division by zero: % 0 has no answer.', n); r = a % b; break;
      case '<<': r = a << (b & 31); break;
      case '>>': r = ty.signed ? a >> (b & 31) : a >>> (b & 31); break;
      case '&': r = a & b; break; case '|': r = a | b; break; case '^': r = a ^ b; break;
      case '==': return +(a === b); case '!=': return +(a !== b); case '<': return +(a < b);
      case '>': return +(a > b); case '<=': return +(a <= b); case '>=': return +(a >= b);
    }
    return ty.signed ? r | 0 : r >>> 0;
  };
  function srcOf(vm, n) { return n && n.pos != null ? vm.p.source.slice(n.pos, n.end) : 'this'; }

  // a value changed when it was stored into a smaller type → note it once per place in the code
  V.note = function (n, before, after, ty, what) {
    var key = n.pos + ':' + n.end;
    if (this.notes[key]) return;
    this.notes[key] = 1;
    var msg = Number.isInteger(before)
      ? before + " doesn't fit in " + C.typeName(ty) + ' (' + C.rangeOf(ty) + '), so ' + what + ' became ' + after + '.'
      : C.typeName(ty) + ' has no decimals, so ' + (Math.round(before * 1000) / 1000) + ' became ' + after + '.';
    this.out({ msg: msg, line: n.line, pos: n.pos, end: n.end }, 'note');
  };

  // ---------------- expressions ----------------
  V.lv = function* (n) {
    switch (n.op) {
      case 'var': return this.addrOf(n.sym);
      case 'str': return n.addr;
      case 'deref': return (yield* this.ev(n.e)) >>> 0;
      case 'member': return ((yield* this.lv(n.e)) + n.off) >>> 0;
    }
    this.err('Internal: not an lvalue', n);
  };

  V.ev = function* (n) {
    var a, b, v, t;
    switch (n.op) {
      case 'num': return n.v;
      case 'var': case 'deref': case 'member': case 'str':
        a = yield* this.lv(n);
        if (n.ty.k === 'struct' || n.ty.k === 'array') return a;
        return this.load(a, n.ty, n);
      case 'decay': case 'addr': return yield* this.lv(n.e);
      case 'conv':
        v = yield* this.ev(n.e);
        t = conv(v, n.from, n.ty);
        if (n.note && t !== v) this.note(n, v, t, n.ty, n.note);
        return t;
      case 'bin':
        a = yield* this.ev(n.l); b = yield* this.ev(n.r);
        return this.arith(n.o, a, b, n.oty, n);
      case 'ptradd':
        a = yield* this.ev(n.p); b = yield* this.ev(n.i);
        return (a + (n.neg ? -b : b) * n.scale) >>> 0;
      case 'ptrdiff':
        a = yield* this.ev(n.l); b = yield* this.ev(n.r);
        return Math.trunc((a - b) / n.scale) | 0;
      case 'and': return (yield* this.ev(n.l)) ? ((yield* this.ev(n.r)) ? 1 : 0) : 0;
      case 'or': return (yield* this.ev(n.l)) ? 1 : ((yield* this.ev(n.r)) ? 1 : 0);
      case 'not': return (yield* this.ev(n.e)) ? 0 : 1;
      case 'neg': v = yield* this.ev(n.e); return n.ty.k === 'float' ? -v : conv(-v, null, n.ty);
      case 'bnot': v = yield* this.ev(n.e); return conv(~v, null, n.ty);
      case 'cond': return (yield* this.ev(n.c)) ? yield* this.ev(n.a) : yield* this.ev(n.b);
      case 'comma': yield* this.ev(n.l); return yield* this.ev(n.r);
      case 'assign':
        a = yield* this.lv(n.t); v = yield* this.ev(n.e);
        this.store(a, n.ty, v, n);
        return conv(v, n.ty, n.ty);
      case 'scopy':
        a = yield* this.lv(n.t); b = yield* this.ev(n.e);
        this.copy(a, b, n.size, n);
        return a;
      case 'opassign': {
        a = yield* this.lv(n.t);
        var old = this.load(a, n.ty, n), nv;
        b = yield* this.ev(n.e);
        if (n.isPtr) nv = (old + (n.o === '+' ? b : -b) * n.scale) >>> 0;
        else {
          var r = this.arith(n.o, conv(old, n.ty, n.oty), b, n.oty, n);
          nv = conv(r, n.oty, n.ty);
          if (nv !== r && n.ty.k === 'int' && !n.ty.bool) this.note(n, r, nv, n.ty, srcOf(this, n.t));
        }
        this.store(a, n.ty, nv, n);
        return nv;
      }
      case 'incdec': {
        a = yield* this.lv(n.t);
        var o = this.load(a, n.ty, n), x;
        if (n.ty.k === 'ptr') x = (o + n.d * n.scale) >>> 0;
        else if (n.ty.k === 'float') x = conv(o + n.d, null, n.ty);
        else {
          x = conv(o + n.d, null, n.ty);
          if (x !== o + n.d && !n.ty.bool) this.note(n, o + n.d, x, n.ty, srcOf(this, n.t));
        }
        this.store(a, n.ty, x, n);
        return n.post ? o : x;
      }
      case 'call': {
        var args = [];
        for (var i = 0; i < n.args.length; i++) args.push(yield* this.ev(n.args[i].op === 'sarg' ? n.args[i].e : n.args[i]));
        return yield* this.callFn(n.fn.def ? this.p.funcs[n.name] : null, args, n);
      }
      case 'bcall': return yield* this.builtin(n);
      case 'sarg': return yield* this.ev(n.e);
    }
    this.err('Internal: unknown expression ' + n.op, n);
  };

  // ---------------- functions ----------------
  V.callFn = function* (f, args, n) {
    if (!f) this.err("The function '" + n.name + "' has no body.", n);
    if (this.frames.length >= MAX_DEPTH) this.err('Too many function calls inside each other (more than ' + MAX_DEPTH + ').', n,
      'Does a function call itself forever? A recursive function needs a case where it stops.');
    var saved = this.sp;
    var fp = (this.sp - f.frameSize) & ~7;
    if (fp < MAP.STACK_BASE) this.err('Stack overflow: the stack (16 KB) is full.', n, 'Too many calls inside each other, or local arrays that are too big.');
    this.sp = fp;
    var frame = { fn: f, fp: fp, top: saved, callLine: n ? n.line : 0, callPos: n ? n.pos : 0 };
    this.frames.push(frame);
    for (var i = 0; i < f.params.length; i++) {
      var p = f.params[i], arg = n ? n.args[i] : null;
      if (arg && arg.op === 'sarg') this.copy(fp + p.off, args[i], p.ty.size, arg);
      else this.store(fp + p.off, p.ty, args[i], arg || n);
    }
    this.ret = undefined;
    var r = yield* this.exec(f.body);
    var v = r === RET ? this.ret : undefined;
    this.frames.pop();
    this.sp = saved;
    if (f.ty.ret.k === 'void') return 0;
    return v === undefined ? 0 : v;
  };

  // ---------------- statements ----------------
  V.step = function (s, pos, end, line) {
    this.steps++;
    var ev = { t: 'step', line: line || s.line, pos: pos != null ? pos : s.pos, end: end != null ? end : s.end, depth: this.frames.length };
    this.cur = ev;
    return ev;
  };

  V.exec = function* (s) {
    var r, i, v;
    switch (s.s) {
      case 'block':
        for (i = 0; i < s.body.length; i++) { r = yield* this.exec(s.body[i]); if (r) return r; }
        return 0;
      case 'expr':
        yield this.step(s);
        yield* this.ev(s.e);
        return 0;
      case 'decl':
        yield this.step(s, s.items[0].pos, s.items[s.items.length - 1].end);
        for (i = 0; i < s.items.length; i++) {
          var it = s.items[i];
          yield* this.runOps(this.addrOf(it.sym), it.ops);
        }
        return 0;
      case 'if':
        yield this.step(s, s.pos, s.hend);
        if (yield* this.ev(s.c)) return yield* this.exec(s.a);
        if (s.b) return yield* this.exec(s.b);
        return 0;
      case 'while':
        for (;;) {
          yield this.step(s, s.pos, s.hend);
          if (!(yield* this.ev(s.c))) return 0;
          r = yield* this.exec(s.body);
          if (r === BRK) return 0;
          if (r === RET) return r;
        }
      case 'do':
        for (;;) {
          r = yield* this.exec(s.body);
          if (r === BRK) return 0;
          if (r === RET) return r;
          yield this.step(s, s.cpos, s.cend, s.cline);
          if (!(yield* this.ev(s.c))) return 0;
        }
      case 'for':
        if (s.init) yield* this.exec(s.init);
        for (;;) {
          if (s.c) {
            yield this.step(s, s.cpos, s.cend);
            if (!(yield* this.ev(s.c))) return 0;
          }
          r = yield* this.exec(s.body);
          if (r === BRK) return 0;
          if (r === RET) return r;
          if (s.step) { yield this.step(s, s.spos, s.send); yield* this.ev(s.step); }
          else if (!s.c) yield this.step(s, s.pos, s.pos + 3);   // for (;;) still gets a step per turn
        }
      case 'switch':
        yield this.step(s, s.pos, s.e.end);
        v = yield* this.ev(s.e);
        i = s.map[v] != null ? s.map[v] : s.def;
        if (i == null) return 0;
        for (; i < s.body.length; i++) {
          r = yield* this.exec(s.body[i]);
          if (r === BRK) return 0;
          if (r) return r;
        }
        return 0;
      case 'case': case 'default': return 0;
      case 'break': yield this.step(s); return BRK;
      case 'continue': yield this.step(s); return CONT;
      case 'return':
        yield this.step(s);
        this.ret = s.e ? yield* this.ev(s.e) : undefined;
        return RET;
    }
    this.err('Internal: unknown statement ' + s.s);
  };

  V.runOps = function* (base, ops) {
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i];
      switch (o.o) {
        case 'zero': this.fill(base + o.off, 0, o.size); break;
        case 'bytes': this.writeBytes(base + o.off, o.bytes); break;
        case 'store': this.store(base + o.off, o.ty, yield* this.ev(o.e), o.e); break;
        case 'copy': this.copy(base + o.off, yield* this.ev(o.e), o.size, o.e); break;
      }
    }
  };

  // The whole program: globals, then main()
  V.run = function* () {
    for (var i = 0; i < this.p.ginit.length; i++) {
      var g = this.p.ginit[i];
      yield* this.runOps(g.sym.addr, g.ops);
    }
    var args = [];
    if (this.p.main.params.length === 2) args = this.pushArgs(this.io.args || []);
    var r = yield* this.callFn(this.p.main, args, null);
    var self = this, lk = this.leaks();
    lk.forEach(function (b) {
      self.out({ msg: 'Memory leak: ' + b.size + ' byte' + (b.size === 1 ? '' : 's') + ' from malloc at line ' + b.line + ' were never freed.', line: b.line, pos: b.pos, end: b.end,
        hint: 'Every malloc() needs one free() when you are done with the block.' }, 'note');
    });
    return r;
  };

  // argv: the strings and the pointer array go on top of the stack, above main's frame (like a real OS)
  V.pushArgs = function (list) {
    var self = this, strs = [this.io.argv0 || './a.out'].concat(list), addrs = [];
    strs.forEach(function (s) {
      var b = encode(String(s)).concat([0]);
      self.sp -= b.length; self.mem.set(b, self.sp); addrs.push(self.sp);
    });
    this.sp &= ~3;
    this.sp -= (addrs.length + 1) * 4;
    var argv = this.sp;
    addrs.forEach(function (a, i) { self.dv.setUint32(argv + i * 4, a, true); });
    this.dv.setUint32(argv + addrs.length * 4, 0, true);
    this.sp &= ~7;
    this.argv = { lo: this.sp, hi: MAP.STACK_TOP, argv: argv, argc: strs.length };
    return [strs.length, argv];
  };

  // ---------------- helper functions ----------------
  V.rand15 = function () {   // same LCG as many C libraries
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
    return (this.seed >>> 16) & 0x7FFF;
  };

  V.builtin = function* (n) {
    var a = [], i;
    for (i = 0; i < n.args.length; i++) a.push(yield* this.ev(n.args[i]));
    var F = MAP.FACE;
    switch (n.name) {
      case 'sleep_ms': case 'delay':
        if (a[0] > 600000) this.err('sleep_ms(' + a[0] + ') would wait more than 10 minutes.', n, 'sleep_ms takes milliseconds: 1000 = 1 second.');
        yield { t: 'sleep', ms: a[0] };
        return 0;
      case 'millis': return (this.now() - this.t0) >>> 0;
      case 'random':
        if (a[1] <= a[0]) this.err('random(' + a[0] + ', ' + a[1] + ') needs the second number to be bigger.', n, 'random(min, max) gives a number from min to max-1.');
        return a[0] + Math.floor(Math.random() * (a[1] - a[0]));
      case 'rand': return this.rand15();
      case 'srand': this.seed = a[0] >>> 0; return 0;
      case 'abs': return Math.abs(a[0]) | 0;
      case 'printf': {
        var s = this.format(a[0], a, 1, n);
        this.out(decode(s));
        return s.length;
      }
      case 'sprintf': {
        var s2 = this.format(a[1], a, 2, n);
        this.writeBytes(a[0], s2.concat([0]), n);
        return s2.length;
      }
      case 'snprintf': {
        var s3 = this.format(a[2], a, 3, n), cap = a[1];
        if (cap > 0) this.writeBytes(a[0], s3.slice(0, cap - 1).concat([0]), n);
        return s3.length;
      }
      case 'puts': this.out(decode(this.readStr(a[0], n)) + '\n'); return 1;
      case 'putchar': this.out(decode([a[0] & 0xFF])); return a[0] & 0xFF;
      case 'strlen': return this.readStr(a[0], n).length;
      case 'strcpy': {      // no bounds check — exactly like C (that's the overflow lesson)
        var src = this.readStr(a[1], n);
        this.writeBytes(a[0], src.concat([0]), n);
        return a[0];
      }
      case 'strncpy': {
        var sb = this.readStr(a[1], n, a[2]), out = sb.slice(0, a[2]);
        while (out.length < a[2]) out.push(0);
        this.writeBytes(a[0], out, n);
        return a[0];
      }
      case 'strcat': {
        var d = this.readStr(a[0], n), add = this.readStr(a[1], n);
        this.writeBytes(a[0] + d.length, add.concat([0]), n);
        return a[0];
      }
      case 'strcmp': case 'strncmp': {
        var max = n.name === 'strncmp' ? a[2] : Infinity;
        for (i = 0; i < max; i++) {
          this.chk(a[0] + i, 1, false, n); this.chk(a[1] + i, 1, false, n);
          var x = this.mem[a[0] + i], y = this.mem[a[1] + i];
          if (x !== y) return x < y ? -1 : 1;
          if (!x) return 0;
        }
        return 0;
      }
      case 'memset': this.fill(a[0], a[1], a[2], n); return a[0];
      case 'memcpy': this.copy(a[0], a[1], a[2], n); return a[0];
      case 'blink': {        // close and open the eyes in 160 ms, like the robot's own blink
        var open = this.mem[F + 19], full = Math.min(open, 100);
        var frames = [0.66, 0.33, 0, 0.33, 0.66];
        for (i = 0; i < frames.length; i++) {
          this.mem[F + 19] = Math.round(frames[i] * full); this.touch(F + 19, 1);
          yield { t: 'sleep', ms: 32 };
        }
        this.mem[F + 19] = open; this.touch(F + 19, 1);
        return 0;
      }
      case 'face_reset':
        this.writeBytes(F, Array.prototype.slice.call(Face.encode(Face.defaults())), n);
        return 0;
      case 'get_touch': return this.touches.length ? this.touches.shift() : 0;
      case 'wait_touch':
        if (this.touches.length) return this.touches.shift();
        return (yield { t: 'touch' }) | 0;
      case 'read_battery': return Math.max(0, Math.min(100, this.sensor('battery')));
      case 'read_temp': return this.sensor('temp');
      case 'write': {
        var cnt = a[2] | 0;
        if (cnt < 0) return -1;
        if (cnt > 65536) this.err('write(' + a[0] + ', …, ' + cnt + ') asks for too many bytes.', n, 'The last value is how many bytes to write.');
        if (a[0] !== 1 && a[0] !== 2) return -1;            // only stdout (1) and stderr (2) are open
        if (cnt === 0) return 0;
        this.chk(a[1], cnt, false, n);
        var wb = Array.prototype.slice.call(this.mem, a[1], a[1] + cnt);
        this.out(decode(wb), a[0] === 2 ? 'stderr' : 'out');
        return cnt;
      }
      case 'put_char': this.out(decode([a[0] & 0xFF])); return 0;
      case 'put_str': this.out(decode(this.readStr(a[0], n))); return 0;
      case 'put_nbr': this.out(String(a[0] | 0)); return 0;
      case 'face_send': {     // your own 23-byte struct → the robot (Build your own ShifraBot)
        var fsz = a[1] >>> 0;
        if (fsz !== MAP.FACE_SIZE) this.err('face_send: your struct is ' + fsz + ' bytes, but the robot’s face is exactly ' + MAP.FACE_SIZE + '.', n,
          fsz > MAP.FACE_SIZE ? 'Some field is bigger than one byte — mood, look_x … effect must be uint8_t / int8_t.' : 'A field is missing, or message isn’t char message[16].');
        if (!a[0]) this.err('face_send(NULL, …): there is no struct at address 0.', n, 'Pass the address of your struct: face_send(&me, sizeof(me));');
        this.copy(F, a[0], fsz, n);
        return 0;
      }
      case 'malloc': return this.malloc(a[0], n, false);
      case 'calloc': return this.malloc(Math.imul(a[0], a[1]) >>> 0, n, true);
      case 'free': this.free(a[0] >>> 0, n); return 0;
    }
    this.err('Unknown helper ' + n.name, n);
  };

  // printf-style formatting → array of bytes
  V.format = function (fmtAddr, args, first, n) {
    var f = this.readStr(fmtAddr, n), out = [], ai = first;
    var self = this;
    function next() { return ai < args.length ? args[ai++] : 0; }
    function pad(s, width, left, zero) {
      if (s.length >= width) return s;
      if (left) return s + ' '.repeat(width - s.length);
      if (zero) {
        var sign = /^[-+ ]/.test(s) ? s[0] : '', pre = /^[-+ ]?0[xX]/.test(s) ? s.slice(sign.length, sign.length + 2) : '';
        var body = s.slice(sign.length + pre.length);
        return sign + pre + '0'.repeat(width - s.length) + body;
      }
      return ' '.repeat(width - s.length) + s;
    }
    for (var i = 0; i < f.length; i++) {
      if (f[i] !== 37) { out.push(f[i]); continue; }       // '%'
      var m = /^%([-+ 0#]*)(\*|\d+)?(?:\.(\*|\d*))?(hh|h|ll|l|z)?([diouxXcspfeEgG%])/.exec(String.fromCharCode.apply(null, f.slice(i, i + 24)));
      if (!m) { out.push(37); continue; }
      i += m[0].length - 1;
      var fl = m[1], w = m[2] === '*' ? next() : +(m[2] || 0), pr = m[3] === '*' ? next() : (m[3] != null ? +(m[3] || 0) : null);
      var c = m[5], len = m[4] || '', s, v;
      if (c === '%') { out.push(37); continue; }
      v = next();
      switch (c) {
        case 'd': case 'i':
          v = len === 'hh' ? (v << 24) >> 24 : len === 'h' ? (v << 16) >> 16 : v | 0;
          s = String(Math.abs(v));
          if (pr != null) while (s.length < pr) s = '0' + s;
          s = (v < 0 ? '-' : fl.indexOf('+') >= 0 ? '+' : fl.indexOf(' ') >= 0 ? ' ' : '') + s;
          break;
        case 'u': case 'x': case 'X': case 'o':
          v = len === 'hh' ? v & 0xFF : len === 'h' ? v & 0xFFFF : v >>> 0;
          s = v.toString(c === 'u' ? 10 : c === 'o' ? 8 : 16);
          if (c === 'X') s = s.toUpperCase();
          if (pr != null) while (s.length < pr) s = '0' + s;
          if (fl.indexOf('#') >= 0 && v && c !== 'u') s = (c === 'o' ? '0' : c === 'x' ? '0x' : '0X') + s;
          break;
        case 'c': s = String.fromCharCode(v & 0xFF); break;
        case 's': {
          var bs = v ? self.readStr(v >>> 0, n, pr) : encode('(null)');
          s = String.fromCharCode.apply(null, bs);
          break;
        }
        case 'p': s = hex(v); break;
        case 'f': case 'e': case 'E': case 'g': case 'G': {
          var p2 = pr == null ? 6 : pr;
          if (!isFinite(v)) s = isNaN(v) ? 'nan' : (v < 0 ? '-inf' : 'inf');
          else if (c === 'f') s = v.toFixed(p2);
          else if (c === 'e' || c === 'E') s = v.toExponential(p2).replace(/e([+-])(\d)$/, 'e$10$2');
          else s = String(Number(v.toPrecision(p2 || 1)));
          if (c === 'E' || c === 'G') s = s.toUpperCase();
          if (v >= 0 && fl.indexOf('+') >= 0) s = '+' + s;
          break;
        }
      }
      s = pad(s, w, fl.indexOf('-') >= 0, fl.indexOf('0') >= 0 && c !== 's' && c !== 'c' && (pr == null || /[feEgG]/.test(c)));
      for (var k = 0; k < s.length; k++) out.push(s.charCodeAt(k) & 0xFF);
    }
    return out;
  };

  // ---------------- for the app ----------------
  V.faceBytes = function () { return this.mem.slice(MAP.FACE, MAP.FACE + MAP.FACE_SIZE); };
  V.pokeFace = function (bytes) { this.mem.set(bytes, MAP.FACE); this.touch(MAP.FACE, MAP.FACE_SIZE); };
  V.pushTouch = function (code) { if (this.touches.length < 8) this.touches.push(code); };
  V.takeWrites = function () { var w = this.writes; this.writes = []; return w; };

  SH.VM = VM;
})();
