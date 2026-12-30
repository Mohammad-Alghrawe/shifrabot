// ShifraBot — make: reads a Makefile (a useful subset of GNU make) for the terminal and the course checks.
//   SH.Make.parse(text, 'Makefile') → { vars, rules: [{targets, deps, recipes:[{text, line}], line}], patterns, phony, first }
//                                      throws { message: 'Makefile:N: *** missing separator.  Stop.', hint }
//   SH.Make.expand(str, vars, autos, fileNames) → the text with $(VAR), $(VAR:.c=.o), $(wildcard …), $(patsubst …), $@ $< $^ expanded
(function () {
  'use strict';
  var SH = window.ShifraBot = window.ShifraBot || {};

  // ---- Makefile parsing and $(…) expansion ----
  var MK_DEFAULTS = { CC: 'cc', RM: 'rm -f', AR: 'ar', MAKE: 'make', CFLAGS: '' };
  function parseMake(text, mf) {
    var raw = text.replace(/\\\n[ \t]*/g, ' ').split('\n'), M = { vars: {}, rules: [], patterns: [], phony: [], first: null }, cur = null;
    raw.forEach(function (line, i) {
      var n = i + 1;
      if (/^\t/.test(line)) {
        if (!cur) { if (line.trim()) throw { message: mf + ':' + n + ': *** recipe commences before first target.  Stop.' }; return; }
        if (line.trim()) cur.recipes.push({ text: line.slice(1), line: n });
        return;
      }
      var l = line.replace(/(^|[^\\])#.*$/, '$1').replace(/\s+$/, '');
      if (!l.trim()) return;
      var asg = /^\s*([A-Za-z_][\w.]*)\s*(\?=|:=|::=|\+=|=)\s*(.*)$/.exec(l);
      if (asg && !/^[^=]*:[^=]/.test(l.slice(0, l.indexOf(asg[2])))) {
        var nm = asg[1], op = asg[2], v = asg[3];
        if (op === '?=') { if (!M.vars[nm]) M.vars[nm] = { v: v }; }
        else if (op === '+=') M.vars[nm] = { v: (M.vars[nm] ? (M.vars[nm].simple ? M.vars[nm].v : M.vars[nm].v) + ' ' : '') + v, simple: M.vars[nm] && M.vars[nm].simple };
        else if (op === ':=' || op === '::=') M.vars[nm] = { v: mkExpand(v, M.vars, {}, []), simple: true };
        else M.vars[nm] = { v: v };
        cur = null; return;
      }
      if (/^ +\S/.test(line) && cur) throw { message: mf + ':' + n + ': *** missing separator (did you mean TAB instead of ' + /^ +/.exec(line)[0].length + ' spaces?).  Stop.',
        hint: 'Every command line of a rule must start with a real TAB character. In this editor, the Tab key in a Makefile inserts a real tab.' };
      var rm = /^([^:=]+?)\s*::?\s*([^=].*|)$/.exec(l);
      if (!rm) throw { message: mf + ':' + n + ': *** missing separator.  Stop.', hint: 'A line is a variable (NAME = value), a rule (target: dependencies) or a TAB-indented command.' };
      var targets = rm[1].trim().split(/\s+/), deps = rm[2] || '', inline = null;
      if (deps.indexOf(';') >= 0) { inline = deps.slice(deps.indexOf(';') + 1); deps = deps.slice(0, deps.indexOf(';')); }
      if (targets[0] === '.PHONY') { M.phony = M.phony.concat(deps.trim().split(/\s+/).filter(Boolean)); cur = null; return; }
      if (targets.some(function (t) { return t.indexOf('%') >= 0; })) {
        cur = { t: targets[0], d: deps.trim(), recipes: [], line: n };
        M.patterns.push(cur);
      } else {
        cur = { targets: targets, deps: deps, recipes: [], line: n };
        M.rules.push(cur);
        if (!M.first && targets[0][0] !== '.') M.first = targets[0];
      }
      if (inline && inline.trim()) cur.recipes.push({ text: inline.trim(), line: n });
    });
    return M;
  }
  function glob(pat, names) {
    var re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    return names.filter(function (n) { return re.test(n); }).sort().join(' ');
  }
  function mkExpand(str, vars, autos, names, depth) {
    depth = depth || 0;
    if (depth > 40) return '';
    var out = '', i = 0;
    while (i < str.length) {
      var c = str[i];
      if (c !== '$') { out += c; i++; continue; }
      var n = str[i + 1];
      if (n === '$') { out += '$'; i += 2; continue; }
      if (n === '(' || n === '{') {
        var close = n === '(' ? ')' : '}', d = 1, j = i + 2;
        while (j < str.length && d) { if (str[j] === n) d++; else if (str[j] === close) d--; j++; }
        var inner = mkExpand(str.slice(i + 2, j - 1), vars, autos, names, depth + 1);
        i = j;
        var fm = /^(\w+)\s+([\s\S]*)$/.exec(inner);
        if (fm && fm[1] === 'wildcard') { out += fm[2].trim().split(/\s+/).map(function (p) { return glob(p, names); }).join(' ').trim(); continue; }
        if (fm && fm[1] === 'patsubst') {
          var pa = fm[2].split(','), from = (pa[0] || '').trim(), to = (pa[1] || '').trim(), list = (pa.slice(2).join(',') || '').trim().split(/\s+/);
          // like GNU make: only the first % of the replacement stands for the stem, and the stem is plain text ($& is not special)
          var fp = from.split('%'), pct = to.indexOf('%');
          var put = function (stem) { return pct < 0 ? to : to.slice(0, pct) + stem + to.slice(pct + 1); };
          out += list.map(function (w) { return w.indexOf(fp[0]) === 0 && w.slice(w.length - (fp[1] || '').length) === (fp[1] || '') && w.length >= fp[0].length + (fp[1] || '').length ? put(w.slice(fp[0].length, w.length - (fp[1] || '').length)) : w; }).join(' ');
          continue;
        }
        if (fm && (fm[1] === 'addprefix' || fm[1] === 'addsuffix')) { var ap = fm[2].split(','), x = ap[0].trim(); out += ap.slice(1).join(',').trim().split(/\s+/).filter(Boolean).map(function (w) { return fm[1] === 'addprefix' ? x + w : w + x; }).join(' '); continue; }
        if (fm && fm[1] === 'shell') { out += ''; continue; }
        var sr = /^([\w.]+):([^=]*)=([\s\S]*)$/.exec(inner);
        if (sr) {
          var val = mkExpand(vars[sr[1]] ? vars[sr[1]].v : MK_DEFAULTS[sr[1]] || '', vars, autos, names, depth + 1);
          out += val.split(/\s+/).filter(Boolean).map(function (w) { return sr[2] && w.slice(w.length - sr[2].length) === sr[2] ? w.slice(0, w.length - sr[2].length) + sr[3] : w; }).join(' ');
          continue;
        }
        if (inner.length === 1 && autos[inner] != null) { out += autos[inner]; continue; }
        out += vars[inner] ? (vars[inner].simple ? vars[inner].v : mkExpand(vars[inner].v, vars, autos, names, depth + 1)) : (MK_DEFAULTS[inner] != null ? MK_DEFAULTS[inner] : '');
        continue;
      }
      if (n && autos[n] != null) { out += autos[n]; i += 2; continue; }
      if (n && /\w/.test(n)) { out += vars[n] ? mkExpand(vars[n].v, vars, autos, names, depth + 1) : ''; i += 2; continue; }
      out += c; i++;
    }
    return out;
  }

  SH.Make = { parse: parseMake, expand: mkExpand, DEFAULTS: MK_DEFAULTS };
})();
