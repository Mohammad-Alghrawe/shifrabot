// ShifraBot — code editor: a <textarea> on top of a highlighted <pre>, with line numbers,
// breakpoints (click a line number), the current line while stepping, and error marks.
(function () {
  'use strict';
  var LH = 20, PAD = 8, PADX = 12;   // line height and padding in px (must match app.css)

  var KW = /^(if|else|while|for|do|switch|case|default|break|continue|return|sizeof|typedef|struct|enum|const|static|goto|union|extern|volatile|register|inline|auto)$/;
  var TY = /^(void|char|short|int|long|float|double|signed|unsigned|bool|_Bool|uint8_t|int8_t|uint16_t|int16_t|uint32_t|int32_t|size_t|Face)$/;
  var CN = /^(MOOD_\w+|FX_\w+|COLOR_\w+|TOUCH_\w+|NULL|true|false|RAND_MAX)$/;
  var FN = /^(sleep_ms|delay|millis|random|rand|srand|abs|printf|sprintf|snprintf|puts|putchar|strlen|strcpy|strncpy|strcat|strcmp|strncmp|memset|memcpy|blink|face_reset|get_touch|wait_touch|read_battery|read_temp|main)$/;
  var TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?)|('(?:\\.|[^'\\\n])*'?)|(^[ \t]*#[^\n]*)|(\b(?:0[xX][0-9a-fA-F]+|0[bB][01]+|\d+\.?\d*(?:[eE][+-]?\d+)?)[uUlLfF]*\b)|([A-Za-z_]\w*)/gm;

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function highlight(src) {
    var out = '', last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(src))) {
      out += esc(src.slice(last, m.index));
      var t = m[0], cls = null;
      if (m[1]) cls = 'c-com';
      else if (m[2] || m[3]) cls = 'c-str';
      else if (m[4]) cls = 'c-pre';
      else if (m[5]) cls = 'c-num';
      else if (KW.test(t)) cls = 'c-kw';
      else if (TY.test(t)) cls = 'c-ty';
      else if (CN.test(t)) cls = 'c-cn';
      else if (t === 'face') cls = 'c-face';
      else if (FN.test(t)) cls = 'c-fn';
      out += cls ? '<span class="' + cls + '">' + esc(t) + '</span>' : esc(t);
      last = m.index + t.length;
      if (t.length === 0) TOKEN.lastIndex++;
    }
    return out + esc(src.slice(last));
  }

  function Editor(root, opts) {
    var self = this;
    this.root = root; this.opts = opts || {};
    this.bps = new Set();
    this.cur = null; this.errMark = null;
    root.classList.add('ed');
    root.innerHTML = '<div class="ed-inner"><div class="ed-gutter"></div><div class="ed-main"><div class="ed-marks"></div>' +
      '<pre class="ed-hl" aria-hidden="true"></pre><textarea class="ed-ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="C code"></textarea></div></div>';
    this.gutter = root.querySelector('.ed-gutter');
    this.marks = root.querySelector('.ed-marks');
    this.hl = root.querySelector('.ed-hl');
    this.ta = root.querySelector('.ed-ta');
    this.lines = 0;

    this.ta.addEventListener('input', function () { self.refresh(); if (self.opts.onChange) self.opts.onChange(self.ta.value); });
    this.ta.addEventListener('keydown', function (e) { self.key(e); });
    this.gutter.addEventListener('click', function (e) {
      var ln = e.target.closest('.ed-ln');
      if (!ln) return;
      var n = +ln.dataset.n;
      if (self.bps.has(n)) self.bps.delete(n); else self.bps.add(n);
      self.paintGutter();
      if (self.opts.onBreakpoints) self.opts.onBreakpoints(self.bps);
    });
    this.refresh();
  }
  var E = Editor.prototype;

  E.value = function () { return this.ta.value; };
  E.setValue = function (v) { this.ta.value = v; this.ta.scrollTop = 0; this.bps.clear(); this.refresh(); };
  E.setReadOnly = function (b) { this.ta.readOnly = !!b; this.root.classList.toggle('ro', !!b); };
  E.focus = function () { this.ta.focus(); };

  E.refresh = function () {
    var v = this.ta.value;
    this.hl.innerHTML = highlight(v) + '\n ';
    var n = v.split('\n').length;
    if (n !== this.lines) {
      this.lines = n;
      var h = '';
      for (var i = 1; i <= n; i++) h += '<div class="ed-ln" data-n="' + i + '">' + i + '</div>';
      this.gutter.innerHTML = h;
      var self = this;
      this.bps.forEach(function (b) { if (b > n) self.bps.delete(b); });
      this.paintGutter();
    }
    this.cw = this.cw || this.measure();
    this.errMark = null;
    this.paintMarks();
  };
  E.measure = function () {
    var s = document.createElement('span');
    s.textContent = 'MMMMMMMMMM';
    s.style.visibility = 'hidden';
    this.hl.appendChild(s);
    var w = s.getBoundingClientRect().width / 10;
    s.remove();
    return w || 7.8;
  };

  // pos (character index) → {line, col (visual, tabs = 4)}
  E.where = function (pos) {
    var v = this.ta.value, line = 1, start = 0;
    for (var i = 0; i < pos && i < v.length; i++) if (v[i] === '\n') { line++; start = i + 1; }
    var col = 0;
    for (i = start; i < pos; i++) col = v[i] === '\t' ? col + 4 - col % 4 : col + 1;
    return { line: line, col: col };
  };

  E.lineEnd = function (pos) { var i = this.ta.value.indexOf('\n', pos); return i < 0 ? this.ta.value.length : i; };
  // m = {line, pos, end} or null
  E.setCurrent = function (m) { this.cur = m; this.paintMarks(); this.paintGutter(); if (m) this.reveal(m.line); };
  E.setError = function (m) { this.errMark = m; this.paintMarks(); this.paintGutter(); if (m) this.reveal(m.line); };

  E.paintMarks = function () {
    var h = '', self = this;
    function bar(m, cls) {
      if (!m || !m.line) return;
      h += '<div class="ed-bar ' + cls + '" style="top:' + (PAD + (m.line - 1) * LH) + 'px"></div>';
      if (m.pos != null && m.end != null && m.end > m.pos) {
        var a = self.where(m.pos), b = self.where(m.end);
        var lineLen = self.where(self.lineEnd(m.pos)).col;
        var w = Math.max(1, (b.line === a.line ? b.col : lineLen) - a.col) * self.cw;
        h += '<div class="ed-range ' + cls + '" style="top:' + (PAD + (a.line - 1) * LH) + 'px;left:' + (PADX + a.col * self.cw) + 'px;width:' + Math.max(w, self.cw) + 'px"></div>';
      }
    }
    bar(this.cur, 'cur');
    bar(this.errMark, this.errMark && this.errMark.kind === 'warn' ? 'warn' : 'err');
    this.marks.innerHTML = h;
  };
  E.paintGutter = function () {
    var self = this, kids = this.gutter.children;
    for (var i = 0; i < kids.length; i++) {
      var n = i + 1, c = kids[i].classList;
      c.toggle('bp', self.bps.has(n));
      c.toggle('cur', !!(self.cur && self.cur.line === n));
      c.toggle('err', !!(self.errMark && self.errMark.line === n));
    }
  };
  E.reveal = function (line) {
    var top = PAD + (line - 1) * LH, r = this.root;
    if (top < r.scrollTop + LH) r.scrollTop = Math.max(0, top - 2 * LH);
    else if (top > r.scrollTop + r.clientHeight - 2 * LH) r.scrollTop = top - r.clientHeight + 3 * LH;
  };
  E.select = function (pos, end) {
    this.ta.focus();
    this.ta.setSelectionRange(pos, end != null ? end : pos);
    this.reveal(this.where(pos).line);
  };

  // ---- typing helpers: Tab, auto-indent, closing brace ----
  function insert(ta, text) {
    if (!document.execCommand || !document.execCommand('insertText', false, text)) {
      var s = ta.selectionStart, e = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
      ta.selectionStart = ta.selectionEnd = s + text.length;
      ta.dispatchEvent(new Event('input'));
    }
  }
  E.key = function (e) {
    var ta = this.ta;
    if (ta.readOnly) {
      if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace' || e.key === 'Delete') { if (this.opts.onBlockedEdit) this.opts.onBlockedEdit(); }
      return;
    }
    var v = ta.value, s = ta.selectionStart, lineStart = v.lastIndexOf('\n', s - 1) + 1;
    var indent = /^[ \t]*/.exec(v.slice(lineStart))[0];
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (e.shiftKey) {
        var rm = /^ {1,4}/.exec(v.slice(lineStart));
        if (rm) { ta.setSelectionRange(lineStart, lineStart + rm[0].length); insert(ta, ''); }
      } else if (this.realTabs) insert(ta, '\t');     // a Makefile needs a real tab
      else insert(ta, '    '.slice((s - lineStart) % 4));
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      var before = v.slice(lineStart, s).replace(/\s+$/, ''), next = v[ta.selectionEnd];
      if (/\{$/.test(before)) {
        if (next === '}') { insert(ta, '\n' + indent + '    \n' + indent); ta.setSelectionRange(s + indent.length + 5, s + indent.length + 5); }
        else insert(ta, '\n' + indent + '    ');
      } else insert(ta, '\n' + indent);
    } else if (e.key === '}' && /^[ \t]+$/.test(v.slice(lineStart, s)) && indent.length >= 4) {
      e.preventDefault();
      ta.setSelectionRange(lineStart, s);
      insert(ta, indent.slice(4) + '}');
    }
  };

  ShifraBot.Editor = Editor;
  ShifraBot.Editor.highlight = highlight;
})();
