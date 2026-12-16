// ShifraBot — a terminal, like on a real machine.
// The file in the editor is a file in the student's home directory. The student compiles it with
// cc / gcc / clang (flags like -Wall -Wextra -Werror -o name), gets gcc-style messages, and runs the binary
// with ./a.out and arguments. The binary is a SNAPSHOT: change the code without recompiling and ./a.out still
// runs the old version — exactly like a real system. Crashes print what a real shell prints
// (Segmentation fault (core dumped)…), followed by one line from ShifraBot that says why.
// Also: valgrind ./a.out (leak summary from the VM's heap), | cat -e, echo $?, ls, cat, rm, clear, history, help.
// Programs still drive the robot and the Memory view. The ▶ Run button keeps working as before.
(function () {
  'use strict';
  var SH = window.ShifraBot, C = SH.C;
  var HOME = '/home/student', PROMPT_USER = 'student@shifrabot';
  var FLAGS_OK = /^-(Wall|Wextra|Werror|Wpedantic|pedantic|g|g3|O[0-3s]?|std=(c89|c99|c11|c17|gnu99|gnu11)|fsanitize=address|fsanitize=undefined|lm)$/;
  var HELP = [
    'Commands (like on a real machine):',
    '  ls [-l]                     list the files here',
    '  cat [-e] FILE               show a file (-e: $ at every line end)',
    '  cc / gcc / clang FILES.c [-Wall -Wextra -Werror] [-o NAME]',
    '                              compile and link into a program (a.out by default)',
    '  cc -c FILE.c                compile only → FILE.o  (link later: cc a.o b.o -o NAME)',
    '  ar rcs libNAME.a a.o b.o    a library of .o files  (use it: cc main.c libNAME.a)',
    '  make [TARGET]               build with your Makefile (all, clean, fclean, re …)',
    '  touch FILE                  create an empty file (it gets a tab above the editor)',
    '  ./a.out [ARGS…]             run it — the words go to argv',
    '  ./a.out … | cat -e          see where every line ends ($)',
    '  valgrind ./a.out            run it and check for memory leaks',
    '  echo $?                     the exit status of the last program',
    '  rm FILE · clear · history · pwd · whoami · help',
    '  Ctrl+C stops a program · ↑ ↓ history · Tab completes',
    'The ▶ Run button still works: it compiles and runs in one go, and explains more.'
  ];

  // cat -e: $ at line ends, and invisible bytes made visible (^@ = \0, ^I = tab, M- = bytes ≥ 128)
  function catE(t) {
    return t.replace(/[\s\S]/g, function (ch) {
      var c = ch.charCodeAt(0);
      if (ch === '\n') return '$\n';
      if (c >= 128 && c < 256) { c -= 128; return 'M-' + (c < 32 ? '^' + String.fromCharCode(c + 64) : c === 127 ? '^?' : String.fromCharCode(c)); }
      if (c < 32) return '^' + String.fromCharCode(c + 64);
      if (c === 127) return '^?';
      return ch;
    });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  // split a command line into words; "quoted words" and 'single quotes' stay together
  function words(line) {
    var out = [], cur = '', q = null, has = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < line.length) cur += line[++i]; else cur += c; continue; }
      if (c === '"' || c === "'") { q = c; has = true; continue; }
      if (c === '\\' && i + 1 < line.length) { cur += line[++i]; has = true; continue; }
      if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ''; has = false; continue; }
      cur += c;
    }
    if (q) return null;
    if (cur || has) out.push(cur);
    return out;
  }

  var parseMake = SH.Make.parse, mkExpand = SH.Make.expand;

  function Terminal(root, ide, opts) {
    var self = this;
    this.ide = ide; this.opts = opts || {};
    this.bins = {};           // programs: name → { program, files, srcs, at }
    this.objs = {};           // object files: x.o → { obj, files, src, at }
    this.libs = {};           // libraries: libx.a → { objs: {x.o: …}, at }
    this.lastStamp = 0;
    this.status = 0; this.hist = []; this.hi = 0; this.busy = null;
    root.classList.add('term');
    this.scr = el('div', 'term-scr');
    root.appendChild(this.scr);
    this.line = el('div', 'term-line');
    this.ps = el('span', 'term-ps');
    this.inp = el('input', 'term-in');
    this.inp.spellcheck = false; this.inp.autocomplete = 'off'; this.inp.setAttribute('autocapitalize', 'off');
    this.line.appendChild(this.ps); this.line.appendChild(this.inp);
    this.scr.appendChild(this.line);
    root.addEventListener('mousedown', function (e) { if (e.target === root || e.target === self.scr) setTimeout(function () { self.focus(); }, 0); });
    this.inp.addEventListener('keydown', function (e) { self.key(e); });
    this.prompt();
    this.write('ShifraBot terminal · type ', 'dim'); this.write('help', 'cmd'); this.write(' to see the commands.\n', 'dim');
    this.write('Try: ', 'dim'); this.write('ls', 'cmd'); this.write(', then ', 'dim'); this.write('cc ' + this.file() + ' && ./a.out\n', 'cmd');
  }
  var T = Terminal.prototype;

  T.file = function () { return (this.opts.fileName && this.opts.fileName()) || 'main.c'; };
  T.focus = function () { if (!this.busy) this.inp.focus(); };
  T.prompt = function () {
    this.ps.innerHTML = '<b>' + PROMPT_USER + '</b>:<i>~</i>$ ';
    this.line.hidden = !!this.busy;
  };
  T.clear = function () {
    while (this.scr.firstChild !== this.line) this.scr.removeChild(this.scr.firstChild);
  };
  // text into the screen (before the input line); cls: out | err | dim | cmd | ok | bad | note
  T.write = function (text, cls) {
    var last = this.line.previousSibling;
    if (!last || last.className !== 'term-t ' + (cls || 'out')) { last = el('span', 'term-t ' + (cls || 'out')); this.scr.insertBefore(last, this.line); }
    last.textContent += text;
    if (last.textContent.length > 30000) last.textContent = '…' + last.textContent.slice(-24000);
    while (this.scr.childElementCount > 600) this.scr.removeChild(this.scr.firstChild);
    this.scr.scrollTop = this.scr.scrollHeight;
  };
  T.writeln = function (text, cls) { this.write(text + '\n', cls); };
  T.echoCmd = function (cmd) { this.write(PROMPT_USER + ':~$ ', 'ps'); this.write(cmd + '\n', 'cmd'); };
  T.atLineStart = function () { var t = this.scr.textContent.slice(0, -this.line.textContent.length || undefined); return !t || t[t.length - 1] === '\n'; };

  // ---- keys ----
  T.key = function (e) {
    var self = this;
    if (e.key === 'Enter') { e.preventDefault(); var v = this.inp.value; this.inp.value = ''; this.exec(v); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!this.hist.length) return;
      this.hi = Math.max(0, Math.min(this.hist.length, this.hi + (e.key === 'ArrowUp' ? -1 : 1)));
      this.inp.value = this.hist[this.hi] || '';
      setTimeout(function () { self.inp.selectionStart = self.inp.selectionEnd = self.inp.value.length; }, 0);
      return;
    }
    if (e.key === 'Tab') { e.preventDefault(); this.complete(); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); this.clear(); return; }
    if (e.ctrlKey && (e.key === 'c' || e.key === 'C') && !this.inp.value.slice(this.inp.selectionStart, this.inp.selectionEnd)) {
      e.preventDefault(); this.echoCmd(this.inp.value + '^C'); this.inp.value = ''; this.status = 130;
    }
  };
  // a program is running: Ctrl+C anywhere in the terminal stops it
  T.onBusyKey = function (e) {
    if (e.ctrlKey && (e.key === 'c' || e.key === 'C')) { e.preventDefault(); this.write('^C\n', 'dim'); this.ide.stop(true); }
  };
  T.complete = function () {
    var v = this.inp.value, m = /(\S*)$/.exec(v), part = m[1], pre = v.slice(0, v.length - part.length);
    var names = pre.trim() ? this.names().concat(Object.keys(this.objs), Object.keys(this.libs), Object.keys(this.bins).map(function (b) { return './' + b; }), Object.keys(this.bins))
      : ['ls', 'cat', 'cc', 'gcc', 'clang', 'make', 'ar', 'touch', 'valgrind', 'clear', 'help', 'echo', 'history', 'rm', 'pwd', 'whoami'].concat(Object.keys(this.bins).map(function (b) { return './' + b; }));
    var hits = names.filter(function (n, i) { return n.indexOf(part) === 0 && names.indexOf(n) === i; });
    if (hits.length === 1) this.inp.value = pre + hits[0] + (/\.c$/.test(hits[0]) || pre.trim() === '' ? ' ' : '');
    else if (hits.length > 1) { this.echoCmd(v); this.writeln(hits.join('  ')); }
  };

  // ---- running a command line ----
  T.exec = function (line) {
    this.echoCmd(line);
    if (line.trim()) { if (this.hist[this.hist.length - 1] !== line) this.hist.push(line); }
    this.hi = this.hist.length;
    var parts = line.split(/\s*&&\s*/);     // a && b: run b only if a succeeded
    this.queue = parts.filter(function (p) { return p.trim(); });
    this.next();
  };
  T.next = function () {
    if (!this.queue || !this.queue.length) { this.queue = null; return; }
    var cmd = this.queue.shift(), self = this;
    var done = this.one(cmd);
    if (done === 'async') return;         // a program is running: next() is called when it ends
    if (this.status !== 0) this.queue = null;
    this.next();
    void self;
  };
  T.one = function (cmd) {
    var pipe = null, m = /^(.*?)\|\s*cat\s+-e\s*$/.exec(cmd);
    if (m) { cmd = m[1]; pipe = 'cat-e'; }
    else if (/\|/.test(cmd)) { this.writeln('shifrabot: pipes: only "| cat -e" works here', 'err'); this.status = 1; return; }
    if (/[<>]/.test(cmd)) { this.writeln('shifrabot: redirections (< >) are not available here', 'err'); this.status = 1; return; }
    var w = words(cmd);
    if (!w) { this.writeln('shifrabot: unexpected end of line: a quote is never closed', 'err'); this.status = 2; return; }
    if (!w.length) return;
    w = w.map(function (x) { return x === '$?' ? String(this.status) : x; }, this);
    // *.c, ft_*.o …: the shell expands patterns to the matching names (a pattern with no match stays as it is)
    var all = this.names().concat(Object.keys(this.objs), Object.keys(this.libs), Object.keys(this.bins)).sort();
    w = w.reduce(function (acc, x, i) {
      if (i === 0 || !/[*?]/.test(x)) return acc.concat([x]);
      var re = new RegExp('^' + x.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
      var hit = all.filter(function (n) { return re.test(n); });
      return acc.concat(hit.length ? hit : [x]);
    }, []);
    var c = w[0], a = w.slice(1);
    switch (c) {
      case 'help': HELP.forEach(function (l) { this.writeln(l, 'dim'); }, this); this.status = 0; return;
      case 'clear': this.clear(); this.status = 0; return;
      case 'pwd': this.writeln(HOME); this.status = 0; return;
      case 'whoami': this.writeln('student'); this.status = 0; return;
      case 'history': this.hist.forEach(function (h, i) { this.writeln(String(i + 1).padStart(5) + '  ' + h); }, this); this.status = 0; return;
      case 'echo': this.writeln(a.join(' ')); this.status = 0; return;
      case 'ls': return this.ls(a);
      case 'cat': return this.cat(a);
      case 'rm': return this.rm(a);
      case 'touch': return this.touch(a);
      case 'ar': return this.ar(a);
      case 'cc': case 'gcc': case 'clang': return this.cc(c, a);
      case 'valgrind': return this.launch(a.filter(function (x) { return !/^--/.test(x); }), { valgrind: true, pipe: pipe });
      case 'make': return this.make(a);
      case 'man': this.writeln('No manual entry for ' + (a[0] || '') + ' — read the Learn cards, or "man 2 write" on a real machine.', 'dim'); this.status = 16; return;
      case 'exit': this.clear(); this.status = 0; return;
      case 'cd': if (!a[0] || a[0] === '~' || a[0] === HOME) { this.status = 0; return; } this.writeln('cd: ' + a[0] + ': No such file or directory', 'err'); this.status = 1; return;
    }
    if (c.indexOf('/') >= 0) return this.launch(w, { pipe: pipe });
    if (this.opts.command && this.opts.command(c, a, this)) return;
    if (this.bins[c]) this.writeln(c + ': command not found — did you mean ./' + c + ' ? (programs in this folder need ./ in front)', 'err');
    else if (this.ide.files()[c] != null || /\.[ch]$/.test(c)) this.writeln('shifrabot: ' + c + ': Permission denied — a .c file is text. Compile it first: cc ' + c, 'err');
    else this.writeln(c + ': command not found' + (/^(gc|cc|cl)/.test(c) ? ' — did you mean cc?' : ''), 'err');
    this.status = 127;
  };

  // a new workspace (another exercise or practice): its own folder, so no programs or objects from the last one
  T.newFolder = function () { this.bins = {}; this.objs = {}; this.libs = {}; };
  T.names = function () { return Object.keys(this.ide.files()); };
  T.exists = function (n) { return this.ide.files()[n] != null || !!this.objs[n] || !!this.libs[n] || !!this.bins[n]; };
  T.mtime = function (n) {
    if (this.ide.files()[n] != null) return this.ide.fileMtime(n);
    var r = this.objs[n] || this.libs[n] || this.bins[n];
    return r ? r.at : 0;
  };
  T.stamp = function () { var t = Date.now(); if (t <= this.lastStamp) t = this.lastStamp + 1; this.lastStamp = t; return t; };

  T.ls = function (a) {
    var self = this, long = a.some(function (x) { return /^-\w*l/.test(x); });
    var all = this.names().concat(Object.keys(this.objs), Object.keys(this.libs), Object.keys(this.bins)).filter(function (n, i, l) { return l.indexOf(n) === i; }).sort();
    var cls = function (f) { return self.bins[f] ? 'ok' : self.objs[f] || self.libs[f] ? 'dim' : 'out'; };
    if (!long) { all.forEach(function (f, i) { self.write(f + (i < all.length - 1 ? '  ' : '\n'), cls(f)); }); this.status = 0; return; }
    all.forEach(function (f) {
      var rec = self.bins[f] || self.objs[f] || self.libs[f], files = self.ide.files();
      var size = self.bins[f] ? 16000 + JSON.stringify(rec.files).length : self.objs[f] ? 1400 + (rec.files[rec.src] || '').length : self.libs[f] ? 2000 * Object.keys(rec.objs).length : files[f].length;
      self.writeln((self.bins[f] ? '-rwxr-xr-x' : '-rw-r--r--') + ' 1 student student ' + String(size).padStart(6) + ' ' + new Date(rec ? rec.at : Date.now()).toTimeString().slice(0, 5) + ' ' + f, cls(f));
    });
    this.status = 0;
  };
  T.cat = function (a) {
    var self = this, e = a.indexOf('-e') >= 0, fs = a.filter(function (x) { return x !== '-e'; }), files = this.ide.files(), bad = 0;
    if (!fs.length) { this.writeln('cat: reading the keyboard is not available here — give a file name', 'err'); this.status = 1; return; }
    fs.forEach(function (f) {
      if (self.bins[f] || self.objs[f] || self.libs[f]) { self.writeln('\u007fELF\u0002\u0001\u0001…  (' + (self.libs[f] ? 'a library of .o files' : self.objs[f] ? 'an object file: machine code' : 'a compiled program — run it with ./' + f) + ', not text)', 'dim'); return; }
      if (files[f] == null) { self.writeln('cat: ' + f + ': No such file or directory', 'err'); bad = 1; return; }
      var t = files[f];
      self.write(e ? catE(t) : t);
      if (t && !/\n$/.test(t)) self.write('\n');
    });
    this.status = bad;
  };
  T.touch = function (a) {
    var self = this;
    a.forEach(function (f) {
      if (self.ide.files()[f] != null) { self.ide.mtime[f] = self.stamp(); return; }
      if (self.objs[f]) { self.objs[f].at = self.stamp(); return; }
      var err = self.ide.addFile(f, '');
      if (err) self.writeln('touch: cannot touch \'' + f + '\': ' + err, 'err');
    });
    this.status = 0;
  };
  T.rm = function (a) {
    var self = this, bad = 0, force = a.some(function (x) { return /^-\w*f/.test(x); });
    a.filter(function (x) { return x[0] !== '-'; }).forEach(function (f) {
      if (self.bins[f]) delete self.bins[f];
      else if (self.objs[f]) delete self.objs[f];
      else if (self.libs[f]) delete self.libs[f];
      else if (f === self.file()) { self.writeln('rm: refusing to delete ' + f + ' here — it is the main file of this exercise', 'err'); bad = 1; }
      else if (self.ide.files()[f] != null) self.ide.removeFile(f);
      else if (!force) { self.writeln('rm: cannot remove \'' + f + '\': No such file or directory', 'err'); bad = 1; }
    });
    this.status = bad;
  };

  // ---- cc: compile (-c → .o) and link, with gcc-style messages ----
  T.where = function (src, e) {
    var lines = src.split('\n'), ln = e.line || 1, col = 1;
    if (e.pos != null) { var before = src.slice(0, e.pos), nl = before.lastIndexOf('\n'); col = e.pos - nl; ln = before.split('\n').length; }
    return { line: ln, col: col, text: lines[ln - 1] || '', len: e.end != null && e.pos != null ? Math.max(1, Math.min(e.end - e.pos, 60)) : 1 };
  };
  T.diag = function (file, files, e, kind) {
    file = e.file || file;
    var src = files[file] || '', w = this.where(src, e);
    this.write(file + ':' + w.line + ':' + w.col + ': ', 'bold');
    this.write(kind + ': ', kind === 'warning' ? 'warn' : 'err');
    this.writeln(e.message, 'bold');
    var g = String(w.line).padStart(5) + ' | ';
    this.writeln(g + w.text.replace(/\t/g, '    '));
    this.writeln(' '.repeat(g.length - 2) + '| ' + ' '.repeat(Math.max(0, w.col - 1)) + '^' + '~'.repeat(w.len - 1), kind === 'warning' ? 'warn' : 'err');
    if (e.hint) this.writeln('  shifrabot hint: ' + e.hint, 'note');
  };
  T.linkErrors = function (errs) {
    var self = this;
    errs.forEach(function (e) {
      if (/undefined reference to `main'/.test(e.message)) self.writeln('/usr/bin/ld: /usr/lib/x86_64-linux-gnu/Scrt1.o: in function `_start\':', 'dim');
      self.writeln('/usr/bin/ld: ' + (e.obj && !/crt1/.test(e.obj) ? e.obj + ': ' : '') + e.message, 'err');
    });
    this.writeln('collect2: error: ld returned 1 exit status', 'err');
    if (errs[0] && errs[0].hint) this.writeln('  shifrabot hint: ' + errs[0].hint, 'note');
  };
  T.cc = function (prog, a) {
    var self = this, out = null, srcs = [], objs = [], flags = [], bad = [], compileOnly = false, files = this.ide.files();
    for (var i = 0; i < a.length; i++) {
      var x = a[i];
      if (x === '-o') { out = a[++i]; if (!out) { this.writeln(prog + ': error: missing filename after \'-o\'', 'err'); this.status = 1; return; } continue; }
      if (/^-o./.test(x)) { out = x.slice(2); continue; }
      if (x === '-c') { compileOnly = true; continue; }
      if (/^-I/.test(x)) { if (x === '-I') i++; continue; }
      if (/^-L/.test(x)) { if (x === '-L') i++; continue; }
      if (/^-l/.test(x)) { var ln = 'lib' + x.slice(2) + '.a'; if (this.libs[ln]) objs.push(ln); else if (x !== '-lm') { this.writeln('/usr/bin/ld: cannot find ' + x + ': No such file or directory', 'err'); this.writeln('collect2: error: ld returned 1 exit status', 'err'); this.status = 1; return; } continue; }
      if (x[0] === '-') { if (FLAGS_OK.test(x)) flags.push(x); else bad.push(x); continue; }
      if (/\.o$/.test(x) || /\.a$/.test(x)) objs.push(x); else srcs.push(x);
    }
    if (bad.length) { bad.forEach(function (f) { self.writeln(prog + ': error: unrecognized command-line option \'' + f + '\'', 'err'); }); this.status = 1; return; }
    if (!srcs.length && !objs.length) { this.writeln(prog + ': fatal error: no input files', 'err'); this.writeln('compilation terminated.'); this.status = 1; return; }
    var miss = srcs.filter(function (f) { return files[f] == null; }).concat(objs.filter(function (f) { return !self.objs[f] && !self.libs[f]; }));
    if (miss.length) {
      miss.forEach(function (f) { self.writeln(prog + ': error: ' + f + ': No such file or directory', 'err'); });
      this.status = 1; return;
    }
    var hs = srcs.filter(function (f) { return /\.h$/.test(f); });
    if (hs.length) { this.writeln(prog + ': warning: ' + hs[0] + ' is a header: you don\'t compile headers, you #include them', 'warn'); srcs = srcs.filter(function (f) { return !/\.h$/.test(f); }); }
    var notC = srcs.filter(function (f) { return !/\.c$/.test(f); });
    if (notC.length) { this.writeln('/usr/bin/ld: ' + notC[0] + ': file format not recognized; treating as linker script', 'err'); this.writeln('collect2: error: ld returned 1 exit status', 'err'); this.status = 1; return; }
    if (out && /\.(c|h)$/.test(out)) { this.writeln(prog + ': fatal error: input file \'' + out + '\' is the same as output file', 'err'); this.status = 1; return; }
    if (compileOnly && out && srcs.length > 1) { this.writeln(prog + ': fatal error: cannot specify \'-o\' with \'-c\' with multiple files', 'err'); this.status = 1; return; }
    var werror = flags.indexOf('-Werror') >= 0, warned = 0, failed = 0, compiled = [];
    srcs.forEach(function (f) {
      var o = SH.Linker.compileObject(files, f);
      o.errors.forEach(function (e) { self.diag(f, files, e, 'error'); });
      (o.warnings || []).forEach(function (wn) { self.diag(f, files, wn, werror ? 'error' : 'warning'); warned++; });
      if (!o.ok) failed++;
      compiled.push({ name: f, obj: o });
    });
    if (failed) { this.status = 1; return; }
    if (werror && warned) { this.writeln('cc1: all warnings being treated as errors', 'err'); this.status = 1; return; }
    if (compileOnly) {
      compiled.forEach(function (c) {
        var on = out || c.name.replace(/\.c$/, '.o');
        self.objs[on] = { obj: c.obj, files: JSON.parse(JSON.stringify(files)), src: c.name, at: self.stamp() };
      });
      this.status = 0; return;
    }
    // link: what we just compiled + .o files + libraries (only the members that are needed, like ld)
    var recs = compiled.map(function (c) { return { obj: c.obj, files: files, src: c.name }; });
    objs.forEach(function (n) {
      if (self.objs[n]) recs.push(self.objs[n]);
      else { var L = self.libs[n]; Object.keys(L.objs).forEach(function (m) { recs.push(Object.assign({ lib: n }, L.objs[m])); }); }
    });
    var defined = {}, needed = {};
    recs.forEach(function (r) { if (!r.lib) { r.obj.symbols.funcs.concat(r.obj.symbols.vars).forEach(function (s) { if (!s.isStatic) defined[s.name] = 1; }); r.obj.symbols.undef.concat(r.obj.symbols.externs).forEach(function (n) { needed[n] = 1; }); } });
    var changed = true;
    while (changed) {
      changed = false;
      recs.forEach(function (r) {
        if (!r.lib || r.used) return;
        var gives = r.obj.symbols.funcs.concat(r.obj.symbols.vars).filter(function (s) { return !s.isStatic; }).map(function (s) { return s.name; });
        if (gives.some(function (g) { return needed[g] && !defined[g]; })) {
          r.used = true; changed = true;
          gives.forEach(function (g) { defined[g] = 1; });
          r.obj.symbols.undef.concat(r.obj.symbols.externs).forEach(function (n) { needed[n] = 1; });
        }
      });
    }
    recs = recs.filter(function (r) { return !r.lib || r.used; });
    var linkFiles = {}, names = [];
    recs.forEach(function (r) {
      for (var k in r.files) if (!/\.c$/.test(k) || k === r.src) linkFiles[k] = r.files[k];
      if (names.indexOf(r.src) < 0) names.push(r.src);
      linkFiles[r.src] = r.files[r.src];
    });
    var L = SH.Linker.link(linkFiles, names, recs.map(function (r) { return r.obj; }));
    if (!L.ok) {
      if (L.stage === 'link' && L.errors[0] && L.errors[0].kind === 'link') this.linkErrors(L.errors);
      else L.errors.forEach(function (e) { self.diag(names[0], linkFiles, e, 'error'); });
      this.status = 1; return;
    }
    out = out || 'a.out';
    this.bins[out] = { program: L.program, files: linkFiles, srcs: names, at: this.stamp(), byMake: !!this.inMake };
    this.status = 0;
    if (!werror && !warned && flags.indexOf('-Wall') < 0 && !this.inMake) this.writeln('  (tip: always compile with -Wall -Wextra -Werror)', 'dim');
  };
  // ar rcs libft.a a.o b.o — a library: a bag of .o files the linker picks from
  T.ar = function (a) {
    var self = this, mode = a[0] || '', lib = a[1], members = a.slice(2);
    if (!/^-?[rcsuvt]+$/.test(mode) || !lib) { this.writeln('usage: ar rcs libNAME.a file1.o file2.o …   ·   ar t libNAME.a', 'err'); this.status = 1; return; }
    if (/t/.test(mode)) {
      if (!this.libs[lib]) { this.writeln('ar: \'' + lib + '\': No such file', 'err'); this.status = 1; return; }
      Object.keys(this.libs[lib].objs).forEach(function (m) { self.writeln(m); }); this.status = 0; return;
    }
    var miss = members.filter(function (m) { return !self.objs[m]; });
    if (miss.length) { this.writeln('ar: ' + miss[0] + ': No such file or directory', 'err'); this.status = 1; return; }
    var L = this.libs[lib] || { objs: {} };
    members.forEach(function (m) { L.objs[m] = self.objs[m]; });
    L.at = this.stamp();
    this.libs[lib] = L;
    this.status = 0;
  };

  // ---- make: a real Makefile (variables, $(SRCS:.c=.o), $@ $< $^, %.o: %.c, .PHONY, @ and -) ----
  T.make = function (a) {
    var self = this, files = this.ide.files(), mf = files.Makefile != null ? 'Makefile' : files.makefile != null ? 'makefile' : files.GNUmakefile != null ? 'GNUmakefile' : null;
    var goals = a.filter(function (x) { return x[0] !== '-' && x.indexOf('=') < 0; });
    if (!mf) { this.writeln('make: *** No ' + (goals.length ? 'rule to make target \'' + goals[0] + '\'' : 'targets specified and no makefile found') + '.  Stop.', 'err'); this.status = 2; return; }
    var M;
    try { M = parseMake(files[mf], mf); } catch (e) { this.writeln(e.message, 'err'); if (e.hint) this.writeln('  shifrabot hint: ' + e.hint, 'note'); this.status = 2; return; }
    a.filter(function (x) { return /^\w+=/.test(x); }).forEach(function (x) { var i = x.indexOf('='); M.vars[x.slice(0, i)] = { v: x.slice(i + 1), simple: true }; });
    if (!goals.length) goals = M.first ? [M.first] : [];
    if (!goals.length) { this.writeln('make: *** No targets.  Stop.', 'err'); this.status = 2; return; }
    var ran = false, visiting = {}, built = {}, self2 = this;
    function V(s, autos) { return mkExpand(s, M.vars, autos || {}, self2.names()); }
    M.phony = V(M.phony.join(' ')).split(/\s+/).filter(Boolean);
    function ruleFor(t) {
      var deps = [], rec = null, line = 0;
      M.rules.forEach(function (r) {
        if (V(r.targets.join(' ')).split(/\s+/).indexOf(t) < 0) return;
        deps = deps.concat(V(r.deps).split(/\s+/).filter(Boolean));
        if (r.recipes.length) { rec = r.recipes; line = r.line; }
      });
      if (deps.length || rec) return { deps: deps, recipes: rec || [], line: line };
      var pats = M.patterns.concat([{ t: '%.o', d: '%.c', recipes: [{ text: '$(CC) $(CFLAGS) -c -o $@ $<', line: 0 }], builtin: true }]);
      for (var i = 0; i < pats.length; i++) {
        var p = pats[i], pre = p.t.split('%')[0], suf = p.t.split('%')[1];
        if (t.length > pre.length + suf.length && t.indexOf(pre) === 0 && t.slice(t.length - suf.length) === suf) {
          var stem = t.slice(pre.length, t.length - suf.length), d = V(p.d).replace(/%/g, stem);
          if (d.split(/\s+/).filter(Boolean).every(function (x) { return self2.exists(x) || M.rules.some(function (r) { return V(r.targets.join(' ')).split(/\s+/).indexOf(x) >= 0; }); }))
            return { deps: d.split(/\s+/).filter(Boolean), recipes: p.recipes, line: p.line || 0, pattern: true };
        }
      }
      return null;
    }
    function need(t, parent) {
      if (built[t]) return self2.mtime(t);
      if (visiting[t]) { self2.writeln('make: Circular ' + parent + ' <- ' + t + ' dependency dropped.', 'warn'); return 0; }
      var r = ruleFor(t), phony = M.phony.indexOf(t) >= 0;
      if (!r) {
        if (self2.exists(t)) return self2.mtime(t);
        throw { message: 'make: *** No rule to make target \'' + t + '\'' + (parent ? ', needed by \'' + parent + '\'' : '') + '.  Stop.' };
      }
      visiting[t] = true;
      var newest = 0;
      r.deps.forEach(function (d) { newest = Math.max(newest, need(d, t)); });
      visiting[t] = false;
      var mine = phony ? 0 : self2.mtime(t);
      if (phony || !self2.exists(t) || newest > mine) {
        var autos = { '@': t, '<': r.deps[0] || '', '^': r.deps.filter(function (d, i, l) { return l.indexOf(d) === i; }).join(' '), '*': '' };
        r.recipes.forEach(function (rc) {
          var cmd = V(rc.text, autos).trim(), silent = false, ignore = false;
          while (/^[@-]/.test(cmd)) { if (cmd[0] === '@') silent = true; else ignore = true; cmd = cmd.slice(1).trim(); }
          if (!cmd) return;
          if (!silent) self2.writeln(cmd, 'cmd');
          ran = true;
          var parts = cmd.split(/\s*(?:&&|;)\s*/).filter(Boolean), st = 0;
          for (var k = 0; k < parts.length && !st; k++) {
            if (/^\.\//.test(parts[k]) || /^valgrind\b/.test(parts[k])) { self2.writeln('make: running programs from a Makefile isn\'t available here — run it yourself: ' + parts[k], 'warn'); continue; }
            self2.inMake = true;
            var res = /^(\$\(MAKE\)|make)\b/.test(parts[k]) ? (self2.make(words(parts[k].replace(/^\$\(MAKE\)/, 'make')).slice(1)), null) : self2.one(parts[k]);
            self2.inMake = false;
            if (res === 'async') self2.ide.stop(true);
            st = self2.status;
          }
          if (st && !ignore) throw { message: 'make: *** [' + mf + ':' + (rc.line || '?') + ': ' + t + '] Error ' + st };
          if (st && ignore) self2.writeln('make: [' + mf + ':' + rc.line + ': ' + t + '] Error ' + st + ' (ignored)', 'dim');
        });
        if (!phony && !self2.exists(t) && r.recipes.length) { /* a rule that doesn't create its target: fine, like make */ }
      }
      built[t] = true;
      return phony ? Date.now() : Math.max(self2.mtime(t), newest);
    }
    try {
      goals.forEach(function (g) {
        ran = false;
        need(g, null);
        if (!ran) self.writeln(M.phony.indexOf(g) >= 0 || !self.exists(g) ? 'make: Nothing to be done for \'' + g + '\'.' : 'make: \'' + g + '\' is up to date.', 'dim');
      });
      this.status = 0;
    } catch (e) { if (e.message) this.writeln(e.message, 'err'); this.status = 2; }
    this.inMake = false;
  };

  // ---- running a program ----
  T.launch = function (w, how) {
    var path = w[0], name = path ? path.replace(/^\.\//, '') : '';
    if (!path) { this.writeln('valgrind: no program specified', 'err'); this.status = 1; return; }
    if (path.indexOf('/') < 0 && how.valgrind) { this.writeln('valgrind: ' + path + ': command not found — write ./' + path, 'err'); this.status = 127; return; }
    var bin = this.bins[name];
    if (!bin) {
      if (name === this.file()) this.writeln('shifrabot: ' + path + ': Permission denied — compile it first: cc ' + this.file(), 'err');
      else this.writeln('shifrabot: ' + path + ': No such file or directory' + (Object.keys(this.bins).length ? '' : ' — nothing is compiled yet: cc ' + this.file()), 'err');
      this.status = /\.c$/.test(name) ? 126 : 127; return;
    }
    if (this.ide.active()) { this.writeln('shifrabot: a program is already running — Ctrl+C or ■ Stop first', 'err'); this.status = 1; return; }
    var cur = this.ide.files(), stale = Object.keys(bin.files).some(function (f) { return cur[f] !== bin.files[f]; });
    if (stale) this.writeln('(note: your files changed since you compiled ' + name + ' — this runs the OLD version. Recompile it' + (cur.Makefile != null || cur.makefile != null ? ' (make)' : ': cc ' + bin.srcs.join(' ') + (name !== 'a.out' ? ' -o ' + name : '')) + ')', 'note');
    var self = this;
    this.how = how; this.argv0 = path; this.pipeBuf = '';
    if (how.valgrind) ['Memcheck, a memory error detector', 'Command: ' + w.join(' '), ''].forEach(function (l) { self.writeln('==2187== ' + l, 'dim'); });
    this.busy = { name: name };
    this.prompt();
    this.keyHandler = function (e) { self.onBusyKey(e); };
    document.addEventListener('keydown', this.keyHandler, true);
    this.ide.run({ program: bin.program, files: bin.files, multi: true, stale: stale, src: bin.files[bin.srcs[0]], args: w.slice(1), term: this, argv0: path, byMake: bin.byMake, name: name });
    return 'async';
  };
  // output from the running program
  T.out = function (text, stderr) {
    if (this.how && this.how.pipe === 'cat-e' && !stderr) text = catE(text);
    this.write(text, stderr ? 'err' : 'out');
  };
  T.note = function (text) { this.writeln('\n' + text, 'note'); };
  // the program ended: code = exit status (or null + e for a crash)
  T.exit = function (code, e, vm) {
    var self = this, how = this.how || {};
    if (this.keyHandler) { document.removeEventListener('keydown', this.keyHandler, true); this.keyHandler = null; }
    var printed = this.scr.textContent.length > 0 && !this.atLineStart();
    if (e && e.stopped) { code = 130; }
    else if (e) {
      var m = e.message || '', crash = 'Segmentation fault (core dumped)', st = 139;
      if (/division by zero|divide by zero|divid/i.test(m)) { crash = 'Floating point exception (core dumped)'; st = 136; }
      else if (/Double free/.test(m)) { crash = 'free(): double free detected in tcache 2\nAborted (core dumped)'; st = 134; }
      else if (/free\(|exact address/.test(m)) { crash = 'free(): invalid pointer\nAborted (core dumped)'; st = 134; }
      else if (/recursion|stack/i.test(m)) crash = 'Segmentation fault (core dumped)   ← stack overflow';
      if (printed) this.write('\n');
      if (how.valgrind) {
        var kind = /Use after free/.test(m) ? 'Invalid read/write of a freed block' : /Heap buffer overflow/.test(m) ? 'Invalid write after the end of a block' : /NULL/.test(m) ? 'Invalid access at address 0x0 (NULL)' : 'Invalid memory access';
        this.writeln('==2187== ' + kind, 'err');
        this.writeln('==2187==    at ' + (e.file || (this.bins[this.busy.name] || { srcs: ['?'] }).srcs[0]) + ':' + (e.line || '?'), 'err');
      }
      this.writeln(crash, 'err');
      this.writeln('  ↳ shifrabot: ' + (e.file ? e.file + ':' : 'line ') + (e.line || '?') + ': ' + m, 'note');
      code = st;
    }
    if (how.valgrind && vm && vm.heap && !(e && e.stopped)) {
      var H = vm.heap, live = vm.leaks(), lb = live.reduce(function (s, b) { return s + b.size; }, 0), prog = (this.bins[this.busy.name] || {}).program;
      if (printed && !e) this.write('\n');
      this.writeln('==2187== ', 'dim');
      this.writeln('==2187== HEAP SUMMARY:', 'dim');
      this.writeln('==2187==     in use at exit: ' + lb + ' bytes in ' + live.length + ' blocks', live.length ? 'warn' : 'dim');
      this.writeln('==2187==   total heap usage: ' + H.n + ' allocs, ' + H.frees + ' frees, ' + H.bytes + ' bytes allocated', 'dim');
      this.writeln('==2187== ', 'dim');
      if (!live.length) this.writeln('==2187== All heap blocks were freed -- no leaks are possible', 'ok');
      else {
        live.slice(0, 8).forEach(function (b) { var w = SH.Linker.where(prog, b.pos); self.writeln('==2187== ' + b.size + ' bytes in 1 blocks are definitely lost — malloc at ' + (w ? w.file + ':' + w.line : 'line ' + b.line), 'err'); });
        this.writeln('==2187== LEAK SUMMARY:', 'dim');
        this.writeln('==2187==    definitely lost: ' + lb + ' bytes in ' + live.length + ' blocks', 'err');
      }
      this.writeln('==2187== ', 'dim');
      this.writeln('==2187== ERROR SUMMARY: ' + (e ? 1 : 0) + ' errors from ' + (e ? 1 : 0) + ' contexts', e ? 'err' : 'dim');
    } else if (printed && !e) this.write('%\n', 'inv');           // like zsh: the output didn't end with \n
    this.status = code == null ? 0 : code;
    this.busy = null; this.how = null;
    this.prompt();
    var q = this.queue;
    if (q && this.status === 0) this.next(); else this.queue = null;
    this.focus();
  };

  // a terminal without a screen, for the Grader: files is shared and changed in place
  Terminal.headless = function (files) {
    var t = Object.create(T), mt = {};
    t.ide = {
      files: function () { return files; }, mtime: mt, fileMtime: function (n) { return mt[n] || 1; },
      addFile: function (n, x) { files[n] = x || ''; mt[n] = Date.now(); return ''; },
      removeFile: function (n) { delete files[n]; return true; }, stop: function () {}, run: function () {}
    };
    t.opts = {}; t.bins = {}; t.objs = {}; t.libs = {}; t.lastStamp = 0; t.status = 0; t.hist = []; t.text = '';
    t.write = function (x) { this.text += x; };
    t.clear = function () {};
    t.run = function (cmd) { this.text = ''; this.status = 0; this.one(cmd); return { status: this.status, out: this.text }; };
    return t;
  };
  SH.Terminal = Terminal;
})();
