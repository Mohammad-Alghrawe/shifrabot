// ShifraBot — visual explanations for the course.
//
// 1. Memory movie: Viz.trace(src) runs a program statement by statement and records every
//    variable's bytes; Viz.player(root, trace, editor, api) plays it back: variables as byte cells
//    with addresses, array indexes, struct fields and padding, changed bytes flashing, and an arrow
//    from every pointer to the bytes it points at. The robot's face follows the steps.
// 2. Diagrams: small interactive pictures for the hard topics (Viz.widget(name, root, api)):
//    ascii · string · array · pointer · memmap · overflow · struct
// api: { showFace(bytes) } — sends a face to the robot (real or virtual).
(function () {
  'use strict';
  var SH = window.ShifraBot, C = SH.C, VM = SH.VM, Face = SH.Face, MAP = C.MAP;
  var FC = ['f-msg', 'f-mood', 'f-lx', 'f-ly', 'f-open', 'f-color', 'f-bright', 'f-fx'];
  var SHORT = ['msg', 'mood', 'lx', 'ly', 'open', 'col', 'brt', 'fx'];   // short field names for narrow cells
  var FIELD_HUES = ['#4FC3F7', '#FF8A65', '#81C784', '#CE93D8', '#FFD54F', '#F06292', '#90A4AE', '#AED581'];

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function hex(v, w) { var s = (v >>> 0).toString(16).toUpperCase(); while (s.length < (w || 4)) s = '0' + s; return '0x' + s; }
  function h2(v) { return (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); }
  function chr(b) { return b === 0 ? '\\0' : b === 10 ? '\\n' : b >= 32 && b < 127 ? String.fromCharCode(b) : '·'; }
  function strip(src) { return src.replace(/\/\*[\s\S]*?(\*\/|$)/g, ' ').replace(/\/\/[^\n]*/g, ' ').replace(/"(?:\\.|[^"\\\n])*"/g, '""'); }

  // ================= 1. memory movie =================
  var MV = function () { return Object.create(SH.MemView.prototype); };

  // per-byte description of a type: [{g: group index, label, pad, field}]
  function cellsOf(ty, size) {
    var out = [];
    function walk(t, base, prefix, g) {
      if (t.k === 'array') {
        for (var i = 0; i < t.len && base + i * t.of.size < size; i++) {
          var b0 = out.length;
          walk(t.of, base + i * t.of.size, prefix + '[' + i + ']', i);
          if (out[b0]) { out[b0].label = '[' + i + ']'; out[b0].start = true; }
        }
        return;
      }
      if (t.k === 'struct') {
        var off = 0;
        t.fields.forEach(function (f, fi) {
          while (off < f.offset && base + off < size) { out.push({ g: g, pad: true }); off++; }
          var b0 = out.length;
          walk(f.ty, base + f.offset, prefix + '.' + f.name, g);
          for (var k = b0; k < out.length; k++) { out[k].field = fi; out[k].fname = f.name; }
          if (out[b0] && !out[b0].label) { out[b0].label = f.name; out[b0].start = true; }
          off = f.offset + f.ty.size;
        });
        while (off < t.size && base + off < size) { out.push({ g: g, pad: true }); off++; }
        return;
      }
      for (var k = 0; k < t.size && base + k < size; k++) out.push({ g: g, char: t.k === 'int' && t.size === 1 && /char/.test(t.name) });
    }
    walk(ty, 0, '', 0);
    return out;
  }

  function snap(vm, mv, ev, kind, out, showFace) {
    var objs = mv.layout(vm), vars = [];
    objs.forEach(function (o) {
      if (o.face && !showFace) return;
      var size = Math.min(o.ty.size, 64), v = { key: o.key, name: o.name, face: !!o.face, freed: !!o.freed, scope: o.face ? 'face' : o.scope === 'global' || o.scope === 'static' ? 'globals' : o.scope,
        frame: o.frame, type: C.typeName(o.ty), ty: o.ty, addr: o.addr, size: o.ty.size, bytes: vm.mem.slice(o.addr, o.addr + size) };
      try { v.val = mv.value(vm, objs, vm.mem, o.addr, o.ty); } catch (e) { v.val = '?'; }
      if (o.ty.k === 'ptr') {
        var p = vm.dv.getUint32(o.addr, true), tgt = mv.owner(objs, p);
        v.ptr = p === 0 ? { nul: true } : tgt && (!tgt.face || showFace) ? { key: tgt.key, off: p - tgt.addr, size: Math.max(1, o.ty.to.size || 1), freed: !!tgt.freed } : { lost: true, addr: p };
      }
      vars.push(v);
    });
    return { kind: kind, line: ev && ev.line, pos: ev && ev.pos, end: ev && ev.end, out: out, vars: vars, frames: vm.frames.map(function (f) { return f.fn.name; }), sp: vm.sp,
      face: showFace ? vm.faceBytes() : null };
  }

  // → {steps[], error, compileErrors, truncated}
  function trace(src, opts) {
    opts = opts || {};
    var res = C.compile(src);
    if (!res.ok) return { compileErrors: res.errors, steps: [] };
    var out = '', clock = 0, steps = [], mv = MV(), showFace = /\bface\b/.test(strip(src));
    var vm = new VM(res.program, { out: function (s, k) { if (k !== 'note' && out.length < 4000) out += s; }, now: function () { return clock; }, sensor: function () { return null; }, args: opts.args });
    var g = vm.run(), it, val, r = { steps: steps }, max = opts.max || 300;
    try {
      for (;;) {
        it = g.next(val); val = undefined;
        if (it.done) { steps.push(snap(vm, mv, null, 'end', out, showFace)); break; }
        var e = it.value;
        if (e.t === 'step') { steps.push(snap(vm, mv, e, 'step', out, showFace)); if (steps.length >= max) { r.truncated = true; break; } }
        else if (e.t === 'sleep') clock += e.ms;
        else if (e.t === 'touch') { r.waiting = true; break; }
      }
    } catch (x) {
      if (!x.shifra) throw x;
      r.error = x;
      steps.push(snap(vm, mv, { line: x.line, pos: x.pos, end: x.end }, 'error', out, showFace));
    }
    return r;
  }

  // the player: controls, the "next line", memory, output
  function player(root, tr, editor, api) {
    api = api || {};
    root.innerHTML = '';
    var box = el('div', 'tv');
    var bar = el('div', 'tv-bar',
      '<button class="btn btn-sm" data-a="first" title="First step">⏮</button><button class="btn btn-sm" data-a="prev" title="Previous step (←)">◀</button>' +
      '<button class="btn btn-sm btn-primary" data-a="play">▶ Play</button><button class="btn btn-sm" data-a="next" title="Next step (→)">▶|</button>' +
      '<input type="range" min="0" value="0"><span class="tv-pos"></span>');
    var now = el('div', 'tv-now'), mem = el('div', 'tv-mem'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), outp = el('pre', 'tv-out');
    svg.setAttribute('class', 'tv-svg');
    var memWrap = el('div', 'tv-memwrap'); memWrap.appendChild(mem); memWrap.appendChild(svg);
    box.appendChild(bar); box.appendChild(now); box.appendChild(memWrap); box.appendChild(outp);
    root.appendChild(box);
    var range = bar.querySelector('input'), pos = bar.querySelector('.tv-pos'), bPlay = bar.querySelector('[data-a=play]');
    var steps = tr.steps, at = 0, timer = null;
    range.max = steps.length - 1;
    var src = editor ? editor.value() : '';

    function stop() { clearInterval(timer); timer = null; bPlay.textContent = '▶ Play'; }
    function go(n) { at = Math.max(0, Math.min(steps.length - 1, n)); range.value = at; render(); }
    bar.onclick = function (e) {
      var a = e.target.dataset && e.target.dataset.a;
      if (!a) return;
      if (a === 'first') { stop(); go(0); }
      if (a === 'prev') { stop(); go(at - 1); }
      if (a === 'next') { stop(); go(at + 1); }
      if (a === 'play') {
        if (timer) { stop(); return; }
        if (at >= steps.length - 1) go(0);
        bPlay.textContent = '❚❚ Pause';
        timer = setInterval(function () { if (at >= steps.length - 1) { stop(); return; } go(at + 1); }, 750);
      }
    };
    range.oninput = function () { stop(); go(+range.value); };
    box.tabIndex = 0;
    box.onkeydown = function (e) { if (e.key === 'ArrowRight') { go(at + 1); e.preventDefault(); e.stopPropagation(); } if (e.key === 'ArrowLeft') { go(at - 1); e.preventDefault(); e.stopPropagation(); } };

    function render() {
      var s = steps[at], prev = steps[at - 1];
      pos.textContent = 'step ' + (at + 1) + ' / ' + steps.length + (tr.truncated && at === steps.length - 1 ? ' (stopped: too many steps)' : '');
      if (s.kind === 'end') now.innerHTML = '<b class="tv-ok">✓ The program finished.</b> Local variables are gone — only globals stay.';
      else if (s.kind === 'error') now.innerHTML = '<b class="tv-bad">✖ Line ' + (s.line || '?') + ': ' + esc(tr.error.message) + '</b>';
      else {
        var code = src && s.pos != null ? src.slice(s.pos, s.end).split('\n')[0] : '';
        now.innerHTML = '<span class="tv-tag">next to run · line ' + s.line + '</span> <code>' + esc(code.length > 70 ? code.slice(0, 70) + '…' : code) + '</code>';
      }
      if (editor) editor.setCurrent(s.kind === 'end' ? null : { line: s.line, pos: s.pos, end: s.end });
      if (s.face && api.showFace) api.showFace(s.face);
      outp.textContent = s.out || '(nothing printed yet)';
      outp.classList.toggle('empty', !s.out);
      mem.innerHTML = memHtml(s, prev);
      requestAnimationFrame(function () { arrows(s); });
    }

    function memHtml(s, prev) {
      var groups = [], byScope = {};
      s.vars.forEach(function (v) {
        if (!byScope[v.scope]) { byScope[v.scope] = []; groups.push({ name: v.scope, frame: v.frame, vars: byScope[v.scope] }); }
        byScope[v.scope].push(v);
      });
      // every call has a frame, even before its first variable exists
      s.frames.forEach(function (fname, k) {
        if (!groups.some(function (g) { return g.frame === k; })) groups.push({ name: fname + '()', frame: k, vars: [] });
      });
      // order: face, globals, then stack frames from main down to the newest call
      groups.sort(function (a, b) { var r = function (g) { return g.name === 'face' ? -4 : g.name === 'globals' ? -3 : g.name === 'heap' ? -2 : g.name === 'args' ? -1 : g.frame; }; return r(a) - r(b); });
      if (!groups.length) return '<div class="tv-empty">No variables yet.</div>';
      var prevBytes = {};
      if (prev) prev.vars.forEach(function (v) { prevBytes[v.key] = v.bytes; });
      return groups.map(function (g) {
        var title = g.name === 'globals' ? 'Globals · ' + hex(MAP.GLOBALS) : g.name === 'face' ? 'face · ' + hex(MAP.FACE) : g.name === 'heap' ? 'Heap · malloc() blocks · ' + hex(MAP.HEAP) :
          g.name === 'args' ? 'Program arguments (top of the stack)' : 'Stack frame · ' + esc(g.name);
        return '<div class="tv-group' + (g.frame != null ? ' frame' : g.name === 'heap' ? ' heap' : '') + '"><div class="tv-gh">' + title + '</div>' +
          (g.vars.length ? g.vars.map(function (v) { return varHtml(v, prevBytes[v.key]); }).join('') : '<div class="tv-empty">no variables yet</div>') + '</div>';
      }).join('') + (s.frames.length ? '<div class="tv-sp">stack pointer sp = ' + hex(s.sp) + ' · the stack grows ↓ with every call</div>' : '');
    }

    function varHtml(v, pb) {
      var cells = cellsOf(v.ty, v.bytes.length), h = '<div class="tv-var' + (v.freed ? ' freed' : '') + '" data-key="' + esc(v.key) + '"><div class="tv-name"><b>' + esc(v.name) + '</b> <span class="tv-ty">' + esc(v.type) +
        '</span> <span class="tv-ad">' + hex(v.addr) + '</span><span class="tv-sz">' + v.size + ' byte' + (v.size === 1 ? '' : 's') + '</span></div><div class="tv-cells">';
      for (var i = 0; i < v.bytes.length; i++) {
        var c = cells[i] || {}, b = v.bytes[i], changed = pb && pb[i] !== b;
        var color = v.face ? '' : c.field != null ? 'style="--c:' + FIELD_HUES[c.field % FIELD_HUES.length] + '"' : '';
        var cls = 'tv-c' + (v.face ? ' ' + FC[i < 16 ? 0 : i - 15] : '') + (c.pad ? ' pad' : '') + (c.g % 2 ? ' odd' : '') + (c.start ? ' start' : '') + (changed ? ' chg' : '') + (c.char ? ' ch' : '');
        var lab = v.face ? (i === 0 ? 'message' : i >= 16 ? SHORT[i - 15] : '') : c.label || '';
        h += '<span class="' + cls + '" ' + color + ' data-a="' + (v.addr + i) + '" title="' + hex(v.addr + i) + ' = ' + b + (c.pad ? ' (padding)' : '') + '">' +
          (lab ? '<i>' + esc(lab) + '</i>' : '') + (c.char ? esc(chr(b)) : c.pad ? '' : h2(b)) + '</span>';
      }
      if (v.size > v.bytes.length) h += '<span class="tv-more">+' + (v.size - v.bytes.length) + '</span>';
      var warn = v.ptr && v.ptr.lost ? ' <span class="tv-warn">⚠ ' + (v.ptr.addr >= MAP.STACK_BASE ? 'dangling: that stack memory has no owner any more' : 'points to no variable') + '</span>' :
        v.ptr && v.ptr.nul ? ' <span class="tv-warn">points nowhere</span>' : v.ptr && v.ptr.freed ? ' <span class="tv-warn">⚠ dangling: that block was freed</span>' : '';
      h += '</div><div class="tv-val">= ' + esc(v.val) + warn + '</div></div>';
      return h;
    }

    function arrows(s) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var base = memWrap.getBoundingClientRect();
      svg.setAttribute('width', memWrap.scrollWidth); svg.setAttribute('height', memWrap.scrollHeight);
      var defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      defs.innerHTML = '<marker id="tv-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#FFD54F"/></marker>';
      svg.appendChild(defs);
      s.vars.forEach(function (v) {
        if (!v.ptr || !v.ptr.key) return;
        var from = mem.querySelector('.tv-var[data-key="' + v.key + '"] .tv-val'), tv = mem.querySelector('.tv-var[data-key="' + v.ptr.key + '"]');
        if (!from || !tv) return;
        var tcells = tv.querySelectorAll('.tv-c'), first = tcells[v.ptr.off];
        if (!first) return;
        for (var k = v.ptr.off; k < v.ptr.off + v.ptr.size && k < tcells.length; k++) tcells[k].classList.add('tgt');
        var a = from.getBoundingClientRect(), b = first.getBoundingClientRect();
        var x1 = a.left - base.left + Math.min(a.width, 160), y1 = a.top - base.top + a.height / 2;
        var x2 = b.left - base.left + b.width / 2, y2 = b.top - base.top + (b.top > a.top ? 2 : b.height - 2);
        var dx = Math.max(40, Math.abs(y2 - y1) / 2);
        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + (x1 + dx) + ' ' + y1 + ' ' + (x2 + dx / 3) + ' ' + (y2 + (y2 > y1 ? -dx / 2 : dx / 2)) + ' ' + x2 + ' ' + y2);
        path.setAttribute('class', 'tv-arrow'); path.setAttribute('marker-end', 'url(#tv-ah)');
        svg.appendChild(path);
      });
    }

    render();
    return { stop: stop, go: go };
  }

  // ================= 2. diagrams =================
  var W = {};

  // --- letters are numbers: ASCII, bits, and the case bit ---
  W.ascii = function (root) {
    root.innerHTML = '<div class="vz-title">🔤 Letters are numbers</div>' +
      '<div class="vz-row"><input class="vz-in" maxlength="10" value="Hi C!" spellcheck="false"><button class="btn btn-sm" data-a="case">Aa flip bit 5 (±32)</button><button class="btn btn-sm" data-a="plus">+1 to each</button></div>' +
      '<div class="vz-chars"></div><div class="vz-note">Each box is one byte in memory. The dark squares are the 8 bits: 128 64 32 16 8 4 2 1. ' +
      'Upper- and lowercase letters differ in <b>one bit</b> — bit 5, worth 32.</div>';
    var inp = root.querySelector('.vz-in'), box = root.querySelector('.vz-chars');
    function paint() {
      var s = inp.value, h = '';
      for (var i = 0; i <= s.length; i++) {
        var c = i < s.length ? s.charCodeAt(i) & 0xFF : 0, bits = '';
        for (var b = 7; b >= 0; b--) bits += '<i class="' + ((c >> b) & 1 ? 'on' : '') + (b === 5 ? ' b5' : '') + '" title="bit ' + b + ' = ' + (1 << b) + '"></i>';
        h += '<div class="vz-char' + (c === 0 ? ' nul' : '') + '"><span class="vz-idx">[' + i + ']</span><b>' + (c === 0 ? '\\0' : esc(String.fromCharCode(c))) + '</b>' +
          '<span>' + c + '</span><span class="vz-hex">0x' + h2(c) + '</span><div class="vz-bits">' + bits + '</div></div>';
      }
      box.innerHTML = h;
    }
    root.onclick = function (e) {
      var a = e.target.dataset && e.target.dataset.a, s = inp.value, o = '';
      if (!a) return;
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (a === 'case' && /[A-Za-z]/.test(s[i])) c ^= 32;
        if (a === 'plus' && c < 126) c += 1;
        o += String.fromCharCode(c);
      }
      inp.value = o; paint();
    };
    inp.oninput = paint;
    paint();
  };

  // --- a string in memory: the \0 decides where it ends; strcpy can spill ---
  W.string = function (root) {
    root.innerHTML = '<div class="vz-title">🧵 A string in memory</div>' +
      '<div class="vz-code"><code>char name[8];</code> at 0x1100, then <code>int age = 12;</code> right after it</div>' +
      '<div class="vz-row"><code>strcpy(name, "</code><input class="vz-in" value="Hello" maxlength="14" spellcheck="false"><code>");</code></div>' +
      '<div class="vz-mem"></div><div class="vz-out"></div><div class="vz-note">Click a box of <b>name</b> to put a <code>\\0</code> there (click again to undo). Type more than 7 letters and watch <b>age</b>.</div>';
    var inp = root.querySelector('.vz-in'), mem = root.querySelector('.vz-mem'), out = root.querySelector('.vz-out');
    var bytes = new Uint8Array(12), forced = {};
    function load() {
      bytes.fill(0); bytes[8] = 12; forced = {};
      var s = inp.value;
      for (var i = 0; i < s.length && i < 11; i++) bytes[i] = s.charCodeAt(i) & 0xFF;
      if (s.length < 12) bytes[s.length] = 0;
      paint();
    }
    function paint() {
      var h = '<div class="vz-lane">';
      for (var i = 0; i < 12; i++) {
        var isName = i < 8, b = bytes[i];
        h += '<span class="vz-cell ' + (isName ? 'n' : 'g') + (b === 0 && isName ? ' z' : '') + (!isName && inp.value.length >= 8 && i <= inp.value.length ? ' spill' : '') + '" data-i="' + i + '">' +
          '<i>' + (isName ? '[' + i + ']' : i === 8 ? 'age' : '') + '</i>' + (isName ? esc(chr(b)) : h2(b)) + '</span>';
        if (i === 7) h += '<span class="vz-sep"></span>';
      }
      h += '</div>';
      mem.innerHTML = h;
      var str = '', k = 0;
      while (k < 12 && bytes[k]) str += String.fromCharCode(bytes[k++]);
      var age = bytes[8] | (bytes[9] << 8) | (bytes[10] << 16) | (bytes[11] << 24);
      out.innerHTML = '<code>printf("%s", name)</code> → <b>' + esc(str) + '</b>' + (k > 8 ? ' <span class="vz-bad">(read past the end of name!)</span>' : '') +
        ' · <code>strlen(name)</code> = <b>' + k + '</b> · <code>sizeof(name)</code> = <b>8</b> · <code>age</code> = <b class="' + (age !== 12 ? 'vz-bad' : '') + '">' + age + '</b>' +
        (inp.value.length >= 8 ? ' <span class="vz-bad">← overwritten by strcpy: ' + (inp.value.length + 1) + ' bytes into an 8-byte array</span>' : '');
    }
    mem.onclick = function (e) {
      var c = e.target.closest('.vz-cell.n'); if (!c) return;
      var i = +c.dataset.i;
      if (forced[i] != null) { bytes[i] = forced[i]; delete forced[i]; } else { forced[i] = bytes[i]; bytes[i] = 0; }
      paint();
    };
    inp.oninput = load;
    load();
  };

  // --- arrays: an index is an address calculation ---
  W.array = function (root) {
    root.innerHTML = '<div class="vz-title">📦 An index is an address</div>' +
      '<div class="vz-code"><code>int a[5] = {10, 20, 30, 40, 50};</code> at 0x1100 · <code>int b[3] = {7, 8, 9};</code> right after it</div>' +
      '<div class="vz-row"><button class="btn btn-sm" data-a="-">−</button><span class="vz-big">a[<b class="vz-i">2</b>]</span><button class="btn btn-sm" data-a="+">+</button>' +
      '<button class="btn btn-sm" data-a="loop">▶ for (i = 0; i &lt; 5; i++)</button></div>' +
      '<div class="vz-mem"></div><div class="vz-out"></div>';
    var mem = root.querySelector('.vz-mem'), out = root.querySelector('.vz-out'), iEl = root.querySelector('.vz-i'), i = 2, timer = null;
    var vals = [10, 20, 30, 40, 50, 7, 8, 9];
    function paint() {
      iEl.textContent = i;
      var h = '<div class="vz-lane">';
      for (var e = 0; e < 8; e++) {
        var inA = e < 5, sel = e === i;
        h += '<span class="vz-el ' + (inA ? 'a' : 'b') + (sel ? ' sel' + (inA ? '' : ' bad') : '') + '"><i>' + (inA ? 'a[' + e + ']' : 'b[' + (e - 5) + ']') + '</i><b>' + vals[e] + '</b><small>' + hex(0x1100 + e * 4) + '</small></span>';
        if (e === 4) h += '<span class="vz-sep"></span>';
      }
      mem.innerHTML = h + '</div>';
      var addr = 0x1100 + i * 4, calc = '<code>a + ' + i + ' × sizeof(int)</code> = 0x1100 + ' + (i * 4) + ' = <b>' + hex(addr) + '</b>';
      if (i >= 0 && i < 5) out.innerHTML = calc + ' → <b>' + vals[i] + '</b>';
      else if (i >= 5 && i < 8) out.innerHTML = calc + ' → <b class="vz-bad">' + vals[i] + '</b> <span class="vz-bad">⚠ outside a! These bytes are b[' + (i - 5) + ']. C doesn’t check — it just reads them.</span>';
      else out.innerHTML = (i < 0 ? '<code>a + (' + i + ') × 4</code> = ' + hex(0x1100 + i * 4) : calc) + ' <span class="vz-bad">⚠ no variable lives there. ShifraBot stops the program; a real chip might read garbage or crash.</span>';
    }
    root.onclick = function (e) {
      var a = e.target.dataset && e.target.dataset.a;
      if (a === '-' && i > -2) i--;
      if (a === '+' && i < 9) i++;
      if (a === 'loop') {
        clearInterval(timer); i = 0; paint();
        timer = setInterval(function () { if (i >= 4) { clearInterval(timer); return; } i++; paint(); }, 650);
        return;
      }
      if (a) { clearInterval(timer); paint(); }
    };
    paint();
  };

  // --- pointers: an arrow you can move ---
  W.pointer = function (root) {
    root.innerHTML = '<div class="vz-title">➚ A pointer is an arrow to an address</div>' +
      '<div class="vz-ptr"><div class="vz-boxes"></div><svg class="vz-svg"></svg></div>' +
      '<div class="vz-row vz-wrap"><button class="btn btn-sm" data-c="p = &x;">p = &amp;x;</button><button class="btn btn-sm" data-c="p = &y;">p = &amp;y;</button>' +
      '<button class="btn btn-sm" data-c="*p = 99;">*p = 99;</button><button class="btn btn-sm" data-c="*p = *p + 1;">*p = *p + 1;</button>' +
      '<button class="btn btn-sm" data-c="p = NULL;">p = NULL;</button><button class="btn btn-sm" data-c="reset">↺</button></div>' +
      '<div class="vz-out"></div><pre class="vz-log"></pre>';
    var boxes = root.querySelector('.vz-boxes'), svg = root.querySelector('.vz-svg'), out = root.querySelector('.vz-out'), log = root.querySelector('.vz-log'), wrap = root.querySelector('.vz-ptr');
    var st, lines;
    var ADDR = { x: 0xFFE4, y: 0xFFE8, p: 0xFFEC };
    function reset() { st = { x: 42, y: 7, p: 'x', crash: false }; lines = ['int x = 42;', 'int y = 7;', 'int *p = &x;']; paint(); }
    function paint() {
      var h = '';
      ['x', 'y'].forEach(function (n) {
        h += '<div class="vz-var' + (st.p === n ? ' tgt' : '') + '" data-n="' + n + '"><i>int ' + n + '</i><b>' + st[n] + '</b><small>' + hex(ADDR[n]) + '</small></div>';
      });
      h += '<div class="vz-var p" data-n="p"><i>int *p</i><b>' + (st.p ? hex(ADDR[st.p]) : 'NULL') + '</b><small>' + hex(ADDR.p) + '</small></div>';
      h += '<div class="vz-var nul' + (st.p ? '' : ' tgt') + '" data-n="null"><i>address 0</i><b>NULL</b><small>0x0000</small></div>';
      boxes.innerHTML = h;
      out.innerHTML = st.crash ? '<b class="vz-bad">💥 Runtime error: *p with p = NULL. There is no variable at address 0.</b>' :
        st.p ? '<code>p</code> = ' + hex(ADDR[st.p]) + ' (the address of ' + st.p + ') · <code>*p</code> = <b>' + st[st.p] + '</b>' : '<code>p</code> = NULL — it points nowhere. Don’t use <code>*p</code> now!';
      log.textContent = lines.join('\n');
      requestAnimationFrame(draw);
    }
    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var base = wrap.getBoundingClientRect();
      svg.setAttribute('width', base.width); svg.setAttribute('height', base.height);
      var from = boxes.querySelector('[data-n=p]'), to = boxes.querySelector('[data-n=' + (st.p || 'null') + ']');
      if (!from || !to) return;
      var a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      var x1 = a.left - base.left + a.width / 2, y1 = a.top - base.top, x2 = b.left - base.left + b.width / 2, y2 = b.top - base.top;
      var up = Math.min(y1, y2) - 26;
      svg.innerHTML = '<defs><marker id="vz-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + (st.p ? '#FFD54F' : '#FF3B3B') + '"/></marker></defs>' +
        '<path d="M' + x1 + ' ' + y1 + ' C' + x1 + ' ' + up + ' ' + x2 + ' ' + up + ' ' + x2 + ' ' + (y2 - 2) + '" class="vz-arrow' + (st.p ? '' : ' nul') + '" marker-end="url(#vz-ah)"/>';
    }
    root.onclick = function (e) {
      var c = e.target.dataset && e.target.dataset.c;
      if (!c) return;
      if (c === 'reset') { reset(); return; }
      st.crash = false;
      if (c === 'p = &x;') st.p = 'x';
      else if (c === 'p = &y;') st.p = 'y';
      else if (c === 'p = NULL;') st.p = null;
      else if (!st.p) { st.crash = true; root.querySelector('.vz-ptr').classList.remove('shake'); void root.offsetWidth; root.querySelector('.vz-ptr').classList.add('shake'); }
      else if (c === '*p = 99;') st[st.p] = 99;
      else st[st.p] = st[st.p] + 1;
      lines.push(c + (st.crash ? '      // 💥' : ''));
      if (lines.length > 9) lines.splice(3, 1);
      paint();
    };
    reset();
  };

  // --- the memory map, and the stack growing and shrinking ---
  W.memmap = function (root) {
    var R = [
      ['0x0000', 'NULL zone', 'null', 'Address 0 and its neighbours. Nothing lives here on purpose: a pointer that is NULL (0) points here, and touching it stops the program.'],
      ['0x0100', 'Strings', 'str', 'Text in quotes, like "Hello". Read-only: changing a string literal is an error.'],
      ['0x1000', 'face', 'face', 'The 23 bytes of ShifraBot’s face. The robot reads exactly these bytes.'],
      ['0x1100', 'Globals', 'glob', 'Variables written outside functions (and static ones). They live as long as the program.'],
      ['', '… free …', 'free', 'Unused memory between the globals and the stack.'],
      ['0xC000', 'Stack', 'stack', 'Local variables and parameters. Every function call takes a frame from the top; every return gives it back. 16 KB on ShifraBot.']
    ];
    root.innerHTML = '<div class="vz-title">🗺 ShifraBot’s memory: 64 KB</div><div class="vz-map"><div class="vz-regions">' +
      R.map(function (r, i) { return '<div class="vz-reg ' + r[2] + '" data-i="' + i + '"><small>' + r[0] + '</small><b>' + r[1] + '</b>' + (r[2] === 'stack' ? '<div class="vz-frames"></div>' : '') + '</div>'; }).join('') +
      '<div class="vz-top"><small>0xFFFF</small></div></div><div class="vz-desc"></div></div>' +
      '<div class="vz-row"><button class="btn btn-sm" data-a="call">call a function</button><button class="btn btn-sm" data-a="ret">return</button><span class="vz-sp"></span></div>';
    var desc = root.querySelector('.vz-desc'), frames = root.querySelector('.vz-frames'), sp = root.querySelector('.vz-sp');
    var names = ['main', 'smile', 'look', 'clamp', 'countdown', 'countdown', 'countdown', 'countdown'], depth = 1;
    function show(i) {
      root.querySelectorAll('.vz-reg').forEach(function (x) { x.classList.toggle('on', +x.dataset.i === i); });
      desc.innerHTML = '<b>' + R[i][1] + '</b>' + (R[i][0] ? ' <small>from ' + R[i][0] + '</small>' : '') + '<p>' + R[i][3] + '</p>';
    }
    function paintStack() {
      var h = '';
      for (var k = 0; k < depth; k++) h += '<div class="vz-frame' + (k >= 6 ? ' over' : '') + '">' + names[k] + '()</div>';
      frames.innerHTML = h;
      var addr = 0x10000 - depth * 0x800;
      sp.innerHTML = depth > 6 ? '<b class="vz-bad">💥 STACK OVERFLOW — the frames ran out of room</b>' : 'sp = ' + hex(addr) + ' · ' + depth + ' frame' + (depth > 1 ? 's' : '') + ' on the stack';
      root.querySelector('.vz-reg.stack').classList.toggle('boom', depth > 6);
    }
    root.onclick = function (e) {
      var r = e.target.closest('.vz-reg'); if (r) show(+r.dataset.i);
      var a = e.target.dataset && e.target.dataset.a;
      if (a === 'call' && depth < 8) { depth++; paintStack(); show(5); }
      if (a === 'ret' && depth > 1) { depth--; paintStack(); show(5); }
    };
    show(2); paintStack();
  };

  // --- buffer overflow on the robot: type into message, watch mood ---
  W.overflow = function (root, api) {
    root.innerHTML = '<div class="vz-title">☠ Buffer overflow, live on ShifraBot</div>' +
      '<div class="vz-row"><select class="p-select vz-mode"><option value="u">strcpy (no size check)</option><option value="s">snprintf (safe, size 16)</option></select>' +
      '<code>(face.message, "</code><input class="vz-in vz-wide" spellcheck="false" value="Hello"><code>")</code></div>' +
      '<div class="vz-row vz-wrap"><span class="q-sub">Try:</span><button class="btn btn-sm" data-t="Hello">Hello</button><button class="btn btn-sm" data-t="0123456789ABCDEF">16 letters</button>' +
      '<button class="btn btn-sm" data-t="0123456789ABCDEF\\x02">16 + \\x02</button><button class="btn btn-sm" data-t="0123456789ABCDEF\\x05">16 + \\x05</button>' +
      '<button class="btn btn-sm" data-t="0123456789ABCDEF\\x04\\x90">16 + \\x04 \\x90</button></div>' +
      '<div class="vz-face"></div><div class="vz-out"></div><div class="vz-note">Type <code>\\x05</code> to put one byte with the value 5. The robot shows the result — watch its mood.</div>';
    var inp = root.querySelector('.vz-in'), mode = root.querySelector('.vz-mode'), faceEl = root.querySelector('.vz-face'), out = root.querySelector('.vz-out');
    function parse(s) {
      var b = [];
      for (var i = 0; i < s.length; i++) {
        var m = /^\\x([0-9a-fA-F]{1,2})/.exec(s.slice(i));
        if (m) { b.push(parseInt(m[1], 16)); i += m[0].length - 1; } else b.push(s.charCodeAt(i) & 0xFF);
      }
      return b;
    }
    function paint() {
      var src = parse(inp.value), safe = mode.value === 's', face = Face.encode(Face.defaults()), n = safe ? Math.min(src.length, 15) : src.length, written = n + 1;
      for (var i = 0; i < 16; i++) face[i] = 0;
      for (i = 0; i < n && i < 23; i++) face[i] = src[i];
      if (n < 23) face[n] = 0;
      var h = '<div class="vz-lane">';
      for (i = 0; i < 23; i++) {
        var fi = i < 16 ? 0 : i - 15, spilled = i >= 16 && i < written;
        h += '<span class="vz-cell fb ' + FC[fi] + (spilled ? ' spill' : '') + (i < written ? ' w' : '') + '" title="' + (i < 16 ? 'message[' + i + ']' : Face.FIELDS[fi].name) + '"><i>' + (i < 16 ? i : SHORT[fi]) + '</i>' + (i < 16 ? esc(chr(face[i])) : face[i]) + '</span>';
        if (i === 15) h += '<span class="vz-sep"></span>';
      }
      faceEl.innerHTML = h + '</div>';
      var f = Face.decode(face), past = written - 23;
      out.innerHTML = 'The copy writes <b>' + written + '</b> bytes (' + n + ' letters + <code>\\0</code>) into a 16-byte array. ' +
        (written <= 16 ? '<span class="vz-ok">✓ It fits.</span>' : '<span class="vz-bad">⚠ ' + (written - 16) + ' byte' + (written - 16 > 1 ? 's' : '') + ' spilled into the next fields!</span>') +
        ' mood = <b class="' + (f.mood ? 'vz-bad' : '') + '">' + f.mood + ' (' + (Face.MOOD_NAMES[f.mood] || 'unknown') + ')</b>' +
        (past > 0 ? ' <span class="vz-bad">and ' + past + ' more past the end of face — ShifraBot would stop the program.</span>' : '') +
        (safe && src.length > 15 ? ' <span class="vz-ok">snprintf cut the text to 15 letters + \\0: the neighbours are safe.</span>' : '');
      if (api && api.showFace) api.showFace(face);
    }
    root.onclick = function (e) { var t = e.target.dataset && e.target.dataset.t; if (t != null) { inp.value = t; paint(); } };
    inp.oninput = paint; mode.onchange = paint;
    paint();
  };

  // --- struct layout and padding ---
  W.struct = function (root) {
    var P = [
      ['struct { char c; int n; }', [['c', 1], ['n', 4]]],
      ['struct { int n; char c; }', [['n', 4], ['c', 1]]],
      ['struct { char a; char b; short s; int n; }', [['a', 1], ['b', 1], ['s', 2], ['n', 4]]],
      ['struct { char a; int n; char b; }', [['a', 1], ['n', 4], ['b', 1]]],
      ['Face (ShifraBot)', [['message', 16, 1], ['mood', 1], ['look_x', 1], ['look_y', 1], ['eye_open', 1], ['eye_color', 1], ['brightness', 1], ['effect', 1]]]
    ];
    root.innerHTML = '<div class="vz-title">🧩 How a struct sits in memory</div><div class="vz-row"><select class="p-select vz-pick">' +
      P.map(function (p, i) { return '<option value="' + i + '">' + esc(p[0]) + '</option>'; }).join('') + '</select></div><div class="vz-mem"></div><div class="vz-out"></div>' +
      '<div class="vz-note">Rule: a field of size N starts at an address divisible by N (up to 4). The compiler fills the gaps with <b>padding</b> (striped). The whole struct is rounded up to its biggest alignment.</div>';
    var pick = root.querySelector('.vz-pick'), mem = root.querySelector('.vz-mem'), out = root.querySelector('.vz-out');
    function paint() {
      var fields = P[+pick.value][1], off = 0, al = 1, cells = [], rows = [];
      fields.forEach(function (f, i) {
        var a = f[2] || f[1]; a = Math.min(a, 4);
        while (off % a) { cells.push({ pad: true }); off++; }
        rows.push(f[0] + ' @ +' + off + ' (' + f[1] + ' byte' + (f[1] > 1 ? 's' : '') + ')');
        for (var k = 0; k < f[1]; k++) cells.push({ f: i, label: k === 0 ? f[0] : '' });
        off += f[1]; if (a > al) al = a;
      });
      while (off % al) { cells.push({ pad: true }); off++; }
      var pads = cells.filter(function (c) { return c.pad; }).length;
      mem.innerHTML = '<div class="vz-lane">' + cells.map(function (c, i) {
        return '<span class="vz-cell st' + (c.pad ? ' pad' : '') + '" style="' + (c.pad ? '' : '--c:' + FIELD_HUES[c.f % FIELD_HUES.length]) + '"><i>' + (c.label || (i % 4 === 0 ? '+' + i : '')) + '</i>' + (c.pad ? '' : '■') + '</span>';
      }).join('') + '</div>';
      out.innerHTML = '<code>sizeof</code> = <b>' + off + '</b> bytes · padding: <b class="' + (pads ? 'vz-bad' : 'vz-ok') + '">' + pads + '</b> · ' + rows.map(esc).join(' · ');
    }
    pick.onchange = paint;
    paint();
  };

  SH.Viz = {
    trace: trace, player: player, cellsOf: cellsOf,
    widget: function (name, root, api) { root.classList.add('vz'); if (W[name]) W[name](root, api || {}); else root.textContent = 'Unknown diagram: ' + name; },
    names: Object.keys(W)
  };
})();
