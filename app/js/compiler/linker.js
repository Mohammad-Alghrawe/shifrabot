// ShifraBot — programs made of several files.
// Like a real toolchain, in two steps:
//   1. compile every .c file ALONE (an "object"): its #include "x.h" lines are replaced by the header's text,
//      #ifndef guards work, and functions / extern variables from other files are left open.
//   2. link: every open name must be defined in exactly one file, and there must be one main().
//      Errors are the real linker's: undefined reference to `x', multiple definition of `x'.
// The program that runs is one "unity" text: the .c files one after the other, each header only once.
// A position map turns every position back into file:line:col — for messages, the editor and the terminal.
(function () {
  'use strict';
  var SH = window.ShifraBot, C = SH.C;
  var SYSTEM = { 'unistd.h': 1, 'stdio.h': 1, 'stdint.h': 1, 'stdbool.h': 1, 'string.h': 1, 'stdlib.h': 1, 'stddef.h': 1, 'shifrabot.h': 1, 'shifra.h': 1, 'math.h': 1, 'ctype.h': 1, 'limits.h': 1 };
  var INC = /^[ \t]*#[ \t]*include[ \t]*"([^"\n]+)"[^\n]*$/gm;

  function lineCol(text, pos) {
    var before = text.slice(0, pos), nl = before.lastIndexOf('\n');
    return { line: before.split('\n').length, col: pos - nl };
  }
  function cFiles(files) { return Object.keys(files).filter(function (f) { return /\.c$/.test(f); }); }
  // more than one .c, or a header of our own → the multi-file path
  function isMulti(files) {
    var cs = cFiles(files);
    if (cs.length > 1) return true;
    return cs.some(function (f) { INC.lastIndex = 0; var m; while ((m = INC.exec(files[f]))) if (!SYSTEM[m[1]]) return true; return false; });
  }
  function LinkErr(msg, extra) { var e = { message: msg, kind: 'link', shifra: true }; for (var k in extra || {}) e[k] = extra[k]; return e; }

  // the text of one file with its own headers pasted in. once: a set shared by the whole unity build
  function expand(files, name, once) {
    var out = { text: '', segs: [] }, stack = [];
    function emit(file, from, to) {
      if (to <= from) return;
      out.segs.push({ u: out.text.length, len: to - from, file: file, f: from });
      out.text += files[file].slice(from, to);
    }
    function go(file) {
      var text = files[file], last = 0, m;
      stack.push(file);
      var re = new RegExp(INC.source, 'gm');
      while ((m = re.exec(text))) {
        var h = m[1];
        if (SYSTEM[h]) continue;
        emit(file, last, m.index);
        last = m.index + m[0].length;
        if (files[h] == null) {
          var lc = lineCol(text, m.index);
          throw { shifra: true, file: file, line: lc.line, col: m[0].indexOf('"') + 2, pos: m.index + m[0].indexOf('"'), end: m.index + m[0].length, message: h + ': No such file or directory', fatal: true,
            hint: 'Create ' + h + ' (the + tab above the editor), or check the name: it must match exactly.' };
        }
        if (stack.indexOf(h) >= 0 || (once && once[h])) { out.text += '/* ' + h + ' */'; continue; }
        if (once) once[h] = true;
        go(h);
      }
      emit(file, last, text.length);
      stack.pop();
    }
    go(name);
    return out;
  }
  function mapPos(segs, pos) {
    for (var i = segs.length - 1; i >= 0; i--) { var s = segs[i]; if (pos >= s.u && pos <= s.u + s.len) return { file: s.file, pos: s.f + (pos - s.u) }; }
    return null;
  }
  // an error/warning of the unity or object text → the same, in its own file
  function mapErr(e, segs, files) {
    var o = {}; for (var k in e) o[k] = e[k];
    o.message = e.message; o.hint = e.hint; o.line = e.line; o.col = e.col; o.pos = e.pos; o.end = e.end; o.shifra = true;
    if (e.pos == null) return o;
    var m = mapPos(segs, e.pos);
    if (!m) return o;
    var lc = lineCol(files[m.file], m.pos);
    o.file = m.file; o.pos = m.pos; o.line = lc.line; o.col = lc.col;
    if (e.end != null) { var me = mapPos(segs, e.end); o.end = me && me.file === m.file ? me.pos : m.pos + 1; }
    return o;
  }

  // step 1: one file alone → { file, ok, errors, warnings, symbols }
  function compileObject(files, name) {
    var tu;
    try { tu = expand(files, name, null); } catch (e) { if (!e.shifra) throw e; return { file: name, ok: false, errors: [e], warnings: [] }; }
    var res = C.compile(tu.text, { object: true });
    return {
      file: name, ok: res.ok, symbols: res.symbols,
      errors: res.errors.map(function (e) { return mapErr(e, tu.segs, files); }),
      warnings: res.warnings.map(function (w) { return mapErr(w, tu.segs, files); })
    };
  }

  // step 2: objects → a program. names: the .c files, in order (objs may be given, e.g. from .o files)
  function link(files, names, objs) {
    objs = objs || names.map(function (n) { return compileObject(files, n); });
    var warnings = [];
    objs.forEach(function (o) { warnings = warnings.concat(o.warnings || []); });
    var bad = objs.filter(function (o) { return !o.ok; });
    if (bad.length) return { ok: false, stage: 'compile', errors: [].concat.apply([], bad.map(function (o) { return o.errors; })), warnings: warnings };
    var defs = {}, errors = [], statics = {};
    function obj(f) { return f.replace(/\.c$/, '.o'); }
    objs.forEach(function (o) {
      o.symbols.funcs.concat(o.symbols.vars).forEach(function (s) {
        if (s.isStatic) { (statics[s.name] = statics[s.name] || []).push(o.file); return; }
        if (defs[s.name]) errors.push(LinkErr('multiple definition of `' + s.name + "'; first defined in " + obj(defs[s.name].file), { obj: obj(o.file), file: o.file, line: s.line,
          hint: "Two files both define '" + s.name + "'. A header should only DECLARE it (a prototype, or extern for a variable); exactly one .c file defines it." }));
        else defs[s.name] = { file: o.file, line: s.line };
      });
    });
    var seen = {};
    objs.forEach(function (o) {
      o.symbols.undef.concat(o.symbols.externs).forEach(function (n) {
        if (defs[n] || seen[o.file + n]) return;
        seen[o.file + n] = 1;
        errors.push(LinkErr('undefined reference to `' + n + "'", { obj: obj(o.file), file: o.file,
          hint: "'" + n + "' is declared, so the compiler was happy — but no file defines it. Write it, or add its .c file to the build." }));
      });
    });
    if (!defs.main) errors.push(LinkErr("undefined reference to `main'", { obj: 'crt1.o', hint: 'A program needs exactly one main(). (A function exercise has none — the Grader adds it.)' }));
    for (var n in statics) if (statics[n].length > 1 || defs[n])
      errors.push(LinkErr("ShifraBot can't link two files that both use the name '" + n + "' (static in " + statics[n].join(', ') + '). Rename one of them.', { file: statics[n][0] }));
    if (errors.length) return { ok: false, stage: 'link', errors: errors, warnings: warnings };
    // the program: every .c file once, every header once; a file's own #defines end with it
    var once = {}, text = '', segs = [];
    names.forEach(function (nm) {
      var u = expand(files, nm, once), base = text.length;
      u.segs.forEach(function (s) { segs.push({ u: s.u + base, len: s.len, file: s.file, f: s.f }); });
      text += u.text + '\n';
      var re = /^[ \t]*#[ \t]*define[ \t]+(\w+)/gm, m;
      while ((m = re.exec(files[nm]))) text += '#undef ' + m[1] + '\n';
    });
    var res = C.compile(text);
    if (!res.ok) return { ok: false, stage: 'link', errors: res.errors.map(function (e) { return mapErr(e, segs, files); }), warnings: warnings };
    res.program.segs = segs; res.program.files = files;
    return { ok: true, program: res.program, segs: segs, warnings: warnings, defs: defs };
  }

  // all the .c files of a workspace (the main file first), compiled and linked
  function build(files, mainName) {
    var names = cFiles(files).sort(function (a, b) { return a === mainName ? -1 : b === mainName ? 1 : a < b ? -1 : 1; });
    if (!names.length) return { ok: false, stage: 'link', errors: [LinkErr('no .c file to compile')], warnings: [] };
    return link(files, names);
  }
  // position in a linked program → { file, pos, line, col }
  function where(program, pos) {
    if (!program || !program.segs || pos == null) return null;
    var m = mapPos(program.segs, pos);
    if (!m) return null;
    var lc = lineCol(program.files[m.file], m.pos);
    return { file: m.file, pos: m.pos, line: lc.line, col: lc.col };
  }

  SH.Linker = { isMulti: isMulti, expand: expand, compileObject: compileObject, link: link, build: build, where: where, mapErr: mapErr, cFiles: cFiles, SYSTEM: SYSTEM };
})();
