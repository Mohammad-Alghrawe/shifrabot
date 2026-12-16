// ShifraBot — C front end: lexer, #include/#define, parser and type checker.
// Turns the student's source into a checked tree that vm.js runs step by step.
// Classic script (no modules). Everything lives in ShifraBot.C.
//
// Language: a teaching subset of C99 — see tests/test-engine.js and the course for what it covers.
(function () {
  'use strict';
  var SH = window.ShifraBot = window.ShifraBot || {};

  // ---------------- memory map (shared with vm.js and the memory viewer) ----------------
  var MAP = {
    NULL_END: 0x0100,                       // 0x0000..0x00FF: touching it = NULL pointer
    RODATA: 0x0100, RODATA_END: 0x1000,     // string literals (read-only)
    FACE: 0x1000, FACE_SIZE: 23,            // struct Face face — always here
    FACE_GUARD_END: 0x1100,                 // 0x1017..0x10FF: nothing lives here (overflow past face)
    GLOBALS: 0x1100, GLOBALS_END: 0x8000,   // global and static variables
    HEAP: 0x8000, HEAP_END: 0xC000,         // malloc() / free() (16 KB)
    STACK_BASE: 0xC000, STACK_TOP: 0x10000, // the stack grows down from 0x10000
    SIZE: 0x10000
  };

  // ---------------- errors ----------------
  function CErr(msg, at, hint) {
    var e = new Error(msg);
    e.shifra = true; e.hint = hint || '';
    if (at) { e.line = at.line; e.col = at.col; e.pos = at.pos; e.end = at.end; }
    return e;
  }
  function after(t) {   // the spot right after a token (for "missing ;")
    return { line: t.line, col: t.col + (t.end - t.pos), pos: t.end, end: t.end + 1 };
  }
  function show(t) {
    if (!t || t.t === 'eof') return 'the end of the program';
    if (t.t === 'str') return 'a string';
    return "'" + t.text + "'";
  }

  // ---------------- types ----------------
  function tInt(name, size, signed) { return { k: 'int', name: name, size: size, align: size, signed: signed }; }
  var T = {
    void: { k: 'void', name: 'void', size: 0, align: 1 },
    bool: { k: 'int', name: 'bool', size: 1, align: 1, signed: false, bool: true },
    char: tInt('char', 1, true), schar: tInt('signed char', 1, true), uchar: tInt('unsigned char', 1, false),
    short: tInt('short', 2, true), ushort: tInt('unsigned short', 2, false),
    int: tInt('int', 4, true), uint: tInt('unsigned int', 4, false),
    long: tInt('long', 4, true), ulong: tInt('unsigned long', 4, false),
    float: { k: 'float', name: 'float', size: 4, align: 4 },
    double: { k: 'float', name: 'double', size: 8, align: 8 },
    int8: tInt('int8_t', 1, true), uint8: tInt('uint8_t', 1, false),
    int16: tInt('int16_t', 2, true), uint16: tInt('uint16_t', 2, false),
    int32: tInt('int32_t', 4, true), uint32: tInt('uint32_t', 4, false),
    size_t: tInt('size_t', 4, false)
  };
  function ptr(t) { return { k: 'ptr', to: t, size: 4, align: 4 }; }
  function arr(t, n) { return { k: 'array', of: t, len: n, size: n == null ? 0 : t.size * n, align: t.align }; }
  function alignUp(v, a) { return Math.ceil(v / a) * a; }

  function typeName(t) {
    if (!t) return '?';
    switch (t.k) {
      case 'ptr': return t.to.k === 'array' ? typeName(t.to.of) + ' (*)[' + t.to.len + ']' : typeName(t.to) + (t.to.k === 'ptr' ? '*' : ' *');
      case 'array': return typeName(t.of) + '[' + (t.len == null ? '' : t.len) + ']';
      case 'struct': return t.name || 'struct ' + t.tag;
      case 'func': return 'function';
      default: return t.name;
    }
  }
  function isInt(t) { return t.k === 'int'; }
  function isArith(t) { return t.k === 'int' || t.k === 'float'; }
  function isPtr(t) { return t.k === 'ptr'; }
  function isScalar(t) { return t.k === 'int' || t.k === 'float' || t.k === 'ptr'; }
  function same(a, b) {
    if (a === b) return true;
    if (a.k !== b.k) return false;
    switch (a.k) {
      case 'int': return a.size === b.size && a.signed === b.signed && !!a.bool === !!b.bool;
      case 'float': return a.size === b.size;
      case 'ptr': return same(a.to, b.to);
      case 'array': return a.len === b.len && same(a.of, b.of);
      case 'void': return true;
      default: return false;   // structs: only the identical object
    }
  }
  function promote(t) {      // integer promotions
    if (t.k === 'int' && (t.size < 4 || t.bool)) return T.int;
    if (t.k === 'int') return t.signed ? T.int : T.uint;
    return t;
  }
  function usual(a, b) {     // usual arithmetic conversions (int and long are both 32 bits)
    if (a.k === 'float' || b.k === 'float') return (a.size === 8 || b.size === 8 || a.k !== 'float' || b.k !== 'float') ? T.double : T.float;
    a = promote(a); b = promote(b);
    return (!a.signed || !b.signed) ? T.uint : T.int;
  }

  function layoutStruct(st, fields) {
    var off = 0, al = 1;
    fields.forEach(function (f) {
      var a = f.ty.align || 1;
      off = alignUp(off, a); f.offset = off; off += f.ty.size; if (a > al) al = a;
    });
    st.fields = fields; st.align = al; st.size = alignUp(off, al); st.complete = true;
    return st;
  }

  // struct Face — 23 bytes, protocol v1 (all fields are bytes, so there is no padding)
  var FACE_T = layoutStruct({ k: 'struct', tag: 'Face', name: 'Face' }, [
    { name: 'message', ty: arr(T.char, 16) }, { name: 'mood', ty: T.uint8 },
    { name: 'look_x', ty: T.int8 }, { name: 'look_y', ty: T.int8 },
    { name: 'eye_open', ty: T.uint8 }, { name: 'eye_color', ty: T.uint8 },
    { name: 'brightness', ty: T.uint8 }, { name: 'effect', ty: T.uint8 }
  ]);
  if (FACE_T.size !== MAP.FACE_SIZE) throw new Error('struct Face must be 23 bytes');

  // Predefined names (the automatic "shifrabot.h")
  var CONSTS = {
    MOOD_NEUTRAL: 0, MOOD_HAPPY: 1, MOOD_ANNOYED: 2, MOOD_SURPRISED: 3, MOOD_SLEEP: 4, MOOD_HACKER: 5,
    FX_BLUSH: 0x01, FX_WINK_L: 0x02, FX_WINK_R: 0x04, FX_GLITCH: 0x08, FX_DENIED: 0x10,
    COLOR_CYAN: 0, COLOR_GREEN: 1, COLOR_PINK: 2, COLOR_ORANGE: 3, COLOR_RED: 4, COLOR_YELLOW: 5, COLOR_WHITE: 6, COLOR_PURPLE: 7,
    TOUCH_NONE: 0, TOUCH_FACE: 1, TOUCH_EYE_LEFT: 2, TOUCH_EYE_RIGHT: 3, TOUCH_CHEEK_LEFT: 4, TOUCH_CHEEK_RIGHT: 5, TOUCH_LONG: 0x10,
    true: 1, false: 0, RAND_MAX: 32767
  };

  // Helper functions (implemented in vm.js). [return type, parameter types, variadic]
  var cp = ptr(T.char), vp = ptr(T.void);
  var BUILTINS = {
    sleep_ms: [T.void, [T.uint32]], delay: [T.void, [T.uint32]], millis: [T.uint32, []],
    random: [T.int, [T.int, T.int]], rand: [T.int, []], srand: [T.void, [T.uint]], abs: [T.int, [T.int]],
    printf: [T.int, [cp], true], sprintf: [T.int, [cp, cp], true], snprintf: [T.int, [cp, T.size_t, cp], true],
    puts: [T.int, [cp]], putchar: [T.int, [T.int]],
    strlen: [T.size_t, [cp]], strcpy: [cp, [cp, cp]], strncpy: [cp, [cp, cp, T.size_t]], strcat: [cp, [cp, cp]],
    strcmp: [T.int, [cp, cp]], strncmp: [T.int, [cp, cp, T.size_t]],
    memset: [vp, [vp, T.int, T.size_t]], memcpy: [vp, [vp, vp, T.size_t]],
    blink: [T.void, []], face_reset: [T.void, []], get_touch: [T.int, []], wait_touch: [T.int, []],
    read_battery: [T.int, []], read_temp: [T.int, []],
    write: [T.int, [T.int, vp, T.size_t]],
    malloc: [vp, [T.size_t]], calloc: [vp, [T.size_t, T.size_t]], free: [T.void, [vp]],
    put_char: [T.void, [T.int]], put_str: [T.void, [cp]], put_nbr: [T.void, [T.int]],
    face_send: [T.void, [vp, T.size_t]]
  };
  // which header declares each library function (a call without its #include is a warning, like gcc)
  var HEADER_OF = {};
  [['unistd.h', 'write'], ['stdio.h', 'printf sprintf snprintf puts putchar'],
   ['string.h', 'strlen strcpy strncpy strcat strcmp strncmp memset memcpy'],
   ['stdlib.h', 'malloc calloc free rand srand abs']].forEach(function (h) { h[1].split(' ').forEach(function (f) { HEADER_OF[f] = h[0]; }); });
  var ALIASES = { sleep: 'sleep_ms', wait: 'sleep_ms', delay_ms: 'sleep_ms', print: 'printf', println: 'printf', Serial: 'printf',
    length: 'strlen', len: 'strlen', rnd: 'random', time: 'millis', reset: 'face_reset', touch: 'get_touch',
    battery: 'read_battery', get_battery: 'read_battery', temp: 'read_temp', temperature: 'read_temp',
    putchar_: 'put_char', putstr: 'put_str', putnbr: 'put_nbr', print_nbr: 'put_nbr' };

  var KW = {};
  ('auto break case char const continue default do double else enum extern float for goto if inline int long register return ' +
   'short signed sizeof static struct switch typedef union unsigned void volatile while _Bool bool').split(' ').forEach(function (k) { KW[k] = 1; });
  var BASIC = { void: 1, char: 1, short: 1, int: 1, long: 1, float: 1, double: 1, signed: 1, unsigned: 1, _Bool: 1, bool: 1 };
  var TYPE_WORDS = { const: 1, volatile: 1, static: 1, extern: 1, register: 1, auto: 1, inline: 1, typedef: 1, struct: 1, enum: 1, union: 1 };
  var KNOWN_HEADERS = { 'unistd.h': 1, 'stdio.h': 1, 'stdint.h': 1, 'stdbool.h': 1, 'string.h': 1, 'stdlib.h': 1, 'stddef.h': 1, 'shifrabot.h': 1, 'shifra.h': 1 };   // shifra.h: the name before 1.0, still accepted

  // ================= lexer =================
  var OPS = ['>>=', '<<=', '...', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||', '+=', '-=', '*=', '/=', '%=',
    '&=', '^=', '|=', '{', '}', '[', ']', '(', ')', ';', ',', '.', ':', '?', '~', '!', '+', '-', '*', '/', '%', '<', '>', '=', '&', '|', '^', '#'];
  var LOOKALIKE = {
    '“': ['“', '"'], '”': ['”', '"'], '‘': ['‘', "'"], '’': ['’', "'"], '؛': ['؛', ';'], '،': ['،', ','],
    '\u00a0': ['a non-breaking space', ' '], '–': ['–', '-'], '−': ['−', '-'], '×': ['×', '*']
  };

  function lex(src, warnings) {
    var toks = [], i = 0, line = 1, col = 1, n = src.length, bol = true, nonAscii = false;
    function adv(k) { while (k-- > 0) { if (src[i] === '\n') { line++; col = 1; bol = true; } else col++; i++; } }
    function here() { return { line: line, col: col, pos: i, end: i + 1 }; }

    function escape(startLoc) {      // after the backslash
      var c = src[i];
      var simple = { n: 10, t: 9, r: 13, '\\': 92, "'": 39, '"': 34, '?': 63, a: 7, b: 8, f: 12, v: 11 };
      if (c in simple) { adv(1); return simple[c]; }
      if (c === 'x') {
        adv(1); var m = /^[0-9a-fA-F]{1,2}/.exec(src.slice(i, i + 2));
        if (!m) throw CErr('\\x must be followed by hex digits, like \\x41.', here());
        adv(m[0].length); return parseInt(m[0], 16);
      }
      if (/[0-7]/.test(c)) { var o = /^[0-7]{1,3}/.exec(src.slice(i, i + 3))[0]; adv(o.length); return parseInt(o, 8) & 0xFF; }
      throw CErr('Unknown escape \\' + c + '.', here(), 'Common escapes: \\n (new line), \\t (tab), \\0 (end of string), \\\\ (backslash), \\" (quote).');
    }
    function pushChar(bytes, code) {
      if (code < 128) { bytes.push(code); return; }
      nonAscii = true;
      var u = unescape(encodeURIComponent(String.fromCharCode(code)));
      for (var k = 0; k < u.length; k++) bytes.push(u.charCodeAt(k));
    }

    while (i < n) {
      var c = src[i];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n' || c === '\f' || c === '\v') { adv(1); continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') adv(1); continue; }
      if (c === '/' && src[i + 1] === '*') {
        var cl = here(), close = src.indexOf('*/', i + 2);
        if (close < 0) throw CErr('This comment is never closed: add */ at its end.', cl);
        adv(close + 2 - i); continue;
      }
      var start = i, sl = line, sc = col, wasBol = bol, t;
      bol = false;
      if (/[A-Za-z_]/.test(c)) {
        var m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i, i + 64));
        adv(m[0].length);
        t = { t: 'id', v: m[0] };
      } else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        var s = src.slice(i, i + 40), mm, v, isF = false, uns = false, isFl = false;
        if ((mm = /^0[xX]([0-9a-fA-F]+)([uUlL]*)/.exec(s))) { v = parseInt(mm[1], 16); uns = /u/i.test(mm[2]); }
        else if ((mm = /^0[bB]([01]+)([uUlL]*)/.exec(s))) { v = parseInt(mm[1], 2); uns = /u/i.test(mm[2]); }
        else if ((mm = /^(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?([fFlL]?)/.exec(s)) && (mm[1].indexOf('.') >= 0 || mm[2])) {
          v = parseFloat(mm[1] + (mm[2] || '')); isF = true; isFl = /f/i.test(mm[3]);
        } else {
          mm = /^(\d+)([uUlL]*)/.exec(s);
          if (mm[1].length > 1 && mm[1][0] === '0') {
            if (/[89]/.test(mm[1])) throw CErr("'" + mm[1] + "' isn't a valid number: a number that starts with 0 is octal (digits 0-7).", here(), 'Remove the leading 0.');
            v = parseInt(mm[1], 8);
          } else v = parseInt(mm[1], 10);
          uns = /u/i.test(mm[2]);
        }
        adv(mm[0].length);
        if (/[A-Za-z_0-9.]/.test(src[i] || '')) {
          var bad = /^[A-Za-z_0-9.]*/.exec(src.slice(i))[0];
          throw CErr("'" + src.slice(start, i) + bad + "' isn't a valid number or name.", { line: sl, col: sc, pos: start, end: i + bad.length },
            'Names (variables, functions) cannot start with a digit.');
        }
        if (!isF && v > 0xFFFFFFFF) throw CErr('This number is too big: ShifraBot numbers are at most 32 bits (4294967295).', { line: sl, col: sc, pos: start, end: i });
        t = { t: 'num', v: v, isFloat: isF, isF32: isFl, unsigned: uns };
      } else if (c === "'") {
        adv(1);
        var bytes = [];
        while (i < n && src[i] !== "'" && src[i] !== '\n') {
          if (src[i] === '\\') { adv(1); bytes.push(escape()); } else { pushChar(bytes, src.charCodeAt(i)); adv(1); }
        }
        var loc = { line: sl, col: sc, pos: start, end: i + 1 };
        if (src[i] !== "'") throw CErr('This character is missing its closing quote \'.', loc);
        adv(1);
        if (bytes.length === 0) throw CErr("'' is empty: put one character between the quotes, like 'A'.", loc);
        if (bytes.length > 1) throw CErr('Single quotes hold exactly one character, like \'A\'.', loc,
          'For text use double quotes: "' + src.slice(start + 1, i - 1) + '"');
        t = { t: 'num', v: (bytes[0] << 24) >> 24, isChar: true };
      } else if (c === '"') {
        adv(1);
        var sb = [];
        while (i < n && src[i] !== '"' && src[i] !== '\n') {
          if (src[i] === '\\') { adv(1); sb.push(escape()); } else { pushChar(sb, src.charCodeAt(i)); adv(1); }
        }
        if (src[i] !== '"') throw CErr('This string is never closed: add " at its end (strings stay on one line).', { line: sl, col: sc, pos: start, end: i });
        adv(1);
        t = { t: 'str', bytes: sb };
      } else {
        var op = null;
        for (var k = 0; k < OPS.length; k++) if (src.substr(i, OPS[k].length) === OPS[k]) { op = OPS[k]; break; }
        if (!op) {
          var la = LOOKALIKE[c];
          if (la) throw CErr('The character ' + la[0] + " isn't C. Use " + (la[1] === ' ' ? 'a normal space' : la[1]) + ' instead.', here(),
            'This often happens when code is copied from a document or typed with another keyboard layout.');
          throw CErr("The character '" + c + "' can't be used here.", here(), c.charCodeAt(0) > 127 ? 'Only text inside "strings" and comments can use letters outside English.' : '');
        }
        adv(op.length);
        t = { t: 'op', v: op };
      }
      t.pos = start; t.end = i; t.line = sl; t.col = sc; t.bol = wasBol; t.text = src.slice(start, i);
      toks.push(t);
    }
    if (nonAscii) warnings.push(CErr('Some strings use letters outside English (ASCII). The robot shows them as ?.', null));
    toks.push({ t: 'eof', v: '', text: '', pos: n, end: n, line: line, col: col });
    return toks;
  }

  // #if arithmetic: integers, ( ), unary ! - +, * / %, + -, < <= > >=, == !=, &&, ||, with C precedence and
  // C integer division. (No eval/Function, so the web edition needs no 'unsafe-eval' in its CSP.)
  function evalIf(txt) {
    var toks = txt.match(/\d+|&&|\|\||==|!=|<=|>=|[()!<>+\-*\/%]|\S/g) || [], k = 0;
    function peek() { return toks[k]; }
    function take(t) { if (toks[k] !== t) throw new Error('expected ' + t); k++; }
    function bin(next, ops, f) {
      return function () { var v = next(); while (ops.indexOf(peek()) >= 0) { var op = toks[k++]; v = f(op, v, next()); } return v; };
    }
    function unary() {
      var t = peek();
      if (t === '!') { k++; return unary() ? 0 : 1; }
      if (t === '-') { k++; return -unary() | 0; }
      if (t === '+') { k++; return unary(); }
      if (t === '(') { k++; var v = or(); take(')'); return v; }
      if (/^\d+$/.test(t || '')) { k++; return parseInt(t, 10) | 0; }
      throw new Error('bad #if');
    }
    var mul = bin(unary, ['*', '/', '%'], function (op, a, b) {
      if (op === '*') return Math.imul(a, b);
      if (b === 0) throw new Error('division by zero');
      return op === '/' ? (a / b) | 0 : a % b;
    });
    var add = bin(mul, ['+', '-'], function (op, a, b) { return (op === '+' ? a + b : a - b) | 0; });
    var rel = bin(add, ['<', '<=', '>', '>='], function (op, a, b) {
      return (op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b) ? 1 : 0; });
    var eq = bin(rel, ['==', '!='], function (op, a, b) { return (op === '==' ? a === b : a !== b) ? 1 : 0; });
    var and = bin(eq, ['&&'], function (op, a, b) { return a && b ? 1 : 0; });
    var or = bin(and, ['||'], function (op, a, b) { return a || b ? 1 : 0; });
    var v = or();
    if (k !== toks.length) throw new Error('bad #if');
    return v;
  }

  // ================= preprocessor: #include, #define =================
  function preprocess(toks, src, warnings) {
    var out = [], macros = {}, includes = [], k = 0, cond = [], work = 0, MAX_EXPAND = 200000;   // cond: [{on, taken, loc}] for #if / #ifdef / #ifndef
    function live() { for (var i = 0; i < cond.length; i++) if (!cond[i].on) return false; return true; }
    function ifValue(d, loc) {          // #if: a number, defined(X) / defined X, !, &&, ||
      var txt = d.slice(1).map(function (x) { return x.text; }).join(' ');
      txt = txt.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g, function (m, a, b) { return macros[a || b] ? ' 1 ' : ' 0 '; });
      txt = txt.replace(/\b[A-Za-z_]\w*\b/g, function (m) { var mm = macros[m]; return mm && !mm.fn && mm.length === 1 && mm[0].t === 'num' ? String(mm[0].v) : '0'; });
      if (!/^[\d\s!&|()<>=+*\/%-]*$/.test(txt)) throw CErr('This #if is too complex for ShifraBot C. Use #ifdef, #ifndef, #if 0 or #if 1.', loc);
      try { return evalIf(txt || '0') !== 0; } catch (e) { throw CErr('This #if can\'t be read.', loc); }
    }
    function copyAt(b, t, end) {
      var c = {}; for (var key in b) c[key] = b[key];
      c.pos = t.pos; c.end = end != null ? end : t.end; c.line = t.line; c.col = t.col; c.bol = false; c.macro = t.v;
      return c;
    }
    // a function-like macro call: NAME ( args ) read from list at i (i = index of NAME) → {args, next} or null
    function readArgs(list, i, name) {
      var j = i + 1;
      if (!list[j] || list[j].t !== 'op' || list[j].v !== '(') return null;
      var args = [[]], depth = 0;
      for (j = j + 1; j < list.length; j++) {
        var x = list[j];
        if (x.t === 'eof') break;
        if (x.t === 'op' && x.v === '(') depth++;
        else if (x.t === 'op' && x.v === ')') { if (!depth) return { args: args, next: j + 1, end: x.end }; depth--; }
        else if (x.t === 'op' && x.v === ',' && !depth) { args.push([]); continue; }
        args[args.length - 1].push(x);
      }
      throw CErr('The macro ' + name.v + '( … ) is never closed: a ) is missing.', name);
    }
    // expand a whole list of tokens (macro bodies are scanned again, like the real preprocessor)
    function expandList(list, active, into) {
      for (var i = 0; i < list.length; i++) {
        var t = list[i], m = t.t === 'id' && !active[t.v] ? macros[t.v] : null;
        // a macro that doubles itself (#define A B B, #define B C C …) grows exponentially and would freeze the page
        if (++work > MAX_EXPAND) throw CErr('Your macros grow too big: they expand to more than ' + MAX_EXPAND + ' tokens. Does a macro use another one twice, like #define A B B?', t);
        if (!m) { into.push(t); continue; }
        var act = Object.create(active); act[t.v] = true;
        if (!m.fn) { expandList(m.map(function (b) { return copyAt(b, t); }), act, into); continue; }
        var call = readArgs(list, i, t);
        if (!call) { into.push(t); continue; }
        i = call.next - 1;
        callMacro(t, m, call, act, into);
      }
    }
    function callMacro(t, m, call, act, into) {
      var args = call.args;
      if (m.params.length === 0 && args.length === 1 && !args[0].length) args = [];
      if (args.length !== m.params.length) throw CErr('The macro ' + t.v + ' takes ' + m.params.length + ' argument' + (m.params.length === 1 ? '' : 's') + ', not ' + args.length + '.', t);
      var body = [];
      for (var q = 0; q < m.body.length; q++) {
        var b = m.body[q], pi;
        if (b.t === 'op' && b.v === '#' && m.body[q + 1] && (pi = m.params.indexOf(m.body[q + 1].v)) >= 0) {
          var txt = args[pi].map(function (x) { return x.text; }).join(' '), bytes = [];
          for (var z = 0; z < txt.length; z++) bytes.push(txt.charCodeAt(z) & 255);
          body.push(copyAt({ t: 'str', bytes: bytes, text: JSON.stringify(txt) }, t, call.end)); q++; continue;
        }
        pi = b.t === 'id' ? m.params.indexOf(b.v) : -1;
        if (pi >= 0) { var ex = []; expandList(args[pi], act, ex); ex.forEach(function (x) { body.push(copyAt(x, t, call.end)); }); }
        else body.push(copyAt(b, t, call.end));
      }
      expandList(body, act, into);
    }
    function expand(t, active) {
      var m = t.t === 'id' && !active[t.v] ? macros[t.v] : null;
      if (m && m.fn) {
        var call = readArgs(toks, k, t);
        if (!call) { out.push(t); return; }
        k = call.next - 1;
        var act = Object.create(active); act[t.v] = true;
        callMacro(t, m, call, act, out);
        return;
      }
      expandList([t], active, out);
    }
    while (k < toks.length) {
      var t = toks[k];
      if (t.t === 'op' && t.v === '#' && t.bol) {
        var d = []; k++;
        while (toks[k].t !== 'eof' && toks[k].line === t.line) d.push(toks[k++]);
        var name = d[0];
        if (!name) throw CErr('A # line needs a command, like #include or #define.', t);
        var loc = { line: t.line, col: t.col, pos: t.pos, end: d[d.length - 1].end };
        if (name.v === 'ifdef' || name.v === 'ifndef' || name.v === 'if') {
          var on = false;
          if (live()) {
            if (name.v === 'if') on = ifValue(d, loc);
            else { if (!d[1] || d[1].t !== 'id') throw CErr('#' + name.v + ' needs a name, like #' + name.v + ' FT_H', loc); on = name.v === 'ifdef' ? !!macros[d[1].v] : !macros[d[1].v]; }
          }
          cond.push({ on: on, taken: on, loc: loc, outer: live() });
          continue;
        }
        if (name.v === 'else' || name.v === 'elif') {
          var top = cond[cond.length - 1];
          if (!top) throw CErr('#' + name.v + ' without #if / #ifdef / #ifndef before it.', loc);
          var outerLive = cond.slice(0, -1).every(function (c) { return c.on; });
          if (name.v === 'else') { top.on = outerLive && !top.taken; top.taken = true; }
          else { top.on = outerLive && !top.taken && ifValue(d, loc); if (top.on) top.taken = true; }
          continue;
        }
        if (name.v === 'endif') { if (!cond.length) throw CErr('#endif without #if / #ifdef / #ifndef before it.', loc); cond.pop(); continue; }
        if (!live()) continue;
        switch (name.v) {
          case 'include': {
            var m = /^\s*[<"]([^>"]+)[>"]/.exec(src.slice(name.end, d[d.length - 1].end));
            if (!m) throw CErr('Write #include <stdio.h> or #include "shifrabot.h".', loc);
            includes.push(m[1]);
            if (!KNOWN_HEADERS[m[1]] && /"/.test(src.slice(name.end, d[d.length - 1].end))) throw CErr(m[1] + ': No such file or directory', loc, 'Create it with the + tab above the editor (or check its name).');
            if (!KNOWN_HEADERS[m[1]]) warnings.push(CErr('ShifraBot C doesn\'t have <' + m[1] + '>, so this line is ignored.', loc,
              'Available: unistd.h, stdio.h, stdint.h, stdbool.h, string.h, stdlib.h, stddef.h, shifrabot.h.'));
            break;
          }
          case 'define': {
            var nm = d[1];
            if (!nm || nm.t !== 'id') throw CErr('#define needs a name, like #define SPEED 5', loc);
            if (KW[nm.v]) throw CErr("'" + nm.v + "' is a C keyword, it can't be redefined.", nm);
            if (d[2] && d[2].t === 'op' && d[2].v === '(' && d[2].pos === nm.end) {
              // a function-like macro: #define ABS(x) ((x) < 0 ? -(x) : (x))
              var params = [], q = 3;
              while (d[q] && !(d[q].t === 'op' && d[q].v === ')')) {
                if (d[q].t !== 'id') throw CErr('The parameters of a macro are names separated by commas, like #define MAX(a, b) …', d[q]);
                params.push(d[q].v); q++;
                if (d[q] && d[q].t === 'op' && d[q].v === ',') q++;
              }
              if (!d[q]) throw CErr('The parameter list of ' + nm.v + ' is never closed: a ) is missing.', loc);
              if (d.slice(q + 1).some(function (x) { return x.t === 'op' && x.v === '##'; })) throw CErr('## (token pasting) isn\'t supported in ShifraBot C.', loc);
              macros[nm.v] = { fn: true, params: params, body: d.slice(q + 1) };
            } else macros[nm.v] = d.slice(2);
            break;
          }
          case 'undef': if (d[1]) delete macros[d[1].v]; break;
          case 'pragma': break;
          case 'error': throw CErr('#error ' + d.slice(1).map(function (x) { return x.text; }).join(' '), loc);
          default:
            throw CErr('#' + name.v + " isn't supported in ShifraBot C.", loc, 'Available: #include, #define, #undef, #ifdef, #ifndef, #if, #else, #endif.');
        }
        continue;
      }
      if (!live()) { k++; continue; }
      expand(t, {});
      k++;
    }
    if (cond.length) throw CErr('This #' + 'if… has no #endif.', cond[cond.length - 1].loc, 'Every #ifndef / #ifdef / #if needs an #endif — in a header guard, at the very end of the file.');
    return { toks: out, includes: includes, macros: macros };
  }

  // ================= parser =================
  var PREC = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
  var ASSIGN = { '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1, '%=': 1, '&=': 1, '|=': 1, '^=': 1, '<<=': 1, '>>=': 1 };

  function Parser(toks) {
    this.toks = toks; this.i = 0;
    this.typedefs = { uint8_t: T.uint8, int8_t: T.int8, uint16_t: T.uint16, int16_t: T.int16, uint32_t: T.uint32, int32_t: T.int32, size_t: T.size_t, Face: FACE_T };
    this.tags = { Face: FACE_T };
    this.enums = {};
  }
  var P = Parser.prototype;
  P.peek = function (k) { return this.toks[Math.min(this.i + (k || 0), this.toks.length - 1)]; };
  P.next = function () { var t = this.toks[this.i]; if (t.t !== 'eof') this.i++; return t; };
  P.prev = function () { return this.toks[this.i - 1] || this.toks[0]; };
  P.is = function (v, k) { var t = this.peek(k); return t.t === 'op' && t.v === v; };
  P.isKw = function (v, k) { var t = this.peek(k); return t.t === 'id' && t.v === v; };
  P.accept = function (v) { if (this.is(v)) return this.next(); return null; };
  P.fail = function (msg, at, hint) { throw CErr(msg, at || this.peek(), hint); };
  P.expect = function (v, msg, hint) {
    if (this.is(v)) return this.next();
    var t = this.peek();
    this.fail(msg || ("Expected '" + v + "' but found " + show(t) + '.'), (v === ')' || v === ']' || v === ';') && this.i > 0 ? after(this.prev()) : t, hint);
  };
  P.semi = function (msg, hint) {
    if (this.accept(';')) return;
    if (msg) this.fail(msg, after(this.prev()), hint);
    var t = this.peek(), p = this.prev();
    if (t.t === 'id' && (BASIC[t.v] || this.typedefs[t.v]) && p.t === 'id' && !KW[p.v] && t.line === p.line)
      this.fail("In C the type comes first: write '" + t.v + ' ' + p.v + "', not '" + p.v + ' ' + t.v + "'.", p);
    this.fail("Missing ';' at the end of this line.", after(p), 'Every statement in C ends with a semicolon ;');
  };
  P.ident = function (what) {
    var t = this.peek();
    if (t.t !== 'id') this.fail('Expected ' + what + ' but found ' + show(t) + '.');
    if (KW[t.v]) this.fail("'" + t.v + "' is a C keyword, so it can't be used as " + what + '.');
    return this.next();
  };
  P.node = function (k, startTok, o) {
    o = o || {}; o.k = k; o.pos = startTok.pos; o.line = startTok.line; o.col = startTok.col; o.end = this.prev().end;
    return o;
  };

  P.isTypeStart = function (k) {
    var t = this.peek(k);
    return t.t === 'id' && (BASIC[t.v] || TYPE_WORDS[t.v] || (this.typedefs[t.v] && !(this.peek((k || 0) + 1).t === 'op' && /^(\.|->)$/.test(this.peek((k || 0) + 1).v))));
  };

  // ---- programs ----
  P.program = function () {
    var items = [];
    while (this.peek().t !== 'eof') {
      if (this.accept(';')) continue;
      var t0 = this.peek();
      if (!this.isTypeStart()) {
        if (t0.t === 'id' && this.is('(', 1)) this.fail("'" + t0.v + "' looks like a function, but it has no return type.", t0, 'Write the type first, for example: void ' + t0.v + '() { ... } or int ' + t0.v + '() { ... }');
        if (t0.t === 'id' && !KW[t0.v]) this.fail('Code like this must go inside a function (for example inside main).', t0, 'int main() {\n    ' + '...\n}');
        this.fail('Expected a function or a variable declaration here, but found ' + show(t0) + '.', t0);
      }
      var spec = this.declSpec();
      if (this.accept(';')) continue;                    // "struct X {...};" or "enum {...};"
      var first = true;
      for (;;) {
        var d = this.declarator(spec.ty, false);
        if (d.ty.k === 'func') {
          if (spec.isTypedef) this.fail('typedef of a function type isn\'t supported.', d.tok);
          if (first && this.is('{')) {
            var body = this.block();
            items.push({ k: 'func', name: d.name, tok: d.tok, ty: d.ty, params: d.params, body: body, pos: t0.pos, line: t0.line, col: t0.col, end: body.end, storage: spec.storage });
            break;
          }
          items.push({ k: 'proto', name: d.name, tok: d.tok, ty: d.ty, params: d.params, storage: spec.storage });
        } else if (spec.isTypedef) {
          this.addTypedef(d);
        } else {
          var init = this.accept('=') ? this.initializer() : null;
          items.push({ k: 'gvar', name: d.name, tok: d.tok, ty: d.ty, init: init, isConst: spec.isConst, storage: spec.storage, line: d.tok.line, pos: d.tok.pos, end: this.prev().end });
        }
        first = false;
        if (this.accept(',')) continue;
        this.semi();
        break;
      }
    }
    return items;
  };

  P.addTypedef = function (d) {
    var ty = d.ty;
    if (this.typedefs[d.name] && this.typedefs[d.name] !== ty) {
      if (d.name === 'Face') this.fail('Face is already defined for you (it\'s the robot\'s struct).', d.tok);
      this.fail("The type name '" + d.name + "' is already used.", d.tok);
    }
    if (ty.k === 'struct') { if (!ty.name || /^struct /.test(ty.name)) ty.name = d.name; }
    else if (ty.k === 'int' || ty.k === 'float') { var c = {}; for (var key in ty) c[key] = ty[key]; c.name = d.name; ty = c; }
    this.typedefs[d.name] = ty;
  };

  // ---- declarations ----
  P.declSpec = function () {
    var s = { isConst: false, isTypedef: false, storage: null }, words = [], base = null, start = this.peek();
    for (;;) {
      var t = this.peek();
      if (t.t !== 'id') break;
      var v = t.v;
      if (v === 'const' || v === 'volatile') { this.next(); if (v === 'const') s.isConst = true; continue; }
      if (v === 'static' || v === 'extern' || v === 'register' || v === 'auto' || v === 'inline') { this.next(); s.storage = v; continue; }
      if (v === 'typedef') { this.next(); s.isTypedef = true; continue; }
      if (v === 'union') this.fail("union isn't supported in ShifraBot C. Use a struct.", t);
      if (v === 'struct') { if (base || words.length) this.fail('Two types in one declaration.', t); this.next(); base = this.structSpec(); continue; }
      if (v === 'enum') { if (base || words.length) this.fail('Two types in one declaration.', t); this.next(); base = this.enumSpec(); continue; }
      if (BASIC[v]) {
        if (base) this.fail('Two types in one declaration.', t);
        if (v !== 'long' && words.indexOf(v) >= 0) this.fail("'" + v + "' is a C keyword, so it can't be a name.", t, 'Give the variable a name, like: ' + v + ' x = 3;');
        this.next(); words.push(v); continue;
      }
      if (this.typedefs[v] && !base && !words.length) { this.next(); base = this.typedefs[v]; continue; }
      break;
    }
    if (!base) {
      if (!words.length) this.fail('Expected a type like int, char or uint8_t, but found ' + show(this.peek()) + '.', start);
      base = basicType(words, this, start);
    }
    s.ty = base;
    return s;
  };

  function basicType(words, p, at) {
    var w = {};
    words.forEach(function (x) { w[x] = (w[x] || 0) + 1; });
    if (w.long >= 2) p.fail("long long isn't supported: ShifraBot numbers are at most 32 bits.", at);
    if (w.signed && w.unsigned) p.fail("A type can't be both signed and unsigned.", at);
    if (w.void) return T.void;
    if (w._Bool || w.bool) return T.bool;
    if (w.float) return T.float;
    if (w.double) return T.double;
    var u = !!w.unsigned;
    if (w.char) return u ? T.uchar : w.signed ? T.schar : T.char;
    if (w.short) return u ? T.ushort : T.short;
    if (w.long) return u ? T.ulong : T.long;
    return u ? T.uint : T.int;
  }

  P.structSpec = function () {
    var tagTok = (this.peek().t === 'id' && !KW[this.peek().v]) ? this.next() : null;
    var tag = tagTok && tagTok.v;
    if (this.is('{')) {
      var open = this.next();
      var st;
      if (tag && this.tags[tag]) {
        if (this.tags[tag].complete) this.fail(tag === 'Face' ? 'struct Face is already defined for you.' : "struct " + tag + ' is defined twice.', tagTok, tag === 'Face' ? undefined : 'Is it in a header that was #included twice? Give every header an include guard: #ifndef NAME_H / # define NAME_H / … / #endif');
        st = this.tags[tag];
      } else st = { k: 'struct', tag: tag, name: tag ? 'struct ' + tag : null, complete: false, fields: [], size: 0, align: 1 };
      if (tag) this.tags[tag] = st;
      var fields = [], names = {};
      while (!this.accept('}')) {
        if (this.peek().t === 'eof') this.fail("Missing '}': the struct opened on line " + open.line + ' is never closed.', open);
        var spec = this.declSpec();
        for (;;) {
          var d = this.declarator(spec.ty, false);
          if (this.is(':')) this.fail("Bit-fields (': 3') aren't supported. Use a whole byte and the & | operators.", this.peek());
          if (d.ty.k === 'func') this.fail("A struct can't contain a function.", d.tok);
          if (d.ty.k === 'void') this.fail("A field can't be void.", d.tok);
          if (d.ty.k === 'struct' && !d.ty.complete) this.fail('struct ' + d.ty.tag + " isn't complete here. Use a pointer: struct " + d.ty.tag + ' *' + d.name, d.tok);
          if (d.ty.k === 'array' && d.ty.len == null) this.fail('Fields need an array size.', d.tok);
          if (names[d.name]) this.fail("The field '" + d.name + "' appears twice.", d.tok);
          names[d.name] = 1;
          fields.push({ name: d.name, ty: d.ty, tok: d.tok });
          if (!this.accept(',')) break;
        }
        this.semi();
      }
      if (!fields.length) this.fail('A struct needs at least one field.', open);
      return layoutStruct(st, fields);
    }
    if (!tag) this.fail('Expected a struct name or {.', this.peek());
    if (!this.tags[tag]) this.tags[tag] = { k: 'struct', tag: tag, name: 'struct ' + tag, complete: false, fields: [], size: 0, align: 1 };
    return this.tags[tag];
  };

  P.enumSpec = function () {
    if (this.peek().t === 'id' && !KW[this.peek().v]) this.next();
    if (this.accept('{')) {
      var v = 0;
      while (!this.accept('}')) {
        var nt = this.ident('a name');
        if (this.accept('=')) v = this.constInt(this.cond(), 'An enum value');
        if (this.enums[nt.v] != null || CONSTS[nt.v] != null) this.fail("'" + nt.v + "' is already defined.", nt);
        this.enums[nt.v] = v++;
        if (!this.accept(',')) { this.expect('}'); break; }
      }
    }
    return T.int;
  };

  // pointer stars, a name, then [N] or (params)
  P.declarator = function (base, abstract) {
    var t = base;
    while (this.accept('*')) { t = ptr(t); while (this.isKw('const') || this.isKw('volatile')) this.next(); }
    if (this.is('(') && this.is('*', 1)) this.fail("Function pointers aren't supported in ShifraBot C.", this.peek());
    var tok = null, nt = this.peek();
    if (nt.t === 'id' && !KW[nt.v] && !this.typedefs[nt.v]) tok = this.next();
    else if (nt.t === 'id' && this.typedefs[nt.v] && !abstract) {
      if (nt.v === 'Face') this.fail('Face is already defined for you (it\'s the robot\'s struct).', nt, 'Use the variable face directly: face.mood = 1;');
      this.fail("'" + nt.v + "' is a type name, choose another name.", nt);
    }
    else if (!abstract) {
      if (nt.t === 'id' && KW[nt.v]) this.fail("'" + nt.v + "' is a C keyword, so it can't be a name.", nt);
      this.fail('Expected a name after ' + show(this.prev()) + ', but found ' + show(nt) + '.', nt);
    }
    var dims = [], fn = null;
    for (;;) {
      if (this.is('[')) {
        var ob = this.next();
        if (this.accept(']')) { dims.push(null); continue; }
        var n = this.constInt(this.cond(), 'An array size');
        if (n <= 0) this.fail('An array size must be at least 1.', ob);
        if (n > 0x8000) this.fail('This array is too big for the robot\'s memory.', ob);
        this.expect(']');
        dims.push(n);
      } else if (this.is('(') && !fn && !dims.length) {
        fn = this.paramList();
      } else break;
    }
    for (var k = dims.length - 1; k >= 0; k--) {
      if (t.k === 'void') this.fail("You can't make an array of void.", tok || nt);
      if (k > 0 && dims[k] == null) this.fail('Only the first [ ] of an array can be empty.', tok || nt);
      t = arr(t, dims[k]);
    }
    var params = null;
    if (fn) {
      if (t.k === 'array') this.fail("A function can't return an array. Return a pointer instead.", tok);
      params = fn.list;
      t = { k: 'func', ret: t, params: fn.list.map(function (p) { return p.ty; }), variadic: fn.variadic, size: 1, align: 1 };
    }
    return { tok: tok, name: tok && tok.v, ty: t, params: params };
  };

  P.paramList = function () {
    this.expect('(');
    var list = [], variadic = false;
    if (this.accept(')')) return { list: list, variadic: false };
    if (this.isKw('void') && this.is(')', 1)) { this.next(); this.next(); return { list: list, variadic: false }; }
    for (;;) {
      if (this.accept('...')) { variadic = true; break; }
      var spec = this.declSpec();
      var d = this.declarator(spec.ty, true);
      var ty = d.ty;
      if (ty.k === 'array') ty = ptr(ty.of);
      if (ty.k === 'void') this.fail("A parameter can't be void.", d.tok || this.prev());
      list.push({ name: d.name, tok: d.tok || this.prev(), ty: ty, isConst: spec.isConst });
      if (!this.accept(',')) break;
    }
    this.expect(')', "Expected ',' or ')' in the parameter list, but found " + show(this.peek()) + '.');
    return { list: list, variadic: variadic };
  };

  P.typeName = function () {
    var spec = this.declSpec();
    var d = this.declarator(spec.ty, true);
    if (d.name) this.fail('Expected just a type here.', d.tok);
    return d.ty;
  };

  P.initializer = function () {
    if (this.is('{')) {
      var open = this.next(), items = [];
      while (!this.accept('}')) {
        if (this.peek().t === 'eof') this.fail("Missing '}' for the { on line " + open.line + '.', open);
        var it = { tok: this.peek(), desig: null };
        if (this.accept('.')) { it.desig = { field: this.ident('a field name') }; this.expect('='); }
        else if (this.is('[')) { this.next(); it.desig = { index: this.constInt(this.cond(), 'An index') }; this.expect(']'); this.expect('='); }
        it.val = this.initializer();
        items.push(it);
        if (!this.accept(',')) { this.expect('}', "Expected ',' or '}' in the { } list, but found " + show(this.peek()) + '.'); break; }
      }
      return this.node('init', open, { items: items });
    }
    return this.assign();
  };

  // ---- statements ----
  P.block = function () {
    var open = this.expect('{'), items = [];
    while (!this.is('}')) {
      if (this.peek().t === 'eof') this.fail("Missing '}': the { on line " + open.line + ' is never closed.', open);
      items.push(this.stmt());
    }
    this.next();
    return this.node('block', open, { items: items });
  };

  P.declStmt = function (forMsg, forHint) {
    var start = this.peek(), spec = this.declSpec(), decls = [];
    if (this.accept(';')) return this.node('empty', start);
    for (;;) {
      var d = this.declarator(spec.ty, false);
      if (d.ty.k === 'func') this.fail('Functions must be written outside other functions.', d.tok);
      if (spec.isTypedef) this.addTypedef(d);
      else {
        var init = this.accept('=') ? this.initializer() : null;
        decls.push({ name: d.name, tok: d.tok, ty: d.ty, init: init, isConst: spec.isConst, storage: spec.storage, end: this.prev().end });
      }
      if (!this.accept(',')) break;
    }
    this.semi(forMsg, forHint);
    return this.node(spec.isTypedef ? 'empty' : 'decl', start, { decls: decls });
  };

  P.stmt = function () {
    var t = this.peek();
    if (t.t === 'op' && t.v === '{') return this.block();
    if (t.t === 'op' && t.v === ';') { this.next(); return this.node('empty', t); }
    if (t.t === 'id') {
      switch (t.v) {
        case 'if': {
          this.next(); this.expect('(', "Write the condition in parentheses: if (x > 5)");
          var c = this.expr(); this.expect(')', "Missing ')' after the if condition.");
          var head = this.prev();
          var a = this.stmt(), b = null;
          if (this.isKw('else')) { this.next(); b = this.stmt(); }
          return this.node('if', t, { c: c, a: a, b: b, head: head });
        }
        case 'else': this.fail("This 'else' has no 'if' before it.", t, "Check the braces { } above it, or a ';' right after if (...).");
        // falls through (fail throws)
        case 'while': {
          this.next(); this.expect('(', 'Write the condition in parentheses: while (x < 10)');
          var wc = this.expr(); this.expect(')', "Missing ')' after the while condition.");
          var wh = this.prev();
          return this.node('while', t, { c: wc, body: this.stmt(), head: wh });
        }
        case 'do': {
          this.next();
          var body = this.stmt();
          if (!this.isKw('while')) this.fail("A do { ... } loop must end with while (condition);", this.peek());
          var wt = this.next(); this.expect('(');
          var dc = this.expr(); this.expect(')'); this.semi();
          return this.node('do', t, { body: body, c: dc, wtok: wt });
        }
        case 'for': {
          this.next(); this.expect('(', 'A for loop looks like: for (int i = 0; i < 10; i++)');
          var init = null;
          if (this.accept(';')) init = null;
          else if (this.isTypeStart()) init = this.declStmt("Expected ';' after the first part of the for loop.", 'A for loop has 3 parts separated by ; — for (int i = 0; i < 10; i++)');
          else {
            var it0 = this.peek(), ie = this.expr();
            init = this.node('expr', it0, { e: ie });
            this.expect(';', "Expected ';' after the first part of the for loop.", 'A for loop has 3 parts separated by ; — for (start; condition; step)');
          }
          var cond = this.is(';') ? null : this.expr();
          this.expect(';', "Expected ';' after the condition of the for loop.", 'A for loop has 3 parts separated by ; — for (start; condition; step)');
          var step = this.is(')') ? null : this.expr();
          this.expect(')', "Missing ')' at the end of the for (...).");
          var fh = this.prev();
          return this.node('for', t, { init: init, c: cond, step: step, body: this.stmt(), head: fh });
        }
        case 'switch': {
          this.next(); this.expect('('); var se = this.expr(); this.expect(')');
          return this.node('switch', t, { e: se, body: this.stmt() });
        }
        case 'case': {
          this.next(); var ce = this.cond();
          this.expect(':', "Missing ':' after the case value.", 'Write it like: case 3:');
          return this.node('case', t, { e: ce });
        }
        case 'default': this.next(); this.expect(':', "Missing ':' after default."); return this.node('default', t);
        case 'break': this.next(); this.semi(); return this.node('break', t);
        case 'continue': this.next(); this.semi(); return this.node('continue', t);
        case 'return': {
          this.next();
          var re = this.is(';') ? null : this.expr();
          this.semi();
          return this.node('return', t, { e: re });
        }
        case 'goto': this.fail("goto isn't supported in ShifraBot C. Use loops and break.", t);
      }
      if (this.isTypeStart()) return this.declStmt();
    }
    var e = this.expr();
    if (e.k === 'id' && this.peek().t === 'id' && !KW[this.peek().v]) {       // "Int x" / "string s": a word used like a type
      var low = e.name.toLowerCase(), ty2 = { int: 'int', char: 'char', float: 'float', double: 'double', void: 'void', long: 'long', short: 'short', bool: 'bool', unsigned: 'unsigned' }[low];
      if (ty2) this.fail("'" + e.name + "' is not a type. C is case-sensitive: write " + ty2 + '.', e);
      if (low === 'string') this.fail("C has no 'string' type. Text is an array of char: char s[16] = \"hi\"; or char *s = \"hi\";", e);
      this.fail("'" + e.name + "' is not a type, so '" + e.name + ' ' + this.peek().text + "' means nothing to C.", e, 'Types: int, char, float, double, bool, uint8_t … (or one you made with typedef).');
    }
    this.semi();
    return this.node('expr', t, { e: e });
  };

  // ---- expressions ----
  P.expr = function () {
    var e = this.assign();
    while (this.is(',')) { var t = this.next(); e = { k: 'comma', l: e, r: this.assign(), pos: e.pos, line: e.line, col: e.col, end: 0, op: t }; e.end = this.prev().end; }
    return e;
  };
  P.assign = function () {
    var l = this.cond();
    var t = this.peek();
    if (t.t === 'op' && ASSIGN[t.v]) {
      this.next();
      var r = this.assign();
      return { k: 'assign', op: t.v, l: l, r: r, pos: l.pos, line: l.line, col: l.col, end: this.prev().end, opTok: t };
    }
    return l;
  };
  P.cond = function () {
    var c = this.binary(1);
    if (this.is('?')) {
      this.next();
      var a = this.expr();
      this.expect(':', "Missing ':' in the ? : expression.", 'It looks like: condition ? value_if_true : value_if_false');
      var b = this.cond();
      return { k: 'cond', c: c, a: a, b: b, pos: c.pos, line: c.line, col: c.col, end: this.prev().end };
    }
    return c;
  };
  P.binary = function (minP) {
    var l = this.unary();
    for (;;) {
      var t = this.peek();
      if (t.t !== 'op' || !PREC[t.v] || PREC[t.v] < minP) break;
      this.next();
      var r = this.binary(PREC[t.v] + 1);
      l = { k: 'bin', op: t.v, l: l, r: r, pos: l.pos, line: l.line, col: l.col, end: this.prev().end, opTok: t };
    }
    return l;
  };
  P.unary = function () {
    var t = this.peek();
    if (t.t === 'op') {
      if (t.v === '++' || t.v === '--') { this.next(); var e = this.unary(); return this.node('pre', t, { op: t.v, e: e }); }
      if (/^(\+|-|!|~|\*|&)$/.test(t.v)) { this.next(); var u = this.unary(); return this.node('un', t, { op: t.v, e: u }); }
      if (t.v === '(' && this.isTypeStart(1)) {
        this.next(); var ty = this.typeName(); this.expect(')');
        if (this.is('{')) this.fail("Compound literals like (Face){...} aren't supported. Declare a variable instead.", this.peek());
        var ce = this.unary();
        return this.node('cast', t, { ty: ty, e: ce });
      }
    }
    if (t.t === 'id' && t.v === 'sizeof') {
      this.next();
      if (this.is('(') && this.isTypeStart(1)) { this.next(); var st = this.typeName(); this.expect(')'); return this.node('sizeof_t', t, { ty: st }); }
      return this.node('sizeof_e', t, { e: this.unary() });
    }
    return this.postfix();
  };
  P.postfix = function () {
    var e = this.primary();
    for (;;) {
      var t = this.peek();
      if (t.t !== 'op') break;
      if (t.v === '[') {
        this.next(); var idx = this.expr(); this.expect(']', "Missing ']' after the index.");
        e = { k: 'index', a: e, i: idx, pos: e.pos, line: e.line, col: e.col, end: this.prev().end };
      } else if (t.v === '(') {
        this.next(); var args = [];
        if (!this.is(')')) for (;;) { args.push(this.assign()); if (!this.accept(',')) break; }
        this.expect(')', "Missing ')' at the end of the function call.");
        e = { k: 'call', f: e, args: args, pos: e.pos, line: e.line, col: e.col, end: this.prev().end };
      } else if (t.v === '.' || t.v === '->') {
        this.next(); var nt = this.peek();
        if (nt.t !== 'id') this.fail('Expected a field name after ' + t.v + '.', nt);
        this.next();
        e = { k: t.v === '.' ? 'dot' : 'arrow', e: e, name: nt.v, nameTok: nt, pos: e.pos, line: e.line, col: e.col, end: nt.end };
      } else if (t.v === '++' || t.v === '--') {
        this.next(); e = { k: 'post', op: t.v, e: e, pos: e.pos, line: e.line, col: e.col, end: t.end };
      } else break;
    }
    return e;
  };
  P.primary = function () {
    var t = this.peek();
    if (t.t === 'num') { this.next(); return this.node('num', t, { v: t.v, isFloat: t.isFloat, isF32: t.isF32, unsigned: t.unsigned, isChar: t.isChar }); }
    if (t.t === 'str') {
      var bytes = [];
      while (this.peek().t === 'str') bytes = bytes.concat(this.next().bytes);
      return this.node('str', t, { bytes: bytes });
    }
    if (t.t === 'id') {
      if (this.typedefs[t.v]) {
        var low = t.v.toLowerCase();
        this.fail("'" + t.v + "' is a type, not a variable.", t, t.v === 'Face' ? 'The robot\'s variable is face (lowercase f): face.mood = 1;' : (low !== t.v ? 'C is case-sensitive. Did you mean ' + low + '?' : ''));
      }
      if (KW[t.v]) this.fail("'" + t.v + "' can't be used here.", t, BASIC[t.v] ? 'Declarations go at the start of a statement, like: int x = 5;' : '');
      this.next();
      return this.node('id', t, { name: t.v });
    }
    if (t.t === 'op' && t.v === '(') {
      this.next();
      var e = this.expr();
      this.expect(')', "Missing ')' — a '(' is not closed.");
      e.paren = true;
      return e;
    }
    if (t.t === 'eof') this.fail('The program ends too early here. Something is missing.', t);
    this.fail('Expected a value here, but found ' + show(t) + '.', t);
  };

  // constant folding (array sizes, case labels, enum values)
  P.constInt = function (n, what) {
    var v = constFold(n, this.enums);
    if (v == null || v !== Math.floor(v)) this.fail(what + ' must be a whole number known before the program runs.', n);
    return v;
  };
  function constFold(n, enums) {
    switch (n.k) {
      case 'num': return n.isFloat ? null : n.v;
      case 'id': return enums && enums[n.name] != null ? enums[n.name] : (CONSTS[n.name] != null ? CONSTS[n.name] : null);
      case 'sizeof_t': return n.ty.size || null;
      case 'cast': return isInt(n.ty) ? constFold(n.e, enums) : null;
      case 'un': {
        var v = constFold(n.e, enums); if (v == null) return null;
        return n.op === '-' ? -v : n.op === '+' ? v : n.op === '~' ? ~v : n.op === '!' ? +!v : null;
      }
      case 'cond': { var c = constFold(n.c, enums); return c == null ? null : constFold(c ? n.a : n.b, enums); }
      case 'bin': {
        var a = constFold(n.l, enums), b = constFold(n.r, enums);
        if (a == null || b == null) return null;
        switch (n.op) {
          case '+': return (a + b) | 0; case '-': return (a - b) | 0; case '*': return Math.imul(a, b);
          case '/': return b ? (a / b) | 0 : null; case '%': return b ? a % b : null;
          case '<<': return a << b; case '>>': return a >> b; case '&': return a & b; case '|': return a | b; case '^': return a ^ b;
          case '==': return +(a === b); case '!=': return +(a !== b); case '<': return +(a < b); case '>': return +(a > b);
          case '<=': return +(a <= b); case '>=': return +(a >= b); case '&&': return +(a && b); case '||': return +(a || b);
        }
      }
    }
    return null;
  }

  // ================= type checker =================
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) d[i] = [i];
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function suggest(name, cands) {
    var low = name.toLowerCase(), best = null, bd = 9;
    for (var k = 0; k < cands.length; k++) {
      var c = cands[k];
      if (c === name) continue;
      if (c.toLowerCase() === low) return c;
      var d = lev(low, c.toLowerCase());
      if (d < bd) { bd = d; best = c; }
    }
    var lim = name.length <= 3 ? 1 : name.length <= 6 ? 2 : 3;
    if (bd <= lim) return best;
    for (k = 0; k < cands.length; k++) if (low.length >= 4 && cands[k].toLowerCase().indexOf(low) >= 0) return cands[k];
    return null;
  }

  function Checker(pr, warnings) {
    this.p = pr;                 // the parser (typedefs, enums)
    this.warnings = warnings;
    this.errors = [];
    this.strings = []; this.strMap = {}; this.ro = MAP.RODATA;
    this.gptr = MAP.GLOBALS;
    this.globals = []; this.ginit = [];
    this.funcs = {};
    this.global = { names: Object.create(null), parent: null };
    var g = this.global.names;
    g.face = { kind: 'var', name: 'face', ty: FACE_T, storage: 'global', addr: MAP.FACE, builtin: true };
    for (var c in CONSTS) g[c] = { kind: 'const', name: c, v: CONSTS[c], ty: T.int };
    g.NULL = { kind: 'const', name: 'NULL', v: 0, ty: ptr(T.void), isNull: true };
    for (var b in BUILTINS) g[b] = { kind: 'builtin', name: b, ty: { k: 'func', ret: BUILTINS[b][0], params: BUILTINS[b][1], variadic: !!BUILTINS[b][2] } };
    for (var e in pr.enums) g[e] = { kind: 'const', name: e, v: pr.enums[e], ty: T.int };
  }
  var K = Checker.prototype;

  K.fail = function (msg, at, hint) { throw CErr(msg, at, hint); };
  K.warn = function (msg, at, hint) { this.warnings.push(CErr(msg, at, hint)); };
  // i = i++;  a[i] = i++;  i++ + i++  → one variable changed and also used (or changed twice) in one
  // statement, with no sequence point in between: undefined behaviour (gcc -Wsequence-point)
  K.seqCheck = function (e) {
    var mods = [], reads = [], skip = false;
    function walk(n, anc) {
      if (!n || typeof n !== 'object' || skip) return;
      if (n.op === 'and' || n.op === 'or' || n.op === 'cond' || n.op === 'comma') { skip = true; return; }
      if ((n.op === 'assign' || n.op === 'opassign' || n.op === 'incdec') && n.t && n.t.op === 'var') { mods.push({ sym: n.t.sym, node: n }); n.t.__tgt = true; }
      if (n.op === 'var' && !n.__tgt) reads.push({ sym: n.sym, anc: anc });
      var a2 = anc.concat([n]);
      for (var k in n) {
        if (k === 'sym' || k === 'ty' || k === 'fn' || k === 'from' || k === 'oty') continue;
        var v = n[k];
        if (Array.isArray(v)) v.forEach(function (x) { if (x && x.op) walk(x, a2); });
        else if (v && v.op) walk(v, a2);
      }
    }
    walk(e, []);
    mods.forEach(function (m) { delete m.node.t.__tgt; });
    if (skip || !mods.length) return;
    var self = this, done = {};
    mods.forEach(function (m) {
      if (done[m.sym.name]) return;
      var same = mods.filter(function (x) { return x.sym === m.sym; });
      var outside = reads.some(function (r) { return r.sym === m.sym && r.anc.indexOf(m.node) < 0; });
      if (same.length > 1 || outside) {
        done[m.sym.name] = 1;
        self.warn("Operation on '" + m.sym.name + "' may be undefined: it is changed " + (same.length > 1 ? 'twice' : 'and also used') + ' in the same statement.', e,
          'C doesn\'t say which part happens first, so different compilers give different results. Split it into two statements.');
      }
    });
  };
  K.lookup = function (name, scope) {
    for (var s = scope; s; s = s.parent) if (s.names[name]) return s.names[name];
    return null;
  };
  K.allNames = function (scope) {
    var out = [];
    for (var s = scope; s; s = s.parent) for (var k in s.names) out.push(k);
    return out;
  };
  K.intern = function (bytes) {
    var key = bytes.join(',');
    if (this.strMap[key] != null) return this.strMap[key];
    var addr = this.ro;
    if (addr + bytes.length + 1 > MAP.RODATA_END) throw CErr('Too much text in strings (the limit is about 3.8 KB).', null);
    this.ro += bytes.length + 1;
    this.strings.push({ addr: addr, bytes: bytes.concat([0]) });
    this.strMap[key] = addr;
    return addr;
  };
  K.allocGlobal = function (ty, at) {
    var a = alignUp(this.gptr, ty.align || 1);
    if (a + ty.size > MAP.GLOBALS_END) this.fail('Out of memory for global variables (the robot has 28 KB for them).', at);
    this.gptr = a + ty.size;
    return a;
  };

  K.run = function (items) {
    var self = this, main = null;
    // 1) all function signatures first, so functions can call each other in any order
    items.forEach(function (it) {
      if (it.k !== 'func' && it.k !== 'proto') return;
      try {
        var old = self.global.names[it.name];
        if (old && old.kind === 'builtin') self.fail("'" + it.name + "' is already a ShifraBot helper function. Pick another name.", it.tok);
        if (old && old.kind !== 'func') self.fail("'" + it.name + "' is already used for something else.", it.tok);
        if (it.ty.ret.k === 'struct') self.fail("Functions can't return a struct in ShifraBot C.", it.tok, 'Return a pointer, or pass a pointer to the struct and fill it in.');
        if (it.ty.variadic) self.fail("Your own functions can't use '...'.", it.tok);
        if (old) {
          if (!sameSig(old.ty, it.ty)) self.fail("The function '" + it.name + "' is declared twice with different types.", it.tok, 'First on line ' + old.tok.line + '.');
          if (it.k === 'func' && old.def) self.fail("The function '" + it.name + "' is written twice.", it.tok, 'First on line ' + old.def.line + '.');
          if (it.k === 'func') { old.def = it; old.tok = it.tok; old.params = it.params; if (it.storage === 'static') old.isStatic = true; }
        } else {
          self.global.names[it.name] = { kind: 'func', name: it.name, ty: it.ty, tok: it.tok, def: it.k === 'func' ? it : null, params: it.params, isStatic: it.storage === 'static' };
        }
      } catch (e) { self.addError(e); }
    });
    // 2) globals and function bodies, in source order
    items.forEach(function (it) {
      if (self.errors.length >= 8) return;
      try {
        if (it.k === 'gvar') self.globalVar(it);
        else if (it.k === 'func') self.func(it);
      } catch (e) { self.addError(e); }
    });
    var m = this.global.names.main;
    if (!m || m.kind !== 'func' || !m.def) {
      if (!this.errors.length && !this.object) this.errors.push(CErr('Your program needs a main() function — that\'s where it starts.', { line: 1, col: 1, pos: 0, end: 0 }, 'int main() {\n    // your code here\n    return 0;\n}'));
    } else {
      main = this.funcs.main;
      var mt = m.ty;
      if (!(mt.ret.k === 'int' || mt.ret.k === 'void')) this.addError(CErr('main() must return int (or void).', m.tok));
      var mp = mt.params;
      if (mp.length && !(mp.length === 2 && isInt(mp[0]) && isPtr(mp[1]) && isPtr(mp[1].to) && mp[1].to.to.k === 'int' && mp[1].to.to.size === 1))
        this.addError(CErr('main() takes no parameters, or exactly two: int main(int argc, char **argv).', m.tok));
    }
    for (var name in this.global.names) {
      var s = this.global.names[name];
      if (s.kind === 'func' && !s.def && s.used && this.object) { if (!s.isStatic) this.undef.push(name); else this.addError(CErr("The static function '" + name + "' is declared but never written in this file.", s.usedAt || s.tok)); }
      else if (s.kind === 'func' && !s.def && s.used) this.addError(CErr("The function '" + name + "' is declared but never written.", s.usedAt || s.tok, 'Write its body: ' + typeName(s.ty.ret) + ' ' + name + '(...) { ... }'));
    }
    return main;
  };
  function sameSig(a, b) {
    if (!same(a.ret, b.ret) || a.params.length !== b.params.length) return false;
    for (var i = 0; i < a.params.length; i++) if (!same(a.params[i], b.params[i])) return false;
    return true;
  }
  K.addError = function (e) { if (!e.shifra) throw e; if (this.errors.length < 8) this.errors.push(e); };

  K.declare = function (scope, name, sym, tok) {
    var old = scope.names[name];
    if (old) {
      if (old.builtin && name === 'face') this.fail("'face' is the robot's struct, already declared for you.", tok, 'Use it directly: face.mood = MOOD_HAPPY;');
      if (old.kind === 'const') this.fail("'" + name + "' is already a ShifraBot constant. Pick another name.", tok);
      if (old.kind === 'builtin') this.fail("'" + name + "' is a ShifraBot helper function. Pick another name.", tok);
      this.fail("'" + name + "' is already declared" + (old.tok ? ' on line ' + old.tok.line : '') + '.', tok, 'Each name can be declared once in the same block. To change it, just assign: ' + name + ' = ...;');
    }
    if (scope.parent && this.lookup(name, this.global) && this.lookup(name, this.global).builtin) this.fail("'face' is the robot's struct; don't declare your own.", tok);
    sym.tok = tok;
    scope.names[name] = sym;
  };

  K.completeType = function (ty, init, tok) {
    if (ty.k === 'void') this.fail("A variable can't be void.", tok, 'void means "nothing". Use int, char, uint8_t, …');
    if (ty.k === 'struct' && !ty.complete) this.fail('struct ' + ty.tag + " isn't defined yet.", tok);
    if (ty.k === 'array' && ty.len == null) {
      if (!init) this.fail('This array needs a size, like ' + tok.v + '[10].', tok);
      var n;
      if (init.k === 'str' && isInt(ty.of) && ty.of.size === 1) n = init.bytes.length + 1;
      else if (init.k === 'init') {
        var idx = 0, max = 0;
        init.items.forEach(function (it) { if (it.desig && it.desig.index != null) idx = it.desig.index; idx++; if (idx > max) max = idx; });
        n = max;
      } else this.fail('Use { } to give an array its values, like int a[] = {1, 2, 3};', init);
      if (!n) this.fail('An array needs at least one value.', init);
      ty = arr(ty.of, n);
    }
    return ty;
  };

  K.globalVar = function (it) {
    var old = this.global.names[it.name];
    if (it.storage === 'extern') {                    // a promise: this global is defined in some file
      if (it.init) this.fail("An extern declaration can't have a value: give the value where the variable is defined.", it.tok);
      if (old && old.kind === 'var') { if (!same(old.ty, it.ty)) this.fail("'" + it.name + "' is declared with two different types.", it.tok); return; }
      var ety = this.completeType(it.ty, null, it.tok);
      var es = { kind: 'var', name: it.name, ty: ety, storage: 'global', isConst: it.isConst, line: it.line, extern: true };
      this.declare(this.global, it.name, es, it.tok);
      es.addr = this.allocGlobal(ety, it.tok);
      this.globals.push(es);
      return;
    }
    if (old && old.kind === 'var' && old.extern) {    // the definition of an extern seen before
      if (!same(old.ty, it.ty) && !(old.ty.k === 'arr' && it.ty.k === 'arr')) this.fail("'" + it.name + "' is defined with a different type than its extern declaration.", it.tok);
      old.extern = false; old.isStatic = it.storage === 'static'; old.line = it.line;
      if (it.init) { this.inGlobalInit = true; this.declName = it.name; var ops0 = []; this.initOps(old.ty, it.init, 0, ops0, this.global); this.inGlobalInit = false; this.declName = null; this.ginit.push({ sym: old, ops: ops0 }); }
      return;
    }
    var ty = this.completeType(it.ty, it.init, it.tok);
    var sym = { kind: 'var', name: it.name, ty: ty, storage: 'global', isConst: it.isConst, line: it.line, isStatic: it.storage === 'static' };
    this.declare(this.global, it.name, sym, it.tok);
    sym.addr = this.allocGlobal(ty, it.tok);
    this.globals.push(sym);
    if (it.init) {
      this.inGlobalInit = true; this.declName = it.name;
      var ops = [];
      this.initOps(ty, it.init, 0, ops, this.global);
      this.inGlobalInit = false; this.declName = null;
      this.ginit.push({ sym: sym, ops: ops });
    } else if (it.isConst) this.warn("The const '" + it.name + "' has no value (it will be 0).", it.tok);
  };

  // ---- functions ----
  K.func = function (it) {
    var self = this;
    var f = { name: it.name, ty: it.ty, params: [], locals: [], frame: 0, line: it.line, pos: it.pos, end: it.end, tok: it.tok };
    this.fn = f;
    this.funcs[it.name] = f;
    var scope = { names: Object.create(null), parent: this.global, pos: it.body.pos, end: it.body.end };
    it.params.forEach(function (p, i) {
      if (!p.name) self.fail('Parameter ' + (i + 1) + " of '" + it.name + "' needs a name.", p.tok || it.tok);
      var sym = { kind: 'var', name: p.name, ty: p.ty, storage: 'local', isParam: true, isConst: p.isConst, fn: it.name, declPos: it.body.pos, scopeEnd: it.body.end };
      if (p.ty.k === 'struct' && !p.ty.complete) self.fail('struct ' + p.ty.tag + " isn't defined.", p.tok);
      self.declare(scope, p.name, sym, p.tok);
      sym.off = self.alloc(p.ty);
      f.params.push(sym); f.locals.push(sym);
    });
    this.loops = 0; this.switches = 0; this.sw = null;
    f.body = this.blockItems(it.body, scope);
    f.frameSize = alignUp(f.frame, 8);
    if (f.frameSize > 0x2000) this.fail("The local variables of '" + it.name + "' are too big for the stack (8 KB max). Make big arrays global.", it.tok);
    if (it.ty.ret.k !== 'void' && it.name !== 'main' && !endsWithReturn(it.body)) this.warn("'" + it.name + "' should end with a return statement (it returns " + typeName(it.ty.ret) + ').', after({ line: it.body.line, col: it.body.col, pos: it.body.end - 1, end: it.body.end }));
    this.fn = null;
  };
  function endsWithReturn(b) {
    var last = b.items[b.items.length - 1];
    if (!last) return false;
    if (last.k === 'return') return true;
    if (last.k === 'while' && last.c.k === 'num' && last.c.v) return true;   // while (1) { ... }
    if (last.k === 'for' && !last.c) return true;
    if (last.k === 'if' && last.b) return endsWithReturn({ items: [last.a] }) && endsWithReturn({ items: [last.b] });
    if (last.k === 'block') return endsWithReturn(last);
    return false;
  }
  K.alloc = function (ty) {
    var off = alignUp(this.fn.frame, ty.align || 1);
    this.fn.frame = off + ty.size;
    return off;
  };

  // ---- statements → runnable nodes ----
  function S(kind, src, o) {
    o = o || {}; o.s = kind;
    if (src) { o.line = src.line; o.col = src.col; o.pos = src.pos; o.end = src.end; }
    return o;
  }
  K.blockItems = function (b, scope) {
    var out = [];
    for (var i = 0; i < b.items.length; i++) {
      var r = this.stmt(b.items[i], scope);
      if (r) out.push(r);
    }
    return S('block', b, { body: out });
  };
  K.newScope = function (parent, b) { return { names: Object.create(null), parent: parent, pos: b.pos, end: b.end }; };

  K.cond = function (e, scope, what) {
    var c = this.rv(this.ex(e, scope));
    if (!isScalar(c.ty)) this.fail(what + ' needs a yes/no value (a number or a pointer), but this is ' + typeName(c.ty) + '.', e);
    if (e.k === 'assign' && e.op === '=' && !e.paren) this.warn("This sets " + srcText(e.l) + " instead of comparing. Did you mean '=='?", e.opTok || e,
      'x = 5 stores 5 in x. x == 5 asks "is x equal to 5?"');
    return c;
  };
  var SRC = '';
  function srcText(n) { return n && n.pos != null ? SRC.slice(n.pos, n.end) : '?'; }

  K.stmt = function (n, scope) {
    var self = this;
    switch (n.k) {
      case 'block': return this.blockItems(n, this.newScope(scope, n));
      case 'empty': return null;
      case 'decl': {
        var items = [];
        n.decls.forEach(function (d) {
          var ty = self.completeType(d.ty, d.init, d.tok);
          var sym = { kind: 'var', name: d.name, ty: ty, isConst: d.isConst, fn: self.fn.name, declPos: d.tok.pos, scopeEnd: scope.end != null ? scope.end : self.fn.end };
          if (d.storage === 'static') {
            sym.storage = 'global'; sym.isStatic = true;
            self.declare(scope, d.name, sym, d.tok);
            sym.addr = self.allocGlobal(ty, d.tok);
            sym.label = self.fn.name + '.' + d.name;
            self.globals.push(sym);
            if (d.init) { self.inGlobalInit = true; var gops = []; self.initOps(ty, d.init, 0, gops, scope); self.inGlobalInit = false; self.ginit.push({ sym: sym, ops: gops }); }
            return;
          }
          if (d.storage === 'extern') self.fail('Put extern declarations outside functions (usually in a header).', d.tok);
          sym.storage = 'local';
          // the initializer is checked before the name exists (int x = x; is an error)
          var ops = null;
          self.declName = d.name;
          if (d.init) { ops = []; self.initOps(ty, d.init, 0, ops, scope); }
          self.declName = null;
          self.declare(scope, d.name, sym, d.tok);
          sym.off = self.alloc(ty);
          self.fn.locals.push(sym);
          if (ops) { items.push({ sym: sym, ops: ops, pos: d.tok.pos, end: d.end }); ops.forEach(function (o) { if (o.e) self.seqCheck(o.e); }); }
          else if (d.isConst) self.warn("The const '" + d.name + "' has no value.", d.tok);
        });
        if (!items.length) return null;
        return S('decl', n, { items: items, step: true });
      }
      case 'expr': {
        var e = this.ex(n.e, scope);
        this.noEffect(n.e, e);
        this.seqCheck(e);
        return S('expr', n, { e: e, step: true });
      }
      case 'if': {
        var c = this.cond(n.c, scope, 'if');
        if (n.a.k === 'empty' && n.a.line === n.head.line) this.warn("There's a ';' right after if (...), so the if controls nothing.", n.a, 'Remove that ;');
        return S('if', n, { c: c, a: this.sub(n.a, scope), b: n.b ? this.sub(n.b, scope) : null, step: true, hend: n.head.end });
      }
      case 'while': {
        var wc = this.cond(n.c, scope, 'while');
        if (n.body.k === 'empty' && n.body.line === n.head.line) this.warn("There's a ';' right after while (...), so the loop body is empty — this loop may never end.", n.body, 'Remove that ;');
        this.loops++; var wb = this.sub(n.body, scope); this.loops--;
        return S('while', n, { c: wc, body: wb, step: true, hend: n.head.end });
      }
      case 'do': {
        this.loops++; var db = this.sub(n.body, scope); this.loops--;
        var dc = this.cond(n.c, scope, 'while');
        return S('do', n, { body: db, c: dc, cline: n.wtok.line, cpos: n.wtok.pos, cend: n.end });
      }
      case 'for': {
        var fs = this.newScope(scope, n);
        var init = n.init ? this.stmt(n.init, fs) : null;
        var fc = n.c ? this.cond(n.c, fs, 'The for condition') : null;
        var step = n.step ? this.ex(n.step, fs) : null;
        if (n.body.k === 'empty' && n.body.line === n.head.line) this.warn("There's a ';' right after for (...), so the loop body is empty.", n.body, 'Remove that ;');
        this.loops++; var fb = this.sub(n.body, fs); this.loops--;
        return S('for', n, {
          init: init, c: fc, step: step, body: fb, step_: true,
          cpos: n.c ? n.c.pos : null, cend: n.c ? n.c.end : null,
          spos: n.step ? n.step.pos : null, send: n.step ? n.step.end : null
        });
      }
      case 'switch': {
        var se = this.rv(this.ex(n.e, scope));
        if (!isInt(se.ty)) this.fail('switch needs a whole number (int, char, …), not ' + typeName(se.ty) + '.', n.e);
        se = this.conv(se, promote(se.ty));
        var saved = this.sw;
        this.sw = { cases: {}, def: null, ty: se.ty };
        this.switches++;
        var body = n.body.k === 'block' ? this.blockItems(n.body, this.newScope(scope, n.body)) : S('block', n.body, { body: [this.stmt(n.body, scope)].filter(Boolean) });
        this.switches--;
        var info = this.sw; this.sw = saved;
        var map = {}, def = null;
        body.body.forEach(function (st, i) { if (st.s === 'case') map[st.v] = i; if (st.s === 'default') def = i; });
        return S('switch', n, { e: se, body: body.body, map: map, def: def, step: true, scope: info });
      }
      case 'case': {
        if (!this.sw) this.fail("'case' can only be used inside a switch.", n);
        var v = constFold(n.e, this.p.enums);
        if (v == null) this.fail('A case needs a fixed value, like case 3: or case MOOD_HAPPY:', n.e);
        if (this.sw.cases[v] != null) this.fail('case ' + v + ' appears twice in this switch.', n, 'First on line ' + this.sw.cases[v] + '.');
        this.sw.cases[v] = n.line;
        return S('case', n, { v: this.sw.ty.signed ? v | 0 : v >>> 0 });
      }
      case 'default':
        if (!this.sw) this.fail("'default' can only be used inside a switch.", n);
        if (this.sw.def) this.fail('A switch can have only one default.', n);
        this.sw.def = n.line;
        return S('default', n);
      case 'break':
        if (!this.loops && !this.switches) this.fail("'break' can only be used inside a loop or a switch.", n);
        return S('break', n, { step: true });
      case 'continue':
        if (!this.loops) this.fail("'continue' can only be used inside a loop.", n);
        return S('continue', n, { step: true });
      case 'return': {
        var rt = this.fn.ty.ret, re = null;
        if (n.e) {
          if (rt.k === 'void') this.fail("'" + this.fn.name + "' is void, so it can't return a value.", n.e, 'Change void to a type like int, or write just return;');
          re = this.assignConv(this.ex(n.e, scope), rt, 'the return value', n.e);
        } else if (rt.k !== 'void' && this.fn.name !== 'main') this.fail("'" + this.fn.name + "' must return a " + typeName(rt) + ' value.', n, 'For example: return 0;');
        return S('return', n, { e: re, step: true });
      }
    }
    this.fail('Unknown statement.', n);
  };
  // statement used as the body of if / while / for: a lone declaration gets its own scope
  K.sub = function (n, scope) {
    var r = this.stmt(n, n.k === 'decl' ? this.newScope(scope, n) : scope);
    return r || S('block', n, { body: [] });
  };

  K.noEffect = function (src, e) {
    if (/^(assign|opassign|incdec|call|bcall|comma|scopy)$/.test(e.op)) return;
    if (e.op === 'conv' && e.e.op && /^(call|bcall)$/.test(e.e.op)) return;
    if (e.ty && e.ty.k === 'void') return;              // (void)x; — "yes, I know it's unused"
    if (src.k === 'cast' && /void/.test(srcText(src))) return;
    if (src.k === 'bin' && src.op === '==') { this.warn("This comparison does nothing. Did you mean '='?", src.opTok || src, 'x == 5 asks a question. x = 5 stores 5 in x.'); return; }
    this.warn("This line computes a value but doesn't store it anywhere.", src, 'Assign it to something, for example: x = ' + srcText(src) + ';');
  };

  // ---- initializers → list of stores relative to the object ----
  K.initOps = function (ty, init, off, ops, scope) {
    var self = this;
    if (init.k === 'init') {
      if (ty.k === 'array') {
        ops.push({ o: 'zero', off: off, size: ty.size });
        var idx = 0;
        init.items.forEach(function (it) {
          if (it.desig && it.desig.field) self.fail('Use [index] = for arrays, not .field =', it.tok);
          if (it.desig) idx = it.desig.index;
          if (idx >= ty.len || idx < 0) self.fail('Too many values: this array holds only ' + ty.len + '.', it.val);
          self.initOps(ty.of, it.val, off + idx * ty.of.size, ops, scope, true);
          idx++;
        });
        return;
      }
      if (ty.k === 'struct') {
        ops.push({ o: 'zero', off: off, size: ty.size });
        var fi = 0;
        init.items.forEach(function (it) {
          if (it.desig && it.desig.index != null) self.fail('Use .field = for structs, not [index] =', it.tok);
          if (it.desig) {
            fi = -1;
            for (var k = 0; k < ty.fields.length; k++) if (ty.fields[k].name === it.desig.field.v) fi = k;
            if (fi < 0) self.fieldError(ty, it.desig.field.v, it.desig.field);
          }
          if (fi >= ty.fields.length) self.fail('Too many values: ' + typeName(ty) + ' has only ' + ty.fields.length + ' fields.', it.val);
          var f = ty.fields[fi];
          self.initOps(f.ty, it.val, off + f.offset, ops, scope, true);
          fi++;
        });
        return;
      }
      if (init.items.length !== 1 || init.items[0].desig) this.fail('A ' + typeName(ty) + ' holds one value, so use one value without { }.', init);
      return this.initOps(ty, init.items[0].val, off, ops, scope);
    }
    if (ty.k === 'array') {
      if (init.k === 'str' && isInt(ty.of) && ty.of.size === 1) {
        var n = init.bytes.length;
        if (n > ty.len) this.fail('This text has ' + n + ' characters but the array holds only ' + ty.len + '.', init,
          ty.len === 16 ? 'face.message holds 16 characters.' : 'Make the array bigger, or the text shorter.');
        ops.push({ o: 'zero', off: off, size: ty.size });
        ops.push({ o: 'bytes', off: off, bytes: init.bytes.slice(0, ty.len) });
        if (n === ty.len) this.warn('The text fills the whole array, so there is no room for the \\0 at the end.', init);
        return;
      }
      this.fail('Use { } to give an array its values, like int a[3] = {1, 2, 3};', init);
    }
    var e = this.ex(init, scope);
    if (ty.k === 'struct') {
      e = this.rv(e);
      if (e.ty !== ty) this.fail("Can't use " + typeName(e.ty) + ' to set a ' + typeName(ty) + '.', init);
      ops.push({ o: 'copy', off: off, size: ty.size, e: e });
      return;
    }
    ops.push({ o: 'store', off: off, ty: ty, e: this.assignConv(e, ty, this.declName || 'this variable', init) });
  };

  // ---- expressions ----
  function X(op, src, o) {
    o = o || {}; o.op = op;
    if (src) { o.pos = src.pos; o.end = src.end; o.line = src.line; }
    return o;
  }
  K.conv = function (e, ty) {
    if (same(e.ty, ty)) return e;
    if (e.op === 'num' && ty.k !== 'ptr') return X('num', e, { v: convConst(e.v, ty), ty: ty });
    return X('conv', e, { e: e, ty: ty, from: e.ty });
  };
  function fmtNum(v) { return String(Math.round(v * 1e6) / 1e6); }
  function rangeOf(ty) {
    if (ty.k !== 'int') return '';
    var bits = ty.size * 8;
    return ty.signed ? -Math.pow(2, bits - 1) + '..' + (Math.pow(2, bits - 1) - 1) : '0..' + (Math.pow(2, bits) - 1);
  }
  function convConst(v, ty) {
    if (ty.k === 'float') return ty.size === 4 ? Math.fround(v) : v;
    v = Math.trunc(v);
    if (ty.bool) return v ? 1 : 0;
    if (ty.size === 1) return ty.signed ? (v << 24) >> 24 : v & 0xFF;
    if (ty.size === 2) return ty.signed ? (v << 16) >> 16 : v & 0xFFFF;
    return ty.signed ? v | 0 : v >>> 0;
  }
  // value context: arrays become a pointer to their first element
  K.rv = function (e) {
    if (e.ty.k === 'array') return X('decay', e, { e: e, ty: ptr(e.ty.of) });
    if (e.ty.k === 'func') this.fail("'" + e.name + "' is a function. To call it, write " + e.name + '().', e);
    return e;
  };
  K.isNullConst = function (e) { return (e.op === 'num' && isInt(e.ty) && e.v === 0) || (e.op === 'num' && e.isNull); };

  K.assignConv = function (e, ty, what, src) {
    e = this.rv(e);
    var et = e.ty;
    if (et.k === 'void') this.fail('This gives no value (it returns void), so it can\'t be used as ' + what + '.', src);
    if (ty.k === 'struct') {
      if (et !== ty) this.fail("Can't use " + typeName(et) + ' as ' + what + ' (' + typeName(ty) + ').', src);
      return e;
    }
    if (isArith(ty)) {
      if (isArith(et)) {
        if (e.op === 'num') {
          var cv = convConst(e.v, ty);
          if (cv !== e.v && !(ty.bool)) {
            if (isInt(ty) && e.v === Math.trunc(e.v)) this.warn(fmtNum(e.v) + " doesn't fit in " + typeName(ty) + ' (' + rangeOf(ty) + '), so ' + what + ' becomes ' + cv + '.', src);
            else if (isInt(ty)) this.warn(typeName(ty) + ' has no decimals, so ' + fmtNum(e.v) + ' becomes ' + cv + '.', src);
          }
          return X('num', e, { v: cv, ty: ty });
        }
        var c = this.conv(e, ty);
        if (c.op === 'conv' && isInt(ty) && !ty.bool) c.note = what;     // vm.js reports values that change
        return c;
      }
      if (isPtr(et)) {
        if (ty.bool) return X('conv', e, { e: e, ty: ty, from: et });
        this.fail("Can't store a pointer (" + typeName(et) + ') in ' + what + ' (' + typeName(ty) + ').', src,
          et.to.k === 'int' && et.to.size === 1 ? 'To read the character it points to, use *' + srcText(src) + ' or ' + srcText(src) + '[0].' : 'To read the value it points to, use *' + srcText(src) + '.');
      }
    }
    if (isPtr(ty)) {
      if (isPtr(et) && same(ty, et)) return e;
      if (isPtr(et)) {
        if (!same(ty.to, et.to) && ty.to.k !== 'void' && et.to.k !== 'void')
          this.warn('The pointer types are different (' + typeName(et) + ' → ' + typeName(ty) + ').', src, 'If this is on purpose, write a cast: (' + typeName(ty) + ')');
        return X('conv', e, { e: e, ty: ty, from: et });
      }
      if (isInt(et) && this.isNullConst(e)) return X('num', e, { v: 0, ty: ty, isNull: true });
      if (isInt(et)) this.fail("Can't put a number into a pointer (" + what + ').', src, 'Use & to get an address, like &x. For a fixed address use a cast: (' + typeName(ty) + ')0x1000');
    }
    this.fail("Can't use " + typeName(et) + ' as ' + what + ' (' + typeName(ty) + ').', src);
  };

  K.lvalue = function (e, src, what) {
    if (!e.lv) this.fail('You can only ' + what + ' a variable, an array element or a field — not ' + srcText(src) + '.', src);
    if (e.ty.k === 'array') {
      var hint = isInt(e.ty.of) && e.ty.of.size === 1 ? 'To put text in a char array, use strcpy: strcpy(' + srcText(src) + ', "text");' : 'Change the elements one by one, like ' + srcText(src) + '[0] = ...;';
      this.fail("Arrays can't be changed with " + (what === 'assign to' ? "'='" : what) + '.', src, hint);
    }
    if (e.ro) this.fail("A string literal can't be changed.", src);
    if (e.op === 'var' && e.sym.isConst) this.fail("'" + e.sym.name + "' is const, so it can't be changed.", src);
    if (e.ty.k === 'func') this.fail("A function can't be changed.", src);
  };

  K.ex = function (n, scope) {
    var self = this, l, r, e;
    switch (n.k) {
      case 'num':
        if (n.isFloat) return X('num', n, { v: n.isF32 ? Math.fround(n.v) : n.v, ty: n.isF32 ? T.float : T.double });
        return X('num', n, { v: n.v, ty: (n.unsigned || n.v > 0x7FFFFFFF) ? T.uint : T.int });
      case 'str':
        return X('str', n, { addr: this.intern(n.bytes), ty: arr(T.char, n.bytes.length + 1), lv: true, ro: true, bytes: n.bytes });
      case 'id': {
        var sym = this.lookup(n.name, scope);
        if (!sym) this.unknownName(n, scope);
        if (sym.kind === 'const') return X('num', n, { v: sym.v, ty: sym.ty, isNull: sym.isNull, cname: n.name });
        if (sym.kind === 'var') { if (sym.extern) sym.used = true; return X('var', n, { sym: sym, ty: sym.ty, lv: true, name: n.name }); }
        return X('fname', n, { sym: sym, ty: sym.ty, name: n.name });
      }
      case 'comma':
        l = this.ex(n.l, scope); r = this.rv(this.ex(n.r, scope));
        return X('comma', n, { l: l, r: r, ty: r.ty });
      case 'cond': {
        var c = this.cond(n.c, scope, 'The ? : condition');
        var a = this.rv(this.ex(n.a, scope)), b = this.rv(this.ex(n.b, scope)), ty;
        if (isArith(a.ty) && isArith(b.ty)) { ty = usual(a.ty, b.ty); a = this.conv(a, ty); b = this.conv(b, ty); }
        else if (isPtr(a.ty) && (isPtr(b.ty) || this.isNullConst(b))) { ty = a.ty; b = this.conv(b, ty); }
        else if (isPtr(b.ty) && this.isNullConst(a)) { ty = b.ty; a = this.conv(a, ty); }
        else if (a.ty === b.ty) ty = a.ty;
        else if (a.ty.k === 'void' && b.ty.k === 'void') ty = T.void;
        else this.fail('The two sides of ? : have different types (' + typeName(a.ty) + ' and ' + typeName(b.ty) + ').', n);
        return X('cond', n, { c: c, a: a, b: b, ty: ty });
      }
      case 'assign': {
        l = this.ex(n.l, scope);
        this.lvalue(l, n.l, 'assign to');
        if (n.op === '=') {
          r = this.ex(n.r, scope);
          if (l.ty.k === 'struct') {
            r = this.rv(r);
            if (r.ty !== l.ty) this.fail("Can't assign " + typeName(r.ty) + ' to ' + typeName(l.ty) + '.', n);
            return X('scopy', n, { t: l, e: r, size: l.ty.size, ty: l.ty });
          }
          if (r.op === 'str' && l.ty.k === 'ptr' && l.ty.to.k === 'int' && l.ty.to.size === 1) { /* char *p = "x" is fine */ }
          return X('assign', n, { t: l, e: this.assignConv(r, l.ty, srcText(n.l), n.r), ty: l.ty });
        }
        var o = n.op.slice(0, -1);
        r = this.rv(this.ex(n.r, scope));
        if (isPtr(l.ty) && (o === '+' || o === '-')) {
          if (!isInt(r.ty)) this.fail('You can only add or subtract a whole number to a pointer.', n.r);
          this.ptrArith(l.ty, n);
          return X('opassign', n, { o: o, t: l, e: this.conv(r, T.int), ty: l.ty, scale: l.ty.to.size, isPtr: true });
        }
        if (!isArith(l.ty) || !isArith(r.ty)) this.fail("Can't use " + n.op + ' with ' + typeName(l.ty) + ' and ' + typeName(r.ty) + '.', n);
        var oty;
        if (o === '<<' || o === '>>') { this.intOnly(l, r, n.op, n); oty = promote(l.ty); r = this.conv(r, promote(r.ty)); }
        else { if (/^[%&|^]$/.test(o)) this.intOnly(l, r, n.op, n); oty = usual(l.ty, r.ty); r = this.conv(r, oty); }
        return X('opassign', n, { o: o, t: l, e: r, oty: oty, ty: l.ty });
      }
      case 'bin': {
        if (n.op === '&&' || n.op === '||') {
          l = this.cond(n.l, scope, "The left side of '" + n.op + "'");
          r = this.cond(n.r, scope, "The right side of '" + n.op + "'");
          return X(n.op === '&&' ? 'and' : 'or', n, { l: l, r: r, ty: T.int });
        }
        l = this.rv(this.ex(n.l, scope)); r = this.rv(this.ex(n.r, scope));
        return this.binop(n.op, l, r, n);
      }
      case 'un': {
        if (n.op === '&') {
          e = this.ex(n.e, scope);
          if (e.op === 'fname') this.fail("Function pointers aren't supported in ShifraBot C.", n);
          if (!e.lv) this.fail('& gives the address of a variable, but ' + srcText(n.e) + " isn't stored anywhere.", n);
          return X('addr', n, { e: e, ty: ptr(e.ty) });
        }
        if (n.op === '*') {
          e = this.rv(this.ex(n.e, scope));
          if (!isPtr(e.ty)) this.fail('* reads what a pointer points to, but ' + srcText(n.e) + ' is ' + typeName(e.ty) + ', not a pointer.', n);
          if (e.ty.to.k === 'void') this.fail("A void * can't be read directly. Cast it first, like *(uint8_t *)" + srcText(n.e), n);
          return X('deref', n, { e: e, ty: e.ty.to, lv: true });
        }
        e = this.rv(this.ex(n.e, scope));
        if (n.op === '!') {
          if (!isScalar(e.ty)) this.fail("'!' needs a number or a pointer.", n);
          return X('not', n, { e: e, ty: T.int });
        }
        if (n.op === '~') {
          if (!isInt(e.ty)) this.fail("'~' flips the bits of a whole number, not of " + typeName(e.ty) + '.', n);
          var bt = promote(e.ty);
          return X('bnot', n, { e: this.conv(e, bt), ty: bt });
        }
        if (!isArith(e.ty)) this.fail("'" + n.op + "' needs a number, not " + typeName(e.ty) + '.', n);
        var nt = promote(e.ty);
        e = this.conv(e, nt);
        if (n.op === '+') return e;
        // -2147483648 (INT_MIN written as a literal) is an int, like in C99 where 2147483648 is a long long
        if (e.op === 'num' && e.v === 2147483648 && !nt.signed && !/[uU]/.test(SRC.slice(n.e.pos, n.e.end))) return X('num', n, { v: -2147483648, ty: T.int });
        if (e.op === 'num') return X('num', n, { v: convConst(-e.v, nt), ty: nt });
        return X('neg', n, { e: e, ty: nt });
      }
      case 'pre': case 'post': {
        e = this.ex(n.e, scope);
        this.lvalue(e, n.e, n.op === '++' ? 'increase (++)' : 'decrease (--)');
        if (!isScalar(e.ty)) this.fail(n.op + ' needs a number or a pointer.', n);
        if (isPtr(e.ty)) this.ptrArith(e.ty, n);
        return X('incdec', n, { t: e, d: n.op === '++' ? 1 : -1, post: n.k === 'post', ty: e.ty, scale: isPtr(e.ty) ? e.ty.to.size : 1 });
      }
      case 'cast': {
        e = this.rv(this.ex(n.e, scope));
        var ct = n.ty;
        if (ct.k === 'void') return X('conv', n, { e: e, ty: T.void, from: e.ty });
        if (!isScalar(ct)) this.fail("You can only cast to a number or pointer type, not to " + typeName(ct) + '.', n);
        if (!isScalar(e.ty)) this.fail("Can't cast " + typeName(e.ty) + ' to ' + typeName(ct) + '.', n);
        if ((ct.k === 'float' && isPtr(e.ty)) || (isPtr(ct) && e.ty.k === 'float')) this.fail("Can't cast between pointers and decimal numbers.", n);
        if (e.op === 'num' && !isPtr(ct)) return X('num', n, { v: convConst(e.v, ct), ty: ct });
        return X('conv', n, { e: e, ty: ct, from: e.ty, cast: true });
      }
      case 'sizeof_t':
        if (n.ty.k === 'void') this.fail("sizeof(void) doesn't exist.", n);
        if (n.ty.k === 'struct' && !n.ty.complete) this.fail('struct ' + n.ty.tag + " isn't defined.", n);
        return X('num', n, { v: n.ty.size, ty: T.size_t });
      case 'sizeof_e': {
        e = this.ex(n.e, scope);
        if (e.ty.k === 'func') this.fail("sizeof can't measure a function.", n);
        return X('num', n, { v: e.ty.size, ty: T.size_t });
      }
      case 'index': {
        var base = this.rv(this.ex(n.a, scope)), idx = this.rv(this.ex(n.i, scope));
        if (isInt(base.ty) && isPtr(idx.ty)) { var tmp = base; base = idx; idx = tmp; }
        if (!isPtr(base.ty)) this.fail("'" + srcText(n.a) + "' is not an array or pointer, so [ ] can't be used on it.", n);
        if (!isInt(idx.ty)) this.fail('The index inside [ ] must be a whole number, not ' + typeName(idx.ty) + '.', n.i);
        this.ptrArith(base.ty, n);
        var p = X('ptradd', n, { p: base, i: this.conv(idx, T.int), scale: base.ty.to.size, ty: base.ty });
        return X('deref', n, { e: p, ty: base.ty.to, lv: true, index: true });
      }
      case 'dot': case 'arrow': {
        e = this.ex(n.e, scope);
        var st;
        if (n.k === 'dot') {
          if (isPtr(e.ty) && e.ty.to.k === 'struct') this.fail("'" + srcText(n.e) + "' is a pointer, so use -> instead of '.'", n, srcText(n.e) + '->' + n.name);
          if (e.ty.k !== 'struct') this.fail("'" + srcText(n.e) + "' is " + typeName(e.ty) + ', not a struct, so it has no fields.', n);
          st = e.ty;
        } else {
          e = this.rv(e);
          if (e.ty.k === 'struct') this.fail("'" + srcText(n.e) + "' is a struct, not a pointer, so use '.' instead of ->", n, srcText(n.e) + '.' + n.name);
          if (!isPtr(e.ty) || e.ty.to.k !== 'struct') this.fail("-> needs a pointer to a struct, but '" + srcText(n.e) + "' is " + typeName(e.ty) + '.', n);
          st = e.ty.to;
          e = X('deref', n.e, { e: e, ty: st, lv: true });
        }
        if (!st.complete) this.fail(typeName(st) + " isn't defined yet.", n);
        var f = null;
        st.fields.forEach(function (x) { if (x.name === n.name) f = x; });
        if (!f) this.fieldError(st, n.name, n.nameTok);
        return X('member', n, { e: e, off: f.offset, field: f, ty: f.ty, lv: true, ro: e.ro });
      }
      case 'call': return this.call(n, scope);
      case 'init': this.fail('{ } lists can only be used when declaring a variable, like int a[3] = {1, 2, 3};', n);
    }
    this.fail("This expression isn't supported.", n);
  };

  K.ptrArith = function (pt, n) {
    if (pt.to.k === 'void') this.fail("Can't do arithmetic on a void * (its size is unknown). Cast it first, like (uint8_t *)p.", n);
    if (pt.to.k === 'struct' && !pt.to.complete) this.fail('struct ' + pt.to.tag + " isn't defined.", n);
  };
  K.intOnly = function (l, r, op, n) {
    if (!isInt(l.ty) || !isInt(r.ty)) this.fail("'" + op + "' works only with whole numbers, not " + typeName(isInt(l.ty) ? r.ty : l.ty) + '.', n);
  };
  K.binop = function (op, l, r, n) {
    var ty;
    if (op === '+' || op === '-') {
      if (isPtr(l.ty) && isInt(r.ty)) { this.ptrArith(l.ty, n); return X('ptradd', n, { p: l, i: this.conv(r, T.int), scale: l.ty.to.size, neg: op === '-', ty: l.ty }); }
      if (op === '+' && isInt(l.ty) && isPtr(r.ty)) { this.ptrArith(r.ty, n); return X('ptradd', n, { p: r, i: this.conv(l, T.int), scale: r.ty.to.size, ty: r.ty }); }
      if (op === '-' && isPtr(l.ty) && isPtr(r.ty)) {
        if (!same(l.ty.to, r.ty.to)) this.fail('You can only subtract pointers of the same type.', n);
        this.ptrArith(l.ty, n);
        return X('ptrdiff', n, { l: l, r: r, scale: l.ty.to.size, ty: T.int });
      }
    }
    if (/^(==|!=|<|>|<=|>=)$/.test(op)) {
      if (isArith(l.ty) && isArith(r.ty)) { ty = usual(l.ty, r.ty); return X('bin', n, { o: op, l: this.conv(l, ty), r: this.conv(r, ty), oty: ty, ty: T.int }); }
      if (isPtr(l.ty) || isPtr(r.ty)) {
        if (isPtr(l.ty) && isPtr(r.ty)) {
          if (!same(l.ty.to, r.ty.to) && l.ty.to.k !== 'void' && r.ty.to.k !== 'void') this.warn('Comparing pointers of different types.', n);
        } else {
          var num = isPtr(l.ty) ? r : l;
          if (!isInt(num.ty)) this.fail("Can't compare a pointer with " + typeName(num.ty) + '.', n);
          if (!this.isNullConst(num)) this.warn('Comparing a pointer with a number. Did you mean *' + srcText(isPtr(l.ty) ? n.l : n.r) + '?', n);
        }
        return X('bin', n, { o: op, l: X('conv', l, { e: l, ty: T.uint, from: l.ty }), r: X('conv', r, { e: r, ty: T.uint, from: r.ty }), oty: T.uint, ty: T.int });
      }
      this.fail("Can't compare " + typeName(l.ty) + ' with ' + typeName(r.ty) + '.', n);
    }
    if (!isArith(l.ty) || !isArith(r.ty)) {
      var bad = isArith(l.ty) ? r : l;
      if (bad.ty.k === 'struct') this.fail("Can't use '" + op + "' with a whole struct. Use one of its fields, like " + srcText(bad === l ? n.l : n.r) + '.mood', n);
      this.fail("Can't use '" + op + "' with " + typeName(l.ty) + ' and ' + typeName(r.ty) + '.', n);
    }
    if (op === '<<' || op === '>>') {
      this.intOnly(l, r, op, n);
      ty = promote(l.ty);
      return X('bin', n, { o: op, l: this.conv(l, ty), r: this.conv(r, promote(r.ty)), oty: ty, ty: ty });
    }
    if (/^[%&|^]$/.test(op)) this.intOnly(l, r, op, n);
    ty = usual(l.ty, r.ty);
    if ((op === '/' || op === '%') && r.op === 'num' && r.v === 0 && isInt(ty)) this.fail('Dividing by zero is not allowed.', n);
    if (op === '/' && isInt(ty) && n.r.k === 'num' && n.l.k === 'num' && n.l.v % n.r.v) this.warn(srcText(n) + ' is a whole-number division: the result is ' + ((n.l.v / n.r.v) | 0) + ', not ' + n.l.v / n.r.v + '.', n);
    return X('bin', n, { o: op, l: this.conv(l, ty), r: this.conv(r, ty), oty: ty, ty: ty });
  };

  K.unknownName = function (n, scope) {
    var name = n.name, hint = '';
    var pre = ['MOOD_', 'COLOR_', 'FX_', 'TOUCH_'];
    for (var i = 0; i < pre.length; i++) if (CONSTS[pre[i] + name.toUpperCase()] != null) hint = 'Did you mean ' + pre[i] + name.toUpperCase() + '?';
    if (!hint && name === 'message') hint = 'message is a field of face: face.message';
    if (!hint && FACE_T.fields.some(function (f) { return f.name === name; })) hint = name + ' is a field of face: face.' + name;
    if (!hint) { var s = suggest(name, this.allNames(scope)); if (s) hint = 'Did you mean ' + s + '?'; }
    if (!hint) hint = 'Declare it first, for example: int ' + name + ' = 0;';
    this.fail("'" + name + "' is not declared.", n, hint);
  };
  K.fieldError = function (st, name, at) {
    var names = st.fields.map(function (f) { return f.name; });
    var s = suggest(name, names);
    if (!s && /colou?r/i.test(name)) s = names.filter(function (x) { return /color/.test(x); })[0];
    this.fail(typeName(st) + " has no field '" + name + "'.", at, (s ? 'Did you mean ' + s + '? ' : '') + 'Fields: ' + names.join(', '));
  };

  K.call = function (n, scope) {
    var self = this;
    if (n.f.k !== 'id') this.fail('Only functions can be called with ( ).', n.f);
    var sym = this.lookup(n.f.name, scope);
    if (!sym) {
      var name = n.f.name, alias = ALIASES[name], s = alias || suggest(name, this.allNames(scope));
      this.fail("There's no function called '" + name + "'.", n.f, s ? 'Did you mean ' + s + '()?' : 'Write the function first, or check its spelling.');
    }
    if (sym.kind !== 'func' && sym.kind !== 'builtin') this.fail("'" + n.f.name + "' is a " + (sym.kind === 'const' ? 'constant' : 'variable') + ', not a function.', n.f);
    if (this.inGlobalInit) this.fail("Global variables can't start with a function call. Set the value inside main().", n);
    var ft = sym.ty, want = ft.params.length, got = n.args.length;
    if (got < want || (got > want && !ft.variadic)) {
      var sig = n.f.name + '(' + ft.params.map(typeName).join(', ') + (ft.variadic ? ', ...' : '') + ')';
      this.fail(n.f.name + '() takes ' + (want === 0 ? 'no values' : want + (ft.variadic ? ' or more' : '') + ' value' + (want > 1 ? 's' : '')) + ', but you gave ' + got + '.', n, sig);
    }
    if (sym.kind === 'func') { sym.used = true; sym.usedAt = sym.usedAt || n.f; }
    var args = n.args.map(function (a, i) {
      if (i < want) {
        var pt = ft.params[i], v = self.ex(a, scope);
        if (pt.k === 'struct') {
          v = self.rv(v);
          if (v.ty !== pt) self.fail('Value ' + (i + 1) + ' of ' + n.f.name + '() must be ' + typeName(pt) + '.', a);
          return X('sarg', a, { e: v, size: pt.size, ty: pt });
        }
        if (sym.kind === 'builtin' && isPtr(pt) && v.ty.k === 'struct') self.fail('Value ' + (i + 1) + ' of ' + n.f.name + '() must be a pointer. Use &' + srcText(a), a);
        return self.assignConv(v, pt, 'value ' + (i + 1) + ' of ' + n.f.name + '()', a);
      }
      var x = self.rv(self.ex(a, scope));                 // ... : default promotions
      if (x.ty.k === 'struct') self.fail("A whole struct can't be passed to " + n.f.name + '(). Pass one field.', a);
      if (x.ty.k === 'void') self.fail('This gives no value (void).', a);
      if (x.ty.k === 'float') return self.conv(x, T.double);
      if (isInt(x.ty)) return self.conv(x, promote(x.ty));
      return x;
    });
    if (sym.kind === 'builtin') {
      var hd = HEADER_OF[sym.name];
      if (hd && this.includes.indexOf(hd) < 0 && !this.implicitSeen[sym.name]) {
        this.implicitSeen[sym.name] = 1;
        this.warn("Implicit declaration of '" + sym.name + "': it lives in <" + hd + '>, which this file doesn\'t include.', n.f, 'Add #include <' + hd + '> at the top. (Real compilers with -Werror refuse this.)');
      }
      if (/printf$/.test(sym.name)) this.checkFormat(n, args, sym.name);
      return X('bcall', n, { name: sym.name, args: args, ty: ft.ret });
    }
    return X('call', n, { fn: sym, name: sym.name, args: args, ty: ft.ret });
  };

  K.checkFormat = function (n, args, name) {
    var fi = name === 'printf' ? 0 : name === 'sprintf' ? 1 : 2;
    var f = args[fi];
    while (f && f.op === 'conv') f = f.e;
    if (!f || f.op !== 'decay' || f.e.op !== 'str') return;
    var fmt = String.fromCharCode.apply(null, f.e.bytes), re = /%([-+ 0#]*)(\*|\d+)?(?:\.(\*|\d+))?(hh|h|ll|l|z)?([diouxXcspfeEgG%]?)/g, m, k = fi + 1;
    while ((m = re.exec(fmt))) {
      if (m[5] === '%') continue;
      if (!m[5]) { this.warn("'%' in printf must be followed by a letter like %d, %s or %x. To print % itself, write %%.", n.args[fi]); return; }
      if (m[2] === '*') k++;
      if (m[3] === '*') k++;
      var a = args[k], src = n.args[k];
      if (!a) { this.warn(name + ' has more % codes than values.', n.args[fi], 'Each %d, %s, %x … needs a value after the text.'); return; }
      var c = m[5];
      if (c === 's' && !(isPtr(a.ty))) this.warn('%s prints text, but ' + srcText(src) + ' is ' + typeName(a.ty) + '.', src, isInt(a.ty) ? 'Use %d for numbers, or %c for one character.' : '');
      else if (/[diouxXc]/.test(c) && !isInt(a.ty)) this.warn('%' + c + ' prints a whole number, but ' + srcText(src) + ' is ' + typeName(a.ty) + '.', src, a.ty.k === 'float' ? 'Use %f for decimal numbers.' : isPtr(a.ty) ? 'Use %s for text, or %p for an address.' : '');
      else if (/[feEgG]/.test(c) && a.ty.k !== 'float') this.warn('%' + c + ' prints a decimal number, but ' + srcText(src) + ' is ' + typeName(a.ty) + '.', src, 'Use %d for whole numbers.');
      else if (c === 'p' && !isPtr(a.ty)) this.warn('%p prints an address, but ' + srcText(src) + ' is ' + typeName(a.ty) + '.', src);
      k++;
    }
    if (k < args.length) this.warn(name + ' has more values than % codes, so some are not printed.', n.args[k]);
  };

  // ================= public entry =================
  // Returns {ok, errors[], warnings[], program}
  // opts.object: compile ONE file of a multi-file program (no main needed; functions and extern variables
  // defined in other files are left for the linker) → res.symbols
  function compile(src, opts) {
    opts = opts || {};
    var warnings = [], errors = [];
    SRC = src;
    try {
      var toks = lex(src, warnings);
      var pp = preprocess(toks, src, warnings);
      var parser = new Parser(pp.toks);
      var items = parser.program();
      var ck = new Checker(parser, warnings);
      ck.includes = pp.includes; ck.implicitSeen = {}; ck.object = !!opts.object; ck.undef = [];
      var main = ck.run(items);
      errors = ck.errors;
      if (errors.length) return { ok: false, errors: sortErr(errors), warnings: warnings };
      var g = ck.global.names, syms = { funcs: [], vars: [], undef: ck.undef.slice(), externs: [], macros: Object.keys(pp.macros) };
      Object.keys(g).forEach(function (nm) {
        var x = g[nm];
        if (x.kind === 'func' && x.def) syms.funcs.push({ name: nm, isStatic: !!x.isStatic, line: x.def.line });
        else if (x.kind === 'var' && x.storage === 'global' && !x.builtin) { if (x.extern) { if (x.used) syms.externs.push(nm); } else syms.vars.push({ name: nm, isStatic: !!x.isStatic, line: x.line }); }
      });
      return {
        ok: true, errors: [], warnings: warnings,
        program: {
          main: main, funcs: ck.funcs, globals: ck.globals, ginit: ck.ginit,
          strings: ck.strings, rodataEnd: ck.ro, globalsEnd: ck.gptr, source: src, includes: pp.includes
        },
        symbols: syms
      };
    } catch (e) {
      // ((((… or {{{{… nested thousands of times: the compiler itself runs out of stack
      if (e instanceof RangeError) e = CErr('Your code is nested too deeply (thousands of ( or { inside each other). Split it into smaller pieces.', { line: 1, col: 1, pos: 0, end: 1 });
      if (!e.shifra) { e.msg = e.message; throw e; }
      return { ok: false, errors: [e], warnings: warnings };
    }
  }
  function sortErr(list) { return list.slice().sort(function (a, b) { return (a.pos || 0) - (b.pos || 0); }); }

  SH.C = {
    compile: compile, MAP: MAP, T: T, FACE_T: FACE_T, CONSTS: CONSTS, BUILTINS: BUILTINS, HEADER_OF: HEADER_OF,
    typeName: typeName, ptr: ptr, arr: arr, isInt: isInt, isPtr: isPtr, convConst: convConst, rangeOf: rangeOf
  };
})();
