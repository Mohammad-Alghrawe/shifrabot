// ShifraBot — the code workspace: editor, Run / Step / Pause / Stop, speed, breakpoints,
// the output console, and the link between the running program and the robot.
//
// The program runs in small slices (≈12 ms) so the page never freezes. A loop that runs for
// 3 seconds without sleep_ms() is paused with a warning. After every step (and at most every
// 30 ms while running) the 23 bytes of face are handed to the app, which sends them to the
// robot or the virtual robot.
//
// Mission hooks, all optional in opts:
//   onFrame(bytes, t)       face changed (checked after every statement, not throttled)
//   onRunStart(src, vm)     a program compiled and is about to run
//   onRunEnd(kind, info)    'done' (main's return value) | 'error' (the error) | 'stopped' | 'compile' (errors)
//   sensor(name)            value for read_battery() / read_temp(), or null for the default
//   onExample()             the user picked an example (leaves the mission)
(function () {
  'use strict';
  var C = ShifraBot.C, VM = ShifraBot.VM, MAP = C.MAP;
  var BUSY_LIMIT = 3000, SLICE = 12, FACE_EVERY = 30, MEM_EVERY = 120, LINE_EVERY = 150, MAX_LINES = 400;
  var SPEEDS = [['Full speed', 0], ['20 lines/s', 50], ['4 lines/s', 250], ['1 line/s', 1000]];
  var ZONE = { face: 1, eye_left: 2, eye_right: 3, cheek_left: 4, cheek_right: 5 };

  var EXAMPLES = [
    ['Hello face', [
      '// face is a struct that lives at a fixed address in memory (0x1000).',
      '// Everything you write into it shows up on the robot.',
      '#include <string.h>',
      '',
      'int main() {',
      '    strcpy(face.message, "Hello!");',
      '    face.mood = MOOD_HAPPY;',
      '    face.eye_color = COLOR_PINK;',
      '    return 0;',
      '}']],
    ['Look around', [
      'int main() {',
      '    for (int i = 0; i < 5; i++) {',
      '        face.look_x = -60;      // left',
      '        sleep_ms(500);',
      '        face.look_x = 60;       // right',
      '        sleep_ms(500);',
      '        blink();',
      '    }',
      '    face.look_x = 0;',
      '    return 0;',
      '}']],
    ['Countdown', [
      '#include <stdio.h>',
      '#include <string.h>',
      '',
      'int main() {',
      '    for (int n = 10; n >= 0; n--) {',
      '        printf("n = %d\\n", n);',
      '        snprintf(face.message, 16, "T-%d", n);',
      '        face.eye_open = n * 10;',
      '        sleep_ms(300);',
      '    }',
      '    strcpy(face.message, "Liftoff!");',
      '    face.mood = MOOD_SURPRISED;',
      '    face.eye_open = 100;',
      '    return 0;',
      '}']],
    ['Buffer overflow', [
      '// message has 16 bytes, and mood sits right after it.',
      '// strcpy() never checks the size, so a long text spills into mood.',
      '#include <stdio.h>',
      '#include <string.h>',
      '',
      'int main() {',
      '    strcpy(face.message, "0123456789ABCDEF");  // 16 letters + the \\0',
      '    printf("mood = %d\\n", face.mood);          // the \\0 landed on mood',
      '    sleep_ms(1500);',
      '',
      '    strcpy(face.message, "I am ShifraBot!!!!!\\x05");  // letter 17 is 5',
      '    printf("mood = %d\\n", face.mood);',
      '    return 0;',
      '}']],
    ['Pointers', [
      '#include <stdio.h>',
      '',
      'int main() {',
      '    uint8_t *p = (uint8_t *)&face;   // face as 23 raw bytes',
      '    printf("face is at %p\\n", p);',
      '    printf("mood is at %p\\n", &face.mood);',
      '',
      '    p[16] = MOOD_ANNOYED;   // byte 16 is mood',
      '    p[20] = COLOR_RED;      // byte 20 is eye_color',
      '    sleep_ms(1000);',
      '',
      '    Face *f = &face;',
      '    f->mood = MOOD_HAPPY;',
      '    f->effect = FX_BLUSH | FX_WINK_L;   // two bits at once',
      '    return 0;',
      '}']],
    ['Touch me', [
      '#include <string.h>',
      '',
      'int main() {',
      '    strcpy(face.message, "Touch me!");',
      '    while (1) {',
      '        int t = wait_touch();',
      '        if (t == TOUCH_EYE_LEFT || t == TOUCH_EYE_RIGHT) {',
      '            face.mood = MOOD_ANNOYED;',
      '            strcpy(face.message, "My eye!");',
      '        } else if (t == TOUCH_CHEEK_LEFT || t == TOUCH_CHEEK_RIGHT) {',
      '            face.mood = MOOD_HAPPY;',
      '            strcpy(face.message, "Hehe");',
      '        } else {',
      '            face.mood = MOOD_SURPRISED;',
      '            strcpy(face.message, "Oh!");',
      '        }',
      '        sleep_ms(800);',
      '        face.mood = MOOD_NEUTRAL;',
      '    }',
      '}']]
  ].map(function (e) { return { name: e[0], code: e[1].join('\n') + '\n' }; });

  var store = {
    get: function (k) { try { return localStorage.getItem('shifra.' + k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('shifra.' + k, v); } catch (e) {} }
  };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function sameBytes(a, b) { if (!a || !b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }

  function IDE(root, memRoot, opts) {
    var self = this;
    this.opts = opts || {};
    this.state = 'idle'; this.sub = null; this.mode = 'run';
    this.vm = null; this.gen = null; this.cur = null; this.why = null;
    this.speed = Math.min(+(store.get('speed') || 0), SPEEDS.length - 1);
    this.lastFace = null; this.lastFaceT = 0; this.lastMemT = 0; this.lastLineT = 0;
    this.codeKey = 'code';      // localStorage slot of the code in the editor ('code' = free play, 'm.<id>' = a mission)
    this.outText = '';          // everything the program wrote to stdout in the current run (missions read it)
    this.errText = '';          // … and to stderr (fd 2)

    // toolbar
    var bar = el('div', 'ide-bar');
    this.bRun = el('button', 'btn btn-sm btn-primary', '▶ Run');
    this.bPause = el('button', 'btn btn-sm', '❚❚ Pause');
    this.bStep = el('button', 'btn btn-sm', '↧ Step');
    this.bStop = el('button', 'btn btn-sm', '■ Stop');
    this.bRun.title = 'Run the program (Ctrl+Enter)';
    this.bPause.title = 'Pause (F8)';
    this.bStep.title = 'Run one line, then stop (F10)';
    this.bStop.title = 'Stop the program (Shift+F5)';
    this.sel = el('select', 'p-select ide-speed');
    this.sel.title = 'How fast the program runs. Slow speeds highlight every line.';
    SPEEDS.forEach(function (s, i) { var o = el('option', null, s[0]); o.value = i; self.sel.appendChild(o); });
    this.sel.value = this.speed;
    this.ex = el('select', 'p-select ide-ex');
    this.ex.appendChild(el('option', null, 'Examples…'));
    EXAMPLES.forEach(function (e, i) { var o = el('option', null, (i + 1) + ' · ' + e.name); o.value = i; self.ex.appendChild(o); });
    [this.bRun, this.bPause, this.bStep, this.bStop, this.sel, el('span', 'spacer'), this.ex].forEach(function (x) { bar.appendChild(x); });
    root.appendChild(bar);

    this.status = el('div', 'ide-status');
    this.statusText = el('span', 'ide-st-text');
    this.status.appendChild(el('span', 'ide-dot'));
    this.status.appendChild(this.statusText);
    root.appendChild(this.status);

    this.tabsEl = el('div', 'ide-tabs');
    root.appendChild(this.tabsEl);
    this.extra = {}; this.activeFile = null; this.mainText = ''; this.mtime = {};
    var edBox = el('div', 'ide-ed');
    root.appendChild(edBox);
    var saveT = null;
    this.ed = new ShifraBot.Editor(edBox, {
      onChange: function (v) {
        var key = self.codeKey;
        self.mtime[self.activeName()] = Date.now();
        clearTimeout(saveT);
        if (self.activeFile == null) { self.mainText = v; saveT = setTimeout(function () { store.set(key, v); }, 400); }
        else { self.extra[self.activeFile] = v; saveT = setTimeout(function () { self.saveExtras(); }, 400); }
        if (self.state === 'error') self.setState('idle');
      },
      onBlockedEdit: function () { self.flash('Stop the program to edit the code.'); }
    });
    this.mainText = store.get('code') || EXAMPLES[0].code;
    this.ed.setValue(this.mainText);
    this.extra = this.loadExtras('code') || {};

    var head = el('div', 'ide-con-head');
    this.tOut = el('button', 'ide-pane on', 'Output');
    this.tTerm = el('button', 'ide-pane', '>_ Terminal');
    this.tOut.title = 'What ▶ Run shows: output, errors and ShifraBot’s notes';
    this.tTerm.title = 'A shell like on a real machine: cc main.c, ./a.out, valgrind…';
    head.appendChild(this.tOut); head.appendChild(this.tTerm);
    head.appendChild(el('span', 'spacer'));
    var bClear = el('button', 'btn btn-sm', 'Clear');
    head.appendChild(bClear);
    root.appendChild(head);
    this.con = el('div', 'ide-con');
    root.appendChild(this.con);
    this.termBox = el('div', 'ide-term');
    this.termBox.hidden = true;
    root.appendChild(this.termBox);
    this.term = ShifraBot.Terminal ? new ShifraBot.Terminal(this.termBox, this, this.opts.terminal || {}) : null;
    this.tOut.onclick = function () { self.showPane('out'); };
    this.tTerm.onclick = function () { self.showPane('term'); };

    this.mem = new ShifraBot.MemView(memRoot);

    this.bRun.onclick = function () { self.run(); };
    this.bPause.onclick = function () { self.pause(); };
    this.bStep.onclick = function () { self.step(); };
    this.bStop.onclick = function () { self.stop(); };
    bClear.onclick = function () { if (self.pane === 'term' && self.term) self.term.clear(); else self.con.innerHTML = ''; };
    this.pane = store.get('pane') === 'term' && this.term ? 'term' : 'out';
    this.showPane(this.pane, true);
    this.sel.onchange = function () { self.speed = +self.sel.value; store.set('speed', self.speed); };
    this.ex.onchange = function () {
      var i = +self.ex.value; self.ex.selectedIndex = 0;
      if (isNaN(i)) return;
      var cur = self.ed.value();
      var isExample = EXAMPLES.some(function (e) { return e.code === cur; });
      if (self.codeKey === 'code' && cur.trim() && !isExample && !confirm('Replace your code with the example "' + EXAMPLES[i].name + '"?')) return;
      if (self.codeKey !== 'code' && !confirm('Leave the mission and open the example "' + EXAMPLES[i].name + '"? Your mission code is saved.')) return;
      if (self.opts.onExample) self.opts.onExample();
      self.loadCode(EXAMPLES[i].code, 'code');
      store.set('code', EXAMPLES[i].code);
    };
    document.addEventListener('keydown', function (e) {
      if (!self.visible()) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); self.run(); }
      else if (e.key === 'F10') { e.preventDefault(); self.step(); }
      else if (e.key === 'F8') { e.preventDefault(); if (self.state === 'paused') self.run(); else self.pause(); }
      else if (e.key === 'F5' && e.shiftKey) { e.preventDefault(); self.stop(); }
    });
    this.root = root;
    this.renderTabs();
    this.setState('idle');
  }
  var I = IDE.prototype;
  IDE.EXAMPLES = EXAMPLES;
  IDE.store = store;

  I.visible = function () { return this.root.offsetParent !== null; };
  I.active = function () { return this.state === 'running' || this.state === 'paused'; };

  // Put code in the editor (stops the program). key: where edits are saved ('code' or 'm.<id>').
  // Put code in the editor (stops the program). key: where edits are saved. extras: other files of this
  // workspace ({name: text}) when nothing is saved for it yet.
  I.loadCode = function (code, key, extras) {
    if (this.active()) this.stop(true);
    if (this.term && (key || 'code') !== this.codeKey) this.term.newFolder();   // another workspace: no old .o / a.out
    this.codeKey = key || 'code';
    this.mainText = code;
    var saved = this.loadExtras(this.codeKey);
    this.extra = saved || (extras ? JSON.parse(JSON.stringify(extras)) : {});
    if (!saved && extras) this.saveExtras();
    this.activeFile = null; this.mtime = {};
    this.ed.realTabs = /^(GNUm|M|m)akefile$/.test(this.mainName());
    this.ed.setValue(code);
    this.ed.setError(null);
    this.con.innerHTML = '';
    this.renderTabs();
    this.setState('idle');
  };
  // the main file (the one the course checks): its text even while another tab is open
  I.code = function () { return this.activeFile == null ? this.ed.value() : this.mainText; };

  // ---------------- files: the workspace ----------------
  I.mainName = function () { return (this.opts.terminal && this.opts.terminal.fileName && this.opts.terminal.fileName()) || 'main.c'; };
  I.activeName = function () { return this.activeFile == null ? this.mainName() : this.activeFile; };
  I.files = function () {
    var f = {}; f[this.mainName()] = this.code();
    for (var k in this.extra) f[k] = this.activeFile === k ? this.ed.value() : this.extra[k];
    return f;
  };
  I.loadExtras = function (key) { try { var j = store.get(key + '#files'); return j ? JSON.parse(j) : null; } catch (e) { return null; } };
  I.saveExtras = function () { var n = Object.keys(this.extra).length; store.set(this.codeKey + '#files', n ? JSON.stringify(this.extra) : ''); };
  I.resetFiles = function (key) { store.set(key + '#files', ''); };
  I.fileMtime = function (name) { return this.mtime[name] || 1; };
  I.keepActive = function () { if (this.activeFile == null) this.mainText = this.ed.value(); else this.extra[this.activeFile] = this.ed.value(); };
  I.openFile = function (name) {
    if (name === this.activeName()) return;
    if (name !== this.mainName() && this.extra[name] == null) return;
    this.keepActive();
    this.activeFile = name === this.mainName() ? null : name;
    var ro = this.ed.ta.readOnly;
    this.ed.realTabs = /^(GNUm|M|m)akefile$/.test(name);
    this.ed.setValue(this.activeFile == null ? this.mainText : this.extra[name]);
    this.ed.setReadOnly(ro);
    this.ed.setError(null); this.ed.setCurrent(null);
    this.renderTabs();
  };
  I.validName = function (name) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.\-]*$/.test(name || '')) return 'Use letters, digits, _ . - (no spaces).';
    if (name === this.mainName() || this.extra[name] != null) return name + ' already exists.';
    if (/\.o$|\.a$/.test(name)) return '.o and .a files are made by the compiler, not written by hand.';
    return '';
  };
  I.addFile = function (name, text) {
    var bad = this.validName(name);
    if (bad) return bad;
    if (text == null) text = /\.h$/.test(name) ? (function (g) { return '#ifndef ' + g + '\n# define ' + g + '\n\n\n#endif\n'; })(name.toUpperCase().replace(/[^A-Z0-9]/g, '_')) : '';
    this.extra[name] = text; this.mtime[name] = Date.now();
    this.saveExtras();
    this.renderTabs();
    return '';
  };
  I.removeFile = function (name) {
    if (this.extra[name] == null) return false;
    if (this.activeFile === name) this.openFile(this.mainName());
    delete this.extra[name]; delete this.mtime[name];
    this.saveExtras(); this.renderTabs();
    return true;
  };
  I.renameFile = function (a, b) {
    var bad = this.validName(b);
    if (bad || this.extra[a] == null) return bad || 'no such file';
    this.keepActive();
    this.extra[b] = this.extra[a]; delete this.extra[a];
    this.mtime[b] = Date.now();
    if (this.activeFile === a) this.activeFile = b;
    this.saveExtras(); this.renderTabs();
    return '';
  };
  I.renderTabs = function () {
    var self = this, bar = this.tabsEl, names = [this.mainName()].concat(Object.keys(this.extra).sort(function (a, b) {
      var r = function (n) { return /\.h$/.test(n) ? 0 : /\.c$/.test(n) ? 1 : 2; };
      return r(a) - r(b) || (a < b ? -1 : 1);
    }));
    bar.innerHTML = '';
    names.forEach(function (n) {
      var t = el('button', 'ide-tab' + (n === self.activeName() ? ' on' : '') + (n === self.mainName() ? ' main' : ''));
      t.appendChild(el('span', null, n));
      t.title = n === self.mainName() ? 'The main file of this exercise' : 'Double-click to rename';
      t.onclick = function () { self.openFile(n); };
      if (n !== self.mainName()) {
        t.ondblclick = function () { var b = prompt('Rename ' + n + ' to:', n); if (b && b !== n) { var err = self.renameFile(n, b.trim()); if (err) alert(err); } };
        var x = el('i', 'ide-tab-x', '×'); x.title = 'Delete ' + n;
        x.onclick = function (e) { e.stopPropagation(); if (confirm('Delete ' + n + '?')) self.removeFile(n); };
        t.appendChild(x);
      }
      bar.appendChild(t);
    });
    var add = el('button', 'ide-tab ide-tab-add', '+');
    add.title = 'New file: a .c file, a .h header, or a Makefile';
    add.onclick = function () {
      var n = prompt('New file name — for example ft_putchar.c, ft.h or Makefile:', '');
      if (!n) return;
      var err = self.addFile(n.trim());
      if (err) alert(err); else self.openFile(n.trim());
    };
    bar.appendChild(add);
  };
  // the current statement → highlight it, in the right file (multi-file programs map positions back)
  I.showCur = function (ev, follow) {
    if (!ev || this.stale) { this.ed.setCurrent(null); return; }
    if (!this.multi) { this.ed.setCurrent(ev); return; }
    var w = ShifraBot.Linker.where(this.prog, ev.pos);
    if (!w) { this.ed.setCurrent(null); return; }
    if (w.file !== this.activeName()) { if (!follow) { this.ed.setCurrent(null); return; } this.openFile(w.file); }
    this.ed.setCurrent({ line: w.line, pos: w.pos, end: w.pos + Math.max(1, (ev.end || ev.pos + 1) - ev.pos) });
  };
  I.bpAt = function (ev) {
    if (!this.ed.bps.size) return false;
    if (!this.multi) return this.ed.bps.has(ev.line);
    var w = ShifraBot.Linker.where(this.prog, ev.pos);
    return !!w && w.file === this.activeName() && this.ed.bps.has(w.line);
  };
  I.showPane = function (p, quiet) {
    if (!this.term) p = 'out';
    this.pane = p; store.set('pane', p);
    this.con.hidden = p !== 'out'; this.termBox.hidden = p !== 'term';
    this.tOut.classList.toggle('on', p === 'out'); this.tTerm.classList.toggle('on', p === 'term');
    if (p === 'term' && !quiet) this.term.focus();
  };

  // ---------------- console ----------------
  I.print = function (text, stderr) {
    if (stderr) { if (this.errText.length < 20000) this.errText += text; }
    else if (this.outText.length < 20000) this.outText += text;
    if (this.launch) { this.launch.term.out(text, stderr); return; }
    var last = this.con.lastElementChild;
    if (!last || !last.classList.contains('con-out')) { last = el('pre', 'con-out'); this.con.appendChild(last); }
    last.textContent += text;
    if (last.textContent.length > 20000) last.textContent = '…' + last.textContent.slice(-16000);
    this.trim();
  };
  I.trim = function () {
    while (this.con.childElementCount > MAX_LINES) this.con.removeChild(this.con.firstChild);
    this.con.scrollTop = this.con.scrollHeight;
  };
  // kind: error | warn | note | info
  I.msg = function (kind, e, src) {
    var self = this, box = el('div', 'con-msg ' + kind);
    var icon = { error: '✖', warn: '▲', note: '●', info: '·' }[kind];
    var text = e.message || e.msg || String(e);
    if (e.file && this.lastFiles && this.lastFiles[e.file] != null) src = this.lastFiles[e.file];
    var where = (e.file ? e.file + (e.line ? ':' + e.line : '') + ': ' : e.line ? 'Line ' + e.line + ': ' : '') + (e.kind === 'link' && e.obj ? e.obj + ': ' : '');
    box.appendChild(el('div', 'con-head', icon + ' ' + where + text));
    function colOf(p) { var nl = src.lastIndexOf('\n', p - 1); return p - nl - 1; }
    function lineOf(p) { return src.slice(0, p).split('\n').length; }
    if (e.line && src != null && kind !== 'info') {
      var lines = src.split('\n'), line = lines[e.line - 1];
      if (line != null) {
        var a = e.pos != null ? colOf(e.pos) : (e.col || 1) - 1;
        var b = e.end != null && e.end > e.pos && lineOf(e.end) === e.line ? colOf(e.end) : a + 1;
        var gutter = String(e.line).padStart(4) + ' | ';
        box.appendChild(el('pre', 'con-code', gutter + line.replace(/\t/g, '    ') + '\n' + ' '.repeat(gutter.length + a) + '^' + '~'.repeat(Math.max(0, Math.min(b - a, 60) - 1))));
      }
    }
    if (e.hint) box.appendChild(el('div', 'con-hint', e.hint));
    // what gcc prints for the same mistake (gccsay.js): the student will meet that wording on a real computer
    var GS = window.ShifraBot && window.ShifraBot.GccSays;
    var gcc = (kind === 'error' || kind === 'warn') && GS && GS.lookup(e, src, e.file || (this.activeName ? this.activeName() : 'main.c'));
    if (gcc) {
      var g = el('div', 'con-gcc');
      g.appendChild(el('span', 'con-gcc-tag', 'gcc says'));
      g.appendChild(el('code', '', gcc));
      g.title = 'The same mistake, as gcc reports it on a real computer';
      box.appendChild(g);
    }
    if (e.pos != null) { box.classList.add('link'); box.title = 'Click to go to this line'; box.onclick = function () { if (e.file) self.openFile(e.file); self.ed.select(e.pos, e.end); }; }
    this.con.appendChild(box);
    this.trim();
  };
  I.flash = function (t) {
    var self = this;
    this.statusText.textContent = t;
    this.status.classList.add('flash');
    clearTimeout(this.flashT);
    this.flashT = setTimeout(function () { self.status.classList.remove('flash'); self.renderStatus(); }, 1600);
  };

  // ---------------- compile & start ----------------
  // launch (from the terminal): { src: the compiled snapshot, args, term } — output goes to the terminal
  I.start = function (launch) {
    this.keepActive();
    var self = this, files = launch ? launch.files : this.files(), src = launch ? launch.src : this.code();
    this.launch = launch || null;
    this.stale = !!launch && !!launch.stale;      // running an old a.out: don't highlight lines
    if (!launch && /^(GNUm|M|m)akefile$/.test(this.mainName())) {
      // a Makefile is not a program: make runs it, in the terminal
      this.showPane('term');
      this.term.inp.value = 'make';
      this.term.focus();
      return false;
    }
    if (!launch) { this.con.innerHTML = ''; this.showPane('out'); }
    this.ed.setError(null);
    this.lastFiles = files;
    this.multi = launch ? !!launch.multi : ShifraBot.Linker && ShifraBot.Linker.isMulti(files);
    var res;
    if (launch && launch.program) res = { ok: true, program: launch.program, errors: [], warnings: [] };
    else if (this.multi) { var bl = ShifraBot.Linker.build(files, this.mainName()); res = { ok: bl.ok, program: bl.program, errors: bl.errors, warnings: bl.warnings }; }
    else res = C.compile(src);
    this.prog = res.program;
    this.src = src;
    if (!res.ok) {
      res.errors.forEach(function (e) { self.msg('error', e, src); });
      res.warnings.forEach(function (w) { self.msg('warn', w, src); });
      var e0 = res.errors[0];
      if (e0.file && e0.file !== this.activeName()) this.openFile(e0.file);
      if (e0.line) this.ed.setError({ line: e0.line, pos: e0.pos, end: e0.end });
      this.errInfo = !e0.line ? 'link error' : res.errors.length === 1 ? (e0.file ? e0.file + ':' : 'line ') + e0.line : res.errors.length + ' errors';
      this.setState('error', 'compile');
      if (this.opts.onRunEnd) this.opts.onRunEnd('compile', res.errors);
      return false;
    }
    if (!launch) res.warnings.forEach(function (w) { self.msg('warn', w, src); });
    this.vm = new VM(res.program, {
      out: function (s, kind) { if (kind === 'note') { if (!self.launch) self.msg('note', s, self.src); } else self.print(s, kind === 'stderr'); },
      now: function () { return performance.now(); },
      sensor: function (name) { return self.opts.sensor ? self.opts.sensor(name) : null; },
      args: launch ? launch.args : this.opts.args ? this.opts.args() : undefined,
      argv0: launch ? launch.argv0 : undefined
    });
    this.gen = this.vm.run();
    this.mem.reset();
    this.outText = ''; this.errText = '';
    this.rested = true; this.pauseReq = false; this.waitTouch = false; this.sleepLeft = null; this.resumeVal = undefined;
    this.cur = null; this.why = null; this.sentAny = false;
    this.ed.setReadOnly(true);
    if (this.opts.onRunStart) this.opts.onRunStart(src, this.vm);
    return true;
  };

  I.run = function (launch) {
    if (this.state === 'running') return;
    if (this.state === 'paused') { this.mode = 'run'; this.setState('running'); this.resume(); return; }
    if (!this.start(launch)) return;
    this.mode = 'run';
    this.setState('running');
    this.pump();
  };
  I.step = function () {
    if (this.state === 'running') return;
    if (this.state === 'paused') { this.mode = 'step'; this.setState('running'); this.resume(); return; }
    if (!this.start()) return;
    this.mode = 'step';            // runs up to the first line and stops there
    this.setState('running');
    this.pump();
  };
  I.pause = function () {
    if (this.state !== 'running') return;
    if (this.sub === 'sleep') {
      clearTimeout(this.timer);
      this.sleepLeft = Math.max(0, this.sleepDue - performance.now());
      this.sub = null;
      this.toPaused('paused');
    } else if (this.sub === 'touch') {
      this.sub = null;
      this.toPaused('paused');
    } else if (this.timer && this.speed) {
      clearTimeout(this.timer); this.timer = null;
      this.toPaused('paused');
    } else this.pauseReq = true;
  };
  I.stop = function (quiet) {
    if (!this.active()) return;
    clearTimeout(this.timer); this.timer = null;
    try { this.gen.return(); } catch (e) {}
    this.sub = null;
    this.tap();
    this.flushFace();
    this.ed.setReadOnly(false);
    this.ed.setCurrent(null);
    if (this.launch) { var L = this.launch; this.launch = null; L.term.exit(130, { stopped: true }, this.vm); }
    else if (!quiet) this.msg('info', { message: 'Stopped.' });
    this.setState('idle');
    this.mem.showVM(this.vm);
    if (this.opts.onRunEnd) this.opts.onRunEnd('stopped', null);
  };

  I.resume = function () {
    var self = this;
    if (this.sleepLeft != null) {
      var ms = this.sleepLeft;
      this.sleepLeft = null;
      this.sub = 'sleep'; this.sleepDue = performance.now() + ms;
      this.timer = setTimeout(function () { self.sub = null; self.pump(); }, ms);
      this.renderStatus();
      return;
    }
    if (this.waitTouch) {
      if (this.vm.touches.length) { this.waitTouch = false; this.resumeVal = this.vm.touches.shift(); }
      else { this.sub = 'touch'; this.ed.setCurrent(null); this.renderStatus(); return; }
    }
    this.pump();
  };

  // face changed since the last look → report it (missions record every distinct face)
  I.tap = function () {
    var vm = this.vm;
    if (!vm || !vm.faceWritten) return;
    vm.faceWritten = false;
    if (this.opts.onFrame) this.opts.onFrame(vm.faceBytes(), performance.now());
  };

  // ---------------- the run loop ----------------
  I.pump = function () {
    var self = this;
    this.timer = null;
    if (this.state !== 'running') return;
    var t0 = performance.now(), sliceEnd = t0 + SLICE, delay = SPEEDS[this.speed][1], r, ev;
    if (this.rested) { this.busySince = t0; this.rested = false; }   // busy time counts from the last rest
    try {
      for (;;) {
        var v = this.resumeVal; this.resumeVal = undefined;
        r = this.gen.next(v);
        if (this.vm.faceWritten) this.tap();
        if (r.done) { this.finish(r.value); return; }
        ev = r.value;
        if (ev.t === 'step') {
          this.cur = ev;
          var bp = this.mode === 'run' && this.bpAt(ev);
          if (this.mode === 'step' || this.pauseReq || bp) {
            this.pauseReq = false;
            this.toPaused(this.mode === 'step' ? 'step' : bp ? 'breakpoint' : 'paused');
            return;
          }
          var now = performance.now();
          if (delay) {
            this.showCur(ev, false);
            this.sync(true);
            this.timer = setTimeout(function () { self.pump(); }, delay);
            this.rested = true;
            break;
          }
          if (now - this.busySince > BUSY_LIMIT) { this.busyStop(); return; }
          if (now > sliceEnd) { this.timer = setTimeout(function () { self.pump(); }, 0); break; }
          continue;
        }
        if (ev.t === 'sleep') {
          this.rested = true;
          this.sub = 'sleep'; this.sleepDue = performance.now() + ev.ms;
          this.timer = setTimeout(function () { self.sub = null; self.pump(); }, ev.ms);
          this.sync(true);
          return;
        }
        if (ev.t === 'touch') {
          this.rested = true;
          this.sub = 'touch'; this.waitTouch = true;
          this.ed.setCurrent(null);
          this.sync(true);
          return;
        }
      }
    } catch (e) { this.tap(); this.crash(e); return; }
    this.sync(false);
  };

  I.toPaused = function (why) {
    this.why = why;
    this.rested = true;
    this.setState('paused');
    this.showCur(this.cur, true);
    this.sync(true);
  };
  I.busyStop = function () {
    this.toPaused('busy');
    if (this.launch) this.launch.term.note('ShifraBot paused your program: 3 seconds without sleep_ms() — an endless loop? Press Ctrl+C to stop it, or ▶ Run to continue.');
    this.msg('warn', { message: 'Your program has been running for 3 seconds without sleep_ms() or a pause. Is there a loop that never ends?', line: this.cur && this.cur.line, pos: this.cur && this.cur.pos, end: this.cur && this.cur.end,
      hint: 'It is paused on this line. Press Run to keep going, Step to watch it line by line, or Stop.' }, this.src);
  };
  I.finish = function (ret) {
    this.sub = null;
    this.ed.setReadOnly(false);
    this.ed.setCurrent(null);
    this.flushFace();
    this.retVal = ret;
    if (this.launch) {
      var L = this.launch; this.launch = null;
      this.setState('done'); this.mem.showVM(this.vm);
      L.term.exit(ret & 255, null, this.vm);
      if (this.opts.onRunEnd) this.opts.onRunEnd('done', ret);
      return;
    }
    this.msg('info', { message: 'Program finished · main returned ' + ret + ' · ' + this.vm.steps.toLocaleString('en') + ' steps.' + (this.sentAny ? ' The robot keeps the face your program left (Release in the Panel gives it back).' : '') });
    this.setState('done');
    this.mem.showVM(this.vm);
    if (this.opts.onRunEnd) this.opts.onRunEnd('done', ret);
  };
  I.crash = function (e) {
    if (!e.shifra) { console.error(e); e = { message: 'Internal error in ShifraBot: ' + e.message, hint: 'This is a bug in the app, not in your code.', line: this.cur && this.cur.line }; }
    this.sub = null;
    this.ed.setReadOnly(false);
    this.ed.setCurrent(null);
    this.flushFace();
    if (this.multi && e.pos != null) {
      var w = ShifraBot.Linker.where(this.prog, e.pos);
      if (w) { var c = {}; for (var k in e) c[k] = e[k]; c.message = e.message; c.hint = e.hint; c.shifra = true; c.file = w.file; c.line = w.line; c.end = w.pos + Math.max(1, (e.end || e.pos + 1) - e.pos); c.pos = w.pos; e = c; if (!this.stale && w.file !== this.activeName()) this.openFile(w.file); }
    }
    if (this.launch) { var L = this.launch; this.launch = null; L.term.exit(null, e, this.vm); }
    else this.msg('error', e, this.src);
    if (e.line && !this.stale) this.ed.setError({ line: e.line, pos: e.pos, end: e.end });
    this.errInfo = 'line ' + e.line;
    this.setState('error', 'runtime');
    this.mem.showVM(this.vm);
    if (this.opts.onRunEnd) this.opts.onRunEnd('error', e);
  };

  // face → app, memory viewer, current line (throttled while running fast)
  I.flushFace = function () {
    if (!this.vm) return;
    var b = this.vm.faceBytes();
    this.lastFaceT = performance.now();
    if (sameBytes(b, this.lastFace)) return;
    this.lastFace = b;
    this.sentAny = true;
    if (this.opts.onFace) this.opts.onFace(b);
  };
  I.sync = function (force) {
    var now = performance.now();
    if (force || now - this.lastFaceT > FACE_EVERY) this.flushFace();
    if (force || now - this.lastMemT > MEM_EVERY) { this.lastMemT = now; this.mem.showVM(this.vm); }
    if (this.state === 'running' && !this.speed && this.cur && now - this.lastLineT > LINE_EVERY && !this.sub) {
      this.lastLineT = now; this.ed.cur = this.cur; this.ed.paintMarks(); this.ed.paintGutter();
    }
    this.renderStatus();
  };

  // ---------------- robot → program ----------------
  I.onRobotEvent = function (ev) {
    if (ev.type !== 'touch' || !this.vm || !this.active()) return;
    var code = (ZONE[ev.zone] || 1) | (ev.gesture === 'long' ? 0x10 : 0);
    if (this.waitTouch && this.state === 'running' && this.sub === 'touch') {
      this.waitTouch = false; this.sub = null; this.resumeVal = code;
      this.pump();
    } else this.vm.pushTouch(code);
  };
  IDE.touchCode = function (ev) { return (ZONE[ev.zone] || 1) | (ev.gesture === 'long' ? 0x10 : 0); };
  // the dev panel changed face while a program is running or paused: write it into the program's memory
  I.pokeFace = function (bytes) {
    if (!this.vm || !this.active()) return;
    this.vm.pokeFace(bytes);
    this.lastFace = this.vm.faceBytes();
    if (this.state === 'paused') this.mem.showVM(this.vm);
  };
  I.showIdleFace = function (bytes) { if (!this.vm || this.state === 'idle' && !this.vm) this.mem.showFace(bytes); };

  // ---------------- state & status ----------------
  I.setState = function (s, detail) {
    this.state = s;
    if (s !== 'error') this.errKind = null; else this.errKind = detail;
    if (s !== 'running') this.sub = this.sub === 'touch' && s === 'paused' ? null : this.sub;
    this.renderStatus();
    if (this.opts.onState) this.opts.onState(s);
  };
  I.renderStatus = function () {
    if (this.status.classList.contains('flash')) return;
    var s = this.state, t = '';
    var paused = s === 'paused', running = s === 'running';
    this.bRun.textContent = paused ? '▶ Continue' : '▶ Run';
    this.bRun.disabled = running;
    this.bPause.disabled = !running;
    this.bStep.disabled = running;
    this.bStop.disabled = !(running || paused);
    var line = this.cur ? this.cur.line : '?';
    if (s === 'idle') t = 'Ready · Ctrl+Enter runs, F10 steps, click a line number for a breakpoint';
    else if (running) t = this.sub === 'sleep' ? 'Running · sleep_ms' : this.sub === 'touch' ? 'Waiting for a touch on the robot (wait_touch)…' : this.mode === 'step' ? 'Stepping…' : 'Running' + (this.speed ? ' · line ' + line : '…');
    else if (paused) t = ({ step: 'Paused before line ' + line + ' · Step runs it', breakpoint: 'Breakpoint · paused before line ' + line, busy: 'Paused on line ' + line + ' · the program was busy for 3 s', paused: 'Paused before line ' + line })[this.why] || 'Paused';
    else if (s === 'done') t = 'Finished · main returned ' + this.retVal;
    else if (s === 'error') t = this.errKind === 'compile' ? 'Can’t run: fix ' + this.errInfo + ' first' : 'Stopped by an error on ' + this.errInfo;
    this.statusText.textContent = t;
    this.status.className = 'ide-status ' + s + (this.sub ? ' ' + this.sub : '');
  };

  ShifraBot.IDE = IDE;
})();
