// ShifraBot — Quiz on Face (multiple-choice questions on the robot's screen). Since 0.11.0, redesigned in 0.12.0.
//
// While a question is up, the robot shows a QUIZ SCREEN instead of its face: the whole question at the top and
// the answers in four big boxes (A top-left, B top-right, C bottom-left, D bottom-right). The student taps a box.
// The right box turns green (and a wrong pick red) for a moment, then the FACE comes back to react:
//   right → smiles, blushes, winks, cheers ("Great job!", "Well done!" …)
//   wrong → frowns and asks to correct and study ("Answer: B", then "Review: types")
// At the end the face shows the score ("Score 7/10", then "Excellent!" / "Good, keep going" / "Study & retry").
//
// Who draws what:
//   • virtual robot        → the app draws the quiz screen on the canvas (render.js renderQuiz) and sends face frames
//   • real robot, fw ≥ 0.12 → the app sends the questions (quiz_begin, quiz_q × n, quiz_start) and the robot runs
//                            the quiz by itself — the student can unplug and take it along
//   • real robot, older fw → fallback: the app drives the 16-letter message ("A1 B2 C3 D4"), answers by zones
//
// Phases: intro (screen) → question (screen, waits for a tap) → reveal (screen) → feedback (face) → … → final (face)
(function () {
  'use strict';
  var SH = window.ShifraBot = window.ShifraBot || {};
  var Face = SH.Face;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var LS_CFG = 'shifra.quiz.cfg';
  var LS_HIST = 'shifra.quiz.history';
  var DEFAULT_CFG = { source: 'both', unit: 'all', count: 10, timeLimit: 0 };
  var PHASE_MS = { intro: 1800, reveal: 1100, right: 2000, wrong: 3400, final: 6000 };
  var PRAISE = ['Great job!', 'Correct!', 'You got it!', 'Well done!', 'Brilliant!'];
  var FW_QUIZ = '0.12.0';   // first firmware that draws the quiz screen itself

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function loadCfg() {
    var c;
    try { c = Object.assign({}, DEFAULT_CFG, JSON.parse(localStorage.getItem(LS_CFG) || '{}')); } catch (e) { c = Object.assign({}, DEFAULT_CFG); }
    c.count = Math.max(3, Math.min(20, Math.round(+c.count) || DEFAULT_CFG.count));   // saved text never reaches the page as HTML
    return c;
  }
  function saveCfg(c) { try { localStorage.setItem(LS_CFG, JSON.stringify(c)); } catch (e) {} }
  function loadHist() { try { return JSON.parse(localStorage.getItem(LS_HIST) || '[]'); } catch (e) { return []; } }
  function pushHist(r) { try { var h = loadHist(); h.push(r); if (h.length > 40) h = h.slice(-40); localStorage.setItem(LS_HIST, JSON.stringify(h)); } catch (e) {} }

  // beep (same tiny helper as focus.js, dup'd to avoid tight coupling)
  function beep(hz, ms, vol) {
    try {
      if (!beep.ctx) beep.ctx = new (window.AudioContext || window.webkitAudioContext)();
      var ctx = beep.ctx;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = hz;
      g.gain.value = 0; o.connect(g); g.connect(ctx.destination);
      var t = ctx.currentTime;
      g.gain.linearRampToValueAtTime(vol || 0.15, t + 0.01);
      g.gain.linearRampToValueAtTime(0, t + ms / 1000);
      o.start(t); o.stop(t + ms / 1000 + 0.05);
    } catch (e) {}
  }

  // The robot's fonts are ASCII only: turn typography into plain characters, drop markdown marks.
  var ASCII_MAP = { '’': "'", '‘': "'", '“': '"', '”': '"', '—': '-', '–': '-', '−': '-', '…': '...', '×': 'x', '≤': '<=', '≥': '>=', '→': '->', '←': '<-', '↔': '<->', '·': '-', '÷': '/', '≠': '!=' };
  function ascii(t) {
    return String(t == null ? '' : t).replace(/\*\*/g, '').replace(/`/g, '').replace(/[\r\n\t]+/g, ' ')
      .replace(/[^\x20-\x7E]/g, function (c) { return ASCII_MAP[c] != null ? ASCII_MAP[c] : '?'; }).replace(/\s+/g, ' ').trim();
  }
  function verGE(v, min) {
    var a = String(v || '0').split('.').map(Number), b = min.split('.').map(Number);
    for (var i = 0; i < 3; i++) { if ((a[i] || 0) !== b[i]) return (a[i] || 0) > b[i]; }
    return true;
  }
  // the quiz screen: the four quarters under the question are the answer boxes (same as the firmware)
  var SCREEN = { boxTop: 126, rowSplit: 220, colSplit: 240 };
  function pickAt(x, y, nOpts) {
    if (y < SCREEN.boxTop - 4) return null;
    var k = (y < SCREEN.rowSplit ? 0 : 2) + (x < SCREEN.colSplit ? 0 : 1);
    return k < nOpts ? k : null;
  }

  // Fit a question into the message. We don't just truncate: we trim surrounding spaces and keep the
  // ending's punctuation (?) where possible, so a trimmed question still reads as a question.
  function fitMessage(txt, max) {
    max = max || 16;
    txt = String(txt || '').replace(/\s+/g, ' ').trim();
    if (txt.length <= max) return txt;
    // try to keep the trailing "?"
    var tail = /[?!]$/.test(txt) ? txt.slice(-1) : '';
    var body = tail ? txt.slice(0, -1) : txt;
    return body.slice(0, max - tail.length - 1).replace(/[ .,:;-]+$/, '') + '…' + tail;
  }

  // Format options into a single line that fits in 16 chars where possible.
  function fmtOptions(opts) {
    var ls = 'ABCD'.slice(0, opts.length).split('');
    var cells = opts.map(function (o, i) {
      var s = String(o).trim();
      return ls[i] + (s.length <= 2 ? s : s.length <= 3 ? s : ':' + s.slice(0, 2));
    });
    for (var sep = 1; sep <= 3; sep++) {
      var out = cells.join(' '.repeat(sep));
      if (out.length <= 16) return out;
    }
    // last resort: tighter cells
    return opts.map(function (o, i) { return ls[i] + String(o).slice(0, 1); }).join(' ');
  }

  function Quiz(app) {
    this.app = app;
    this.cfg = loadCfg();
    this.state = null;           // null when idle, otherwise {qs, i, score, phase, phaseEnd, pickAt, pick, msAt, times}
    this.tickT = null;
    this.widget = null;
    this.modal = null;
    this.linkQuizMode = false;
  }
  var Q = Quiz.prototype;

  Q.running = function () { return !!this.state; };

  // ---------------- setup modal ----------------
  Q.open = function () {
    if (this.state) { this.renderWidget(); return; }
    if (this.modal) { this.modal.remove(); this.modal = null; }
    var self = this, cfg = this.cfg;
    var units = (SH.Lessons && SH.Lessons.units || []).map(function (u) { return { id: u.id, title: u.title }; });
    var m = el('div', 'focus-modal quiz-modal');
    var unitOptions = '<option value="all"' + (cfg.unit === 'all' ? ' selected' : '') + '>All units</option>'
      + units.map(function (u) { return '<option value="' + u.id + '"' + (cfg.unit === u.id ? ' selected' : '') + '>' + u.title + '</option>'; }).join('');
    m.innerHTML = '<div class="fm-card"><div class="fm-head"><h3>📝 Quiz on Face</h3><button class="fm-x">×</button></div>'
      + '<p class="fm-sub">ShifraBot shows each question on its screen with four answer boxes — <b>tap the box</b> with your answer. Then its face reacts: a smile for a right answer, a reminder to review for a wrong one. With the real robot you can unplug it and take it anywhere.</p>'
      + '<div class="fm-row"><label>Questions from</label><select class="fm-src">'
      + '<option value="both"' + (cfg.source !== 'bank' ? ' selected' : '') + '>Quiz bank + lesson questions</option>'
      + '<option value="bank"' + (cfg.source === 'bank' ? ' selected' : '') + '>Quiz bank only</option>'
      + '</select></div>'
      + '<div class="fm-row"><label>Topic</label><select class="fm-unit">' + unitOptions + '</select><span class="fm-unit-n"></span></div>'
      + '<div class="fm-row"><label>Questions</label><input type="range" min="3" max="20" step="1" class="fm-count"/><span class="fm-count-v"></span></div>'
      + '<div class="fm-hist"></div>'
      + '<div class="fm-foot"><button class="btn fm-cancel">Cancel</button><button class="btn btn-primary fm-start">▶ Start</button></div>'
      + '</div>';
    document.body.appendChild(m);
    this.modal = m;
    var src = m.querySelector('.fm-src'), unit = m.querySelector('.fm-unit'), count = m.querySelector('.fm-count');
    var cv = m.querySelector('.fm-count-v'), uv = m.querySelector('.fm-unit-n');
    count.value = cfg.count; cv.textContent = count.value;
    function syncN() {
      if (!SH.QuizBank) { uv.textContent = ''; return; }
      var pool = SH.QuizBank.pick({ source: src.value, unit: unit.value, count: 999 });
      uv.textContent = pool.length ? '(' + pool.length + ' available)' : '(no questions)';
      m.querySelector('.fm-start').disabled = !pool.length;
    }
    count.oninput = function () { cv.textContent = count.value; };
    src.onchange = syncN; unit.onchange = syncN; syncN();
    m.querySelector('.fm-x').onclick = m.querySelector('.fm-cancel').onclick = function () { m.remove(); self.modal = null; };
    m.querySelector('.fm-start').onclick = function () {
      var c = { source: src.value, unit: unit.value, count: +count.value, timeLimit: 0 };
      saveCfg(c); self.cfg = c; m.remove(); self.modal = null;
      self.start(c);
    };
    // show last 3 results
    var h = loadHist().slice(-3).reverse();
    m.querySelector('.fm-hist').innerHTML = h.length ? '<div class="fm-stat"><b>Recent:</b> ' + h.map(function (r) { return +r.score + '/' + +r.total; }).join(' · ') + '</div>' : '';
  };

  // ---------------- widget (side panel preview + end summary) ----------------
  Q.ensureWidget = function () {
    if (this.widget) return this.widget;
    var w = el('div', 'quiz-widget');
    w.innerHTML = '<div class="qw-head"><b>📝 Quiz</b><span class="qw-i">1 / 10</span><button class="fw-min" title="Minimize">–</button><button class="qw-x" title="Stop">×</button></div>'
      + '<div class="qw-q"></div>'
      + '<div class="qw-opts"></div>'
      + '<div class="qw-feedback"></div>'
      + '<div class="qw-tip">Tap the box with your answer on ShifraBot\'s screen · hold 1.5 s to stop</div>'
      + '<div class="qw-score"></div>';
    document.body.appendChild(w);
    var self = this;
    w.querySelector('.qw-x').onclick = function () { self.stop(); };
    w.querySelector('.fw-min').onclick = function () { w.classList.toggle('min'); this.textContent = w.classList.contains('min') ? '+' : '–'; };
    this.widget = w;
    return w;
  };

  Q.renderWidget = function () {
    if (!this.widget) return;
    var s = this.state, w = this.widget;
    if (!s) { w.classList.remove('on'); return; }
    w.classList.add('on');
    w.classList.toggle('done', s.phase === 'final');
    if (s.phase === 'final') {
      w.querySelector('.qw-i').textContent = 'Final · ' + s.score + ' / ' + s.qs.length;
      w.querySelector('.qw-q').innerHTML = '<b>Done!</b> ' + (s.score >= s.qs.length * 0.7 ? '🎉 Great job' : s.score >= s.qs.length * 0.4 ? 'Keep practising' : 'Try again — you will get there');
      w.querySelector('.qw-opts').innerHTML = s.qs.map(function (q, i) {
        var mine = s.picks[i], ok = mine === q.a;
        return '<div class="qw-r ' + (ok ? 'ok' : mine == null ? 'skip' : 'ko') + '">'
          + '<span class="qw-ri">' + (i + 1) + '</span>'
          + '<span class="qw-rq">' + escape(q.q) + '</span>'
          + '<span class="qw-ra">' + (mine == null ? 'skipped' : 'ABCD'[mine]) + ' · right: ' + 'ABCD'[q.a] + '</span></div>';
      }).join('');
      w.querySelector('.qw-feedback').innerHTML = '';
      w.querySelector('.qw-tip').style.display = 'none';
      w.querySelector('.qw-score').innerHTML = '<button class="btn btn-sm qw-again">↻ Another quiz</button>';
      var self = this;
      w.querySelector('.qw-again').onclick = function () { self.stop(true); self.open(); };
      return;
    }
    var q = s.qs[s.i];
    w.querySelector('.qw-tip').style.display = '';
    w.querySelector('.qw-score').innerHTML = '';
    w.querySelector('.qw-i').textContent = (s.i + 1) + ' / ' + s.qs.length + '   · score ' + s.score;
    w.querySelector('.qw-q').innerHTML = (q.tag ? '<span class="qw-tag">' + escape(q.tag) + '</span>' : '') + '<span class="qw-qt">' + escape(q.q) + '</span>'
      + '<span class="qw-sub">' + (s.phase === 'intro' ? 'Get ready…' : s.phase === 'question' ? 'Tap the answer box on ShifraBot' : s.phase === 'reveal' ? 'Checking…' : 'ShifraBot reacts') + '</span>';
    var html = '';
    q.o.forEach(function (o, i) {
      var cls = 'qw-opt';
      if (s.phase === 'reveal' || s.phase === 'feedback') cls += (i === q.a ? ' ok' : (i === s.picks[s.i] ? ' ko' : ''));
      html += '<div class="' + cls + '"><span class="qw-ol">' + 'ABCD'[i] + '</span><span>' + escape(o) + '</span></div>';
    });
    w.querySelector('.qw-opts').innerHTML = html;
    var fb = w.querySelector('.qw-feedback');
    if (s.phase === 'reveal' || s.phase === 'feedback') {
      var mine = s.picks[s.i], ok = mine === q.a;
      fb.innerHTML = ok ? '<span class="qw-ok">✓ Right!</span>' : '<span class="qw-ko">✗ Not quite — ' + 'ABCD'[q.a] + ' was right</span>';
    } else fb.innerHTML = '';
  };
  function escape(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------------- lifecycle ----------------
  Q.start = function (cfg) {
    this.cfg = Object.assign({}, this.cfg, cfg || {});
    if (this.app.focus && this.app.focus.running && this.app.focus.running()) this.app.focus.stop(true);
    var pool = SH.QuizBank.pick({ source: this.cfg.source, unit: this.cfg.unit, count: this.cfg.count });
    if (!pool.length) { this.app.quest && this.app.quest.toast && this.app.quest.toast('No questions match your filter', 'bad'); return; }
    // what the robot shows: ASCII text (its fonts have no other characters), at most 99 / 79 letters
    pool = pool.map(function (q) {
      return { q: ascii(q.q).slice(0, 99), o: q.o.slice(0, 4).map(function (o) { return ascii(o).slice(0, 79); }), a: q.a, u: q.u, tag: q.tag, src: q.src };
    });
    this.state = { qs: pool, i: 0, score: 0, phase: 'intro', phaseEnd: performance.now() + PHASE_MS.intro, picks: [], times: [], startedAt: Date.now(), praise: 0 };
    for (var i = 0; i < pool.length; i++) this.state.picks.push(null);
    this.ensureWidget();
    this.renderWidget();
    this._tryLink();
    this._takeFace();
    this._schedule();
    beep(720, 140, 0.15);
  };

  Q.stop = function (silent) {
    if (this.linkQuizMode && this.app.link && this.app.link.sendJson && this.app.link.isOpen()) this.app.link.sendJson({ cmd: 'stop', what: 'quiz' });
    this.linkQuizMode = false;
    if (this.tickT) clearTimeout(this.tickT);
    this.tickT = null;
    this.state = null;
    if (this.widget) this.widget.classList.remove('on');
    if (!silent) this._releaseFace();
  };

  // Decide who runs the quiz. screenMode = a full quiz screen is shown (virtual robot, or firmware ≥ 0.12).
  Q._tryLink = function () {
    var link = this.app.link, s = this.state;
    this.linkQuizMode = false;
    this.screenMode = true;
    if (!link || !link.isOpen() || link.kind !== 'robot') return;               // virtual robot: the app draws
    var fw = link.info && link.info.fw;
    if (!link.sendJson || !verGE(fw, FW_QUIZ)) { this.screenMode = false; return; } // old firmware: 16-letter fallback
    link.sendJson({ cmd: 'quiz_begin', n: s.qs.length });
    s.qs.forEach(function (q, i) { link.sendJson({ cmd: 'quiz_q', i: i, a: q.a, u: q.u || '', q: q.q, o: q.o }); });
    link.sendJson({ cmd: 'quiz_start' });
    this.linkQuizMode = true;
  };

  // ---------------- phases ----------------
  Q._schedule = function () {
    if (!this.state) return;
    if (this.tickT) clearTimeout(this.tickT);
    var self = this;
    this.tickT = setTimeout(function () { self._tick(); }, 150);
  };
  Q._tick = function () {
    if (!this.state) return;
    var s = this.state, now = performance.now();
    if (now >= s.phaseEnd) {
      if (s.phase === 'intro') this._goto('question');
      else if (s.phase === 'reveal') this._goto('feedback');
      else if (s.phase === 'feedback') this._nextQuestion();
      else if (s.phase === 'final') { this.stop(); return; }
    }
    this._pushFace();
    this.renderWidget();
    this._schedule();
  };
  Q._goto = function (phase) {
    var s = this.state, now = performance.now();
    s.phase = phase;
    if (phase === 'question') { s.phaseEnd = Infinity; s.msAt = now; }
    else if (phase === 'reveal') s.phaseEnd = now + PHASE_MS.reveal;
    else if (phase === 'feedback') { s.faceAt = now; s.phaseEnd = now + (s.picks[s.i] === s.qs[s.i].a ? PHASE_MS.right : PHASE_MS.wrong); }
    else if (phase === 'final') { s.faceAt = now; s.phaseEnd = now + PHASE_MS.final; }
  };
  Q._nextQuestion = function () {
    var s = this.state;
    if (s.i + 1 >= s.qs.length) { this._finalize(); return; }
    s.i++;
    this._goto('question');
  };
  Q._finalize = function () {
    var s = this.state;
    if (s.phase === 'final') return;
    this._goto('final');
    pushHist({ date: today(), source: this.cfg.source, unit: this.cfg.unit, total: s.qs.length, score: s.score,
      picks: s.picks.slice(), times: s.times.slice(), when: s.startedAt });
    beep(s.score >= s.qs.length * 0.7 ? 880 : 540, 220, 0.2);
  };

  // ---------------- answer (a tap on the robot) ----------------
  Q.onTouch = function (ev) {
    if (!this.state || this.state.phase !== 'question') return false;
    if (this.linkQuizMode) return false;          // the robot judges the tap itself and sends quiz_answer
    var q = this.state.qs[this.state.i], pick;
    if (this.screenMode && ev && ev.x != null && ev.y != null) pick = pickAt(ev.x, ev.y, q.o.length);
    else pick = Q.zoneToPick(ev && (ev.zone || ev));
    if (pick == null || pick >= q.o.length) return false;
    this._answer(pick);
    return true;
  };
  Q.zoneToPick = function (zone) {
    switch (zone) {
      case 'eye_left':   case 'EYE_LEFT':   case 2: return 0;
      case 'eye_right':  case 'EYE_RIGHT':  case 3: return 1;
      case 'cheek_left': case 'CHEEK_LEFT': case 4: return 2;
      case 'cheek_right':case 'CHEEK_RIGHT':case 5: return 3;
    }
    return null;
  };
  Q._answer = function (pick) {
    var s = this.state;
    if (s.phase !== 'question') return;
    var q = s.qs[s.i];
    s.picks[s.i] = pick;
    s.times[s.i] = Math.round(performance.now() - (s.msAt || performance.now()));
    var right = pick === q.a;
    if (right) s.score++;
    s.praise = Math.floor(Math.random() * PRAISE.length);
    beep(right ? 840 : 300, 140, 0.18);
    this._goto('reveal');
    this._pushFace();
    this.renderWidget();
    this._schedule();
  };

  // ---------------- what the robot shows ----------------
  // The quiz screen (for render.js), or null when the face is on.
  Q.screen = function () {
    var s = this.state;
    if (!s || !this.screenMode) return null;
    if (s.phase !== 'intro' && s.phase !== 'question' && s.phase !== 'reveal') return null;
    return { phase: s.phase, i: s.i, n: s.qs.length, score: s.score, q: s.qs[s.i], pick: s.picks[s.i] };
  };

  Q._takeFace = function () {
    if (this.app.ide && this.app.ide.active && this.app.ide.active()) this.app.ide.stop(true);
    this._pushFace();
  };
  Q._releaseFace = function () {
    if (!this.linkQuizMode && this.app.link && this.app.link.release) this.app.link.release();
    if (this.app.quest && this.app.quest.renderAll) this.app.quest.renderAll();
  };
  Q._pushFace = function () {
    if (this.linkQuizMode || !this.state) return;   // the robot draws everything itself
    var f = this.faceFor(this.state);
    if (this.app.showFace) this.app.showFace(Face.encode(f));
  };

  // The 23 bytes for each phase. Screen phases only matter for the old-firmware fallback (16 letters).
  Q.faceFor = function (s) {
    var f = Face.defaults(), q = s.qs[Math.min(s.i, s.qs.length - 1)];
    f.brightness = 200; f.eye_open = 85;
    var el = performance.now() - (s.faceAt || 0);
    if (s.phase === 'intro') {
      f.mood = 0; f.eye_color = 5; f.message = 'Quiz ' + s.qs.length + ' Qs';
    } else if (s.phase === 'question') {
      f.mood = 0; f.eye_color = 5;
      f.message = this.screenMode ? fitMessage(q.q, 16) : fmtOptions(q.o);
    } else if (s.phase === 'reveal') {
      f.mood = 0; f.eye_color = 0; f.message = 'Answer: ' + 'ABCD'[q.a];
    } else if (s.phase === 'feedback') {
      var ok = s.picks[s.i] === q.a;
      if (ok) {                                    // smile and cheer
        f.mood = 1; f.eye_color = 1; f.eye_open = 100; f.effect = 0x01;
        if (el > 600 && el < 900) f.effect |= 0x04;
        f.message = PRAISE[s.praise % PRAISE.length];
      } else {                                     // ask to correct it and study
        f.mood = 2; f.eye_color = 3; f.eye_open = 80; f.look_y = 25;
        f.message = el < 1700 ? 'Answer: ' + 'ABCD'[q.a] : q.u ? 'Review: ' + q.u : 'Study it again';
      }
    } else {                                       // final score
      var pct = s.score * 100 / s.qs.length;
      f.mood = pct >= 70 ? 1 : pct >= 40 ? 0 : 2;
      f.eye_color = pct >= 70 ? 1 : pct >= 40 ? 0 : 3;
      f.eye_open = 100;
      f.effect = pct >= 70 ? 0x01 : 0;
      f.message = Math.floor(el / 2000) % 2 === 0 ? 'Score ' + s.score + '/' + s.qs.length
        : pct >= 70 ? 'Excellent!' : pct >= 40 ? 'Good, keep going' : 'Study & retry';
    }
    if (f.message.length > 16) f.message = f.message.slice(0, 16);
    return f;
  };

  // ---------------- link events (the robot runs the quiz itself) ----------------
  Q.onLinkEvent = function (ev) {
    if (!ev || !this.state) return;
    var s = this.state;
    if (ev.type === 'quiz_answer') {
      var i = ev.q | 0;
      if (i !== s.i) { if (i > s.i && i < s.qs.length) s.i = i; else return; }
      s.picks[i] = ev.pick | 0;
      s.times[i] = ev.ms | 0;
      s.score = ev.score != null ? ev.score | 0 : s.score + (ev.correct ? 1 : 0);
      s.praise = 0;
      this._goto('reveal');
      this.renderWidget();
    } else if (ev.type === 'quiz' && ev.done) {
      if (ev.stopped) { this.stop(true); return; }
      if (ev.score != null) s.score = ev.score | 0;
      this._finalize();
      this.renderWidget();
    }
  };
  Q.onLinkChange = function () {
    if (!this.state) return;
    if (!this.linkQuizMode) this._tryLink();
    if (!this.linkQuizMode) this._pushFace();
  };

  SH.Quiz = {
    init: function (app) { return new Quiz(app); },
    fmtOptions: fmtOptions, fitMessage: fitMessage, zoneToPick: Q.zoneToPick,
    ascii: ascii, pickAt: pickAt, verGE: verGE, PRAISE: PRAISE, SCREEN: SCREEN
  };
})();
