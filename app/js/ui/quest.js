// ShifraBot — the course UI: map, lesson reader, practice, exercises, missions, Build your own ShifraBot, notebook.
// 22 units (lessons.js). Each unit: Learn → Practice → Build (project.js) → Exercises (exercises.js) → Mission (missions.js).
//   · Learn: a reader of short cards. Every code example can be edited and run on the robot,
//     and many ask you to predict the result first. The last card is "Remember" (→ the Notebook).
//   · Practice: guided steps in the Lesson tab; each step is checked when you run the program.
//   · Mission: the challenge — briefing, live objectives, debrief with a checkpoint question, 3 stars.
//   · Exercises: subjects without hints; ⚖ Submit runs the Grader (your file + its own main, compared with a reference).
// Progress: localStorage shifra.quest (v2, .x = exercises). Code: shifra.p.<unit>, shifra.x.<unit>/<nn>, shifra.m.<mission>.
(function () {
  'use strict';
  var Face = ShifraBot.Face, MS = ShifraBot.Missions, LS = ShifraBot.Lessons, UNITS = LS.units, LIST = MS.list, store = ShifraBot.IDE.store, PI = ShifraBot.Exercises, PR = ShifraBot.Project;
  var FC = { message: 'f-msg', mood: 'f-mood', look_x: 'f-lx', look_y: 'f-ly', eye_open: 'f-open', eye_color: 'f-color', brightness: 'f-bright', effect: 'f-fx' };
  var GLYPH = ['- -', '^ ^', '> <', 'O O', 'z z', '>_'];
  var params = new URLSearchParams(location.search);

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  // inline markdown: `code`, **bold**
  function md(s) { return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'); }
  // block markdown: paragraphs, "- " lists, "1. " lists, | tables |
  function mdBlock(s) {
    return s.split(/\n\n+/).map(function (par) {
      var out = '', lines = par.split('\n'), i = 0;
      while (i < lines.length) {
        var l = lines[i], grp = [];
        if (/^- /.test(l)) { while (i < lines.length && /^- /.test(lines[i])) grp.push('<li>' + md(lines[i++].slice(2)) + '</li>'); out += '<ul>' + grp.join('') + '</ul>'; }
        else if (/^\d+\. /.test(l)) { while (i < lines.length && /^\d+\. /.test(lines[i])) grp.push('<li>' + md(lines[i++].replace(/^\d+\. /, '')) + '</li>'); out += '<ol>' + grp.join('') + '</ol>'; }
        else if (/^\|/.test(l)) {
          var rows = [];
          while (i < lines.length && /^\|/.test(lines[i])) { if (!/^\|[\s\-|]+\|$/.test(lines[i])) rows.push(lines[i].replace(/^\||\|$/g, '').split('|')); i++; }
          out += '<table class="l-table">' + rows.map(function (r, k) { var t = k ? 'td' : 'th'; return '<tr>' + r.map(function (c) { return '<' + t + '>' + md(c.trim()) + '</' + t + '>'; }).join('') + '</tr>'; }).join('') + '</table>';
        } else { while (i < lines.length && !/^(- |\d+\. |\|)/.test(lines[i])) grp.push(md(lines[i++])); out += '<p>' + grp.join('<br>') + '</p>'; }
      }
      return out;
    }).join('');
  }
  function h2(v) { return (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); }

  // ---------------- sound (tiny synth, no files) ----------------
  var AC = null;
  function sfx(kind, quest) {
    if (quest && quest.muted) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { return; }
    var notes = { tick: [[880, 0, 0.07], [1320, 0.06, 0.09]], win: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.3]],
      fail: [[220, 0, 0.18], [175, 0.15, 0.25]], blip: [[600 + Math.random() * 300, 0, 0.025]], star: [[1568, 0, 0.08], [2093, 0.07, 0.18]],
      open: [[392, 0, 0.08], [523, 0.07, 0.12]], ok: [[660, 0, 0.06], [990, 0.05, 0.1]] }[kind] || [];
    var vol = kind === 'blip' ? 0.025 : 0.08, t0 = AC.currentTime;
    notes.forEach(function (n) {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = kind === 'fail' ? 'sawtooth' : 'square';
      o.frequency.value = n[0];
      g.gain.setValueAtTime(0, t0 + n[1]);
      g.gain.linearRampToValueAtTime(vol, t0 + n[1] + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
      o.connect(g); g.connect(AC.destination);
      o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + 0.02);
    });
  }

  // ---------------- progress ----------------
  function loadProgress() {
    var p = null;
    try { p = JSON.parse(store.get('quest') || 'null'); } catch (e) {}
    if (p && p.v === 1) p = { v: 2, m: p.m || {}, u: {}, cur: null, seen: p.seen, seenWelcome: p.seenWelcome };   // phase-4 first version: missions only
    if (!p || p.v !== 2) p = { v: 2, m: {}, u: {}, cur: null, seen: false };
    p.x = p.x || {};
    p.b = p.b || {};
    return p;
  }

  function Quest(opts) {
    var self = this;
    this.o = opts;                 // {ide, effects, showFace(bytes), showTab(name), focusCode(), btn, hud, tab, modal, stage}
    this.ide = opts.ide;
    this.p = loadProgress();
    this.muted = store.get('quest.mute') === '1';
    this.unlockAll = params.get('unlock') === '1';
    this.unit = null; this.mode = null; this.m = null; this.x = null; this.xLast = {}; this.xArgs = {};
    this.r = null; this.cases = null; this.ev = null; this.sensorVals = {}; this.okBefore = {};
    this.evalT = null; this.playT = [];
    this.o.btn.onclick = function () { self.showMap(); };
    this.o.hud.onclick = function (e) { if (!e.target.closest('button')) self.o.showTab('mission'); };
    document.addEventListener('keydown', function (e) { self.key(e); });
    var pm = params.get('mission'), pu = params.get('unit'), px = params.get('ex');
    if (px && PI.byId(px)) { this.unit = LS.byId(PI.byId(px).unit); this.openExercise(px); }
    else if (pm && MS.byId(pm) && LS.ofMission(pm)) this.openUnit(LS.ofMission(pm).id, 'mission', { quiet: false });
    else if (pu && LS.byId(pu)) this.openUnit(pu, params.get('part') || 'practice', { quiet: false });
    else if (this.p.cur && this.p.cur.mode === 'build' && PR.byId(this.p.cur.stage)) { this.unit = LS.byId(this.p.cur.unit); this.openBuild(this.p.cur.stage, { quiet: true }); }
    else if (this.p.cur && this.p.cur.mode === 'exercise' && PI.byId(this.p.cur.ex)) { this.unit = LS.byId(this.p.cur.unit); this.openExercise(this.p.cur.ex, { quiet: true }); }
    else if (this.p.cur && LS.byId(this.p.cur.unit)) this.openUnit(this.p.cur.unit, this.p.cur.mode, { quiet: true });
    else this.renderAll();
  }
  var Q = Quest.prototype;

  Q.save = function () { store.set('quest', JSON.stringify(this.p)); };
  Q.rec = function (id) { return this.p.m[id] || (this.p.m[id] = { done: false, stars: [false, false, false], hints: 0, sol: false, runs: 0 }); };
  Q.urec = function (id) { return this.p.u[id] || (this.p.u[id] = { learn: false, done: 0, practice: false, hints: {}, sol: false }); };
  Q.stars = function () { var n = 0, self = this; LIST.forEach(function (m) { var r = self.p.m[m.id]; if (r) r.stars.forEach(function (s) { if (s) n++; }); }); return n; };
  Q.brec = function (id) { return this.p.b[id] || (this.p.b[id] = { done: 0, hints: {}, practice: false, sol: false }); };
  Q.bdone = function () { var self = this; return PR.stages.filter(function (s) { return self.p.b[s.id] && self.p.b[s.id].practice; }).map(function (s) { return s.id; }); };
  // the steps that are being followed now: a unit's practice, or a Build stage
  Q.curSteps = function () { return this.mode === 'build' ? { pr: this.stage, ur: this.brec(this.stage.id) } : { pr: this.unit.practice, ur: this.urec(this.unit.id) }; };
  Q.xrec = function (id) { return this.p.x[id] || (this.p.x[id] = { ok: false, tries: 0 }); };
  Q.xdone = function (unit) { var self = this; return PI.of(unit).filter(function (e) { return self.p.x[e.id] && self.p.x[e.id].ok; }).length; };
  Q.points = function () {
    var self = this;
    return this.stars() + UNITS.filter(function (u) { return self.p.u[u.id] && self.p.u[u.id].practice; }).length +
      PI.all.filter(function (e) { return self.p.x[e.id] && self.p.x[e.id].ok; }).length + this.bdone().length;
  };
  Q.maxPoints = function () { return LIST.length * 3 + UNITS.length + PI.all.length + PR.stages.length; };
  // ranks are fractions of all points: 1 point per practice, per exercise, and per mission star
  Q.rank = function () { var f = this.points() / this.maxPoints(), name = MS.RANKS[0][1]; MS.RANKS.forEach(function (r) { if (f >= r[0] - 1e-9) name = r[1]; }); return name; };
  // the name of the file in the editor, for the terminal
  Q.fileName = function () {
    if (this.mode === 'build') return PR.file;
    if (this.mode === 'exercise' && this.x) return this.x.file;
    if (this.mode === 'mission' && this.m) return this.m.id + '.c';
    if (this.mode === 'practice' && this.unit) return this.unit.practice.main || this.unit.id + '.c';
    return 'main.c';
  };
  // extra terminal commands: the grader in an exercise
  Q.termCommand = function (c, a, term) {
    if (c !== 'grade') return false;
    if (this.mode !== 'exercise') { term.writeln(c + ': nothing to grade here — open a ⚔ exercise first', 'err'); term.status = 1; return true; }
    this.submit();
    var res = this.xLast[this.x.id];
    res.lines.forEach(function (l) { term.writeln(l.s, l.k === 'ok' || l.k === 'grade-ok' ? 'ok' : l.k === 'ko' || l.k === 'grade-ko' ? 'err' : 'dim'); });
    term.status = res.ok ? 0 : 1;
    return true;
  };
  Q.args = function () {
    if (!this.unit) return undefined;
    if (this.mode === 'practice') return this.unit.practice.args;
    if (this.mode === 'exercise' && this.x && this.x.kind === 'prog') return this.xArgs[this.x.id] || [];
    return undefined;
  };
  Q.index = function (m) { return LIST.indexOf(m); };
  Q.uindex = function (u) { return UNITS.indexOf(u); };
  Q.unitDone = function (u) { var r = this.p.u[u.id]; return !!(r && r.learn && r.practice && (!u.mission || (this.p.m[u.mission] && this.p.m[u.mission].done))); };
  Q.unitOpen = function (i) { return this.unlockAll || i === 0 || this.unitDone(UNITS[i - 1]) || !!(this.p.u[UNITS[i].id] && this.p.u[UNITS[i].id].learn); };
  Q.caption = function () {
    if (!this.unit) return '';
    if (this.mode === 'build') return 'Build your own ShifraBot · stage ' + this.stage.n + ' / ' + PR.stages.length + ' · ' + PR.file + ' · press ▶ Run';
    if (this.mode === 'exercise') return 'Unit ' + (this.uindex(this.unit) + 1) + ' · ex' + this.x.n + ' · ' + this.x.file + ' · ▶ Run to try · ⚖ Submit in the Lesson tab';
    return 'Unit ' + (this.uindex(this.unit) + 1) + ' · ' + this.unit.title + ' · ' + (this.mode === 'mission' ? 'mission' : 'practice') + ' · press ▶ Run (Ctrl+Enter)';
  };

  // ---------------- opening units, practice, missions ----------------
  // part: 'learn' | 'practice' | 'mission' | 'auto'
  Q.openUnit = function (id, part, how) {
    how = how || {};
    var u = LS.byId(id), ur = this.urec(id);
    if (!u) return;
    if (part === 'auto') part = !ur.learn ? 'learn' : !ur.practice ? 'practice' : (u.mission && !this.rec(u.mission).done) ? 'mission' : 'practice';
    if (part === 'mission' && !u.mission) part = 'practice';
    if (part === 'exercise' && !PI.of(id).length) part = 'practice';
    if (part === 'build' && !PR.of(id)) part = 'practice';
    this.unit = u;
    this.p.seen = true;
    if (part === 'mission') this.openMission(u.mission, how);
    else if (part === 'build') this.openBuild(PR.of(id).id, how);
    else if (part === 'exercise') { var xs = PI.of(id), self = this, nx = xs.filter(function (e) { return !self.xrec(e.id).ok; })[0] || xs[0]; this.openExercise(nx.id, how); }
    else {
      this.openPractice(how);
      if (part === 'learn') this.showLesson();
    }
  };
  Q.openPractice = function (how) {
    how = how || {};
    var u = this.unit, pr = u.practice;
    this.mode = 'practice'; this.m = null; this.r = null; this.cases = null; this.ev = null; this.stepWhy = ''; this.compileError = null;
    this.sensorVals = {};
    for (var k in pr.sensors || {}) this.sensorVals[k] = pr.sensors[k].value;
    this.p.cur = { unit: u.id, mode: 'practice' }; this.save();
    var saved = store.get('p.' + u.id);
    this.ide.loadCode(saved != null ? saved : pr.starter, 'p.' + u.id, pr.files);
    this.renderAll();
    if (!how.quiet) this.o.showTab('mission');
  };
  Q.openMission = function (id, how) {
    how = how || {};
    var m = MS.byId(id);
    if (!m) return;
    this.unit = LS.ofMission(id) || this.unit;
    this.mode = 'mission'; this.m = m; this.r = null; this.cases = null; this.ev = null; this.okBefore = {}; this.completedRun = false; this.compileError = null;
    this.p.cur = { unit: this.unit.id, mode: 'mission' }; this.save();
    this.sensorVals = {};
    for (var k in m.sensors || {}) this.sensorVals[k] = m.sensors[k].value;
    var saved = store.get('m.' + id);
    this.ide.loadCode(saved != null ? saved : m.starter, 'm.' + id);
    this.renderAll();
    if (!how.quiet) this.o.showTab('mission');
    if (how.brief) this.brief();
  };
  // ---- Build your own ShifraBot: one file (shifra.b) that grows stage by stage ----
  Q.openBuild = function (id, how) {
    how = how || {};
    var s = PR.byId(id);
    if (!s) return;
    this.unit = LS.byId(s.unit) || this.unit;
    this.mode = 'build'; this.stage = s; this.m = null; this.x = null; this.r = null; this.ev = null; this.stepWhy = ''; this.compileError = null;
    this.sensorVals = {};
    for (var k in s.sensors || {}) this.sensorVals[k] = s.sensors[k].value;
    this.p.cur = { unit: this.unit.id, mode: 'build', stage: id }; this.save();
    var saved = store.get('b');
    this.ide.loadCode(saved != null ? saved : s.prev, 'b', s.prevFiles);
    this.renderAll();
    if (!how.quiet) this.o.showTab('mission');
  };
  Q.openExercise = function (id, how) {
    how = how || {};
    var x = PI.byId(id);
    if (!x) return;
    this.unit = LS.byId(x.unit) || this.unit;
    this.mode = 'exercise'; this.x = x; this.m = null; this.stage = null; this.r = null; this.ev = null; this.compileError = null; this.sensorVals = {};
    if (x.kind === 'prog' && !this.xArgs[id]) { var t = x.tests.filter(function (t) { return t.args && t.args.length; })[0]; this.xArgs[id] = t ? t.args.slice() : []; }
    this.p.cur = { unit: this.unit.id, mode: 'exercise', ex: id }; this.save();
    var saved = store.get('x.' + id);
    this.ide.loadCode(saved != null ? saved : PI.starter(x), 'x.' + id, x.support);
    this.renderAll();
    if (!how.quiet) this.o.showTab('mission');
  };
  // ⚖ the grader: grade the code in the editor
  Q.submit = function () {
    var x = this.x, self = this, rec = this.xrec(x.id), was = rec.ok;
    if (this.ide.active()) this.ide.stop(true);
    var res = PI.grade(x, this.ide.code());
    rec.tries++;
    if (res.ok) rec.ok = true;
    this.save();
    this.xLast[x.id] = res;
    if (res.ok) {
      sfx('win', this);
      this.o.effects.rise({ x: 0.5, cls: 'fx-xl fx-glow', color: '#39FF6A', text: 'ex' + x.n + ' · OK', sub: x.name + (was ? '' : ' · +1 point'), dur: 3200 });
      if (!was) ['#00E5FF', '#39FF6A'].forEach(function (c, k) { self.o.effects.burst(0.35 + k * 0.3, c, 8); });
    } else {
      sfx('fail', this); this.shake();
      this.o.effects.rise({ x: 0.5, cls: 'fx-md', color: '#FF4D4D', text: 'ex' + x.n + ' · KO', sub: res.why, dur: 2600 });
    }
    this.renderAll();
  };
  // leave the course (free play). keepCode: the IDE already loaded something else
  Q.exit = function (keepCode) {
    this.unit = null; this.mode = null; this.m = null; this.x = null; this.stage = null; this.r = null; this.p.cur = null; this.save();
    this.closeModal();
    if (!keepCode) this.ide.loadCode(store.get('code') || ShifraBot.IDE.EXAMPLES[0].code, 'code');
    this.renderAll();
  };
  Q.introFace = function (m) {
    var f = Face.defaults();
    for (var k in m.intro || {}) f[k] = m.intro[k];
    if (!this.ide.active()) this.o.showFace(Face.encode(f));
  };

  // ---------------- IDE hooks ----------------
  Q.sensor = function (name) { return this.unit && this.sensorVals[name] != null ? this.sensorVals[name] : null; };
  Q.onRunStart = function (src, vm) {
    if (!this.unit || this.mode === 'exercise') return;
    this.stopPlayback();
    var L = this.ide.launch, files = L && L.files ? L.files : this.ide.files(), mainN = this.fileName();
    this.r = MS.makeRun(files[mainN] != null ? files[mainN] : src);
    this.r.files = files;
    this.r.launch = L ? { argv0: L.argv0, args: L.args, byMake: !!L.byMake, name: L.name } : null;
    MS.addFrame(this.r, vm.faceBytes(), performance.now());
    this.compileError = null;
    if (this.mode === 'mission') {
      var rec = this.rec(this.m.id); rec.runs++; this.save();
      this.cases = null; this.completedRun = false; this.okBefore = {};
      this.evaluate(true);
      if (!this.ev.rulesOk) { sfx('fail', this); this.shake(); }
    } else { this.stepWhy = ''; this.renderAll(); }
  };
  Q.onFrame = function (bytes, t) {
    if (!this.unit || !this.r) return;
    if (MS.addFrame(this.r, bytes, t)) this.later();
  };
  Q.onRobotEvent = function (ev) {
    if (!this.unit || !this.r || this.r.ended || ev.type !== 'touch' || !this.ide.active()) return;
    this.r.events.push({ type: 'touch', code: ShifraBot.IDE.touchCode(ev), fi: this.r.frames.length, t: performance.now() });
    this.later();
  };
  Q.onRunEnd = function (kind, info) {
    if (!this.unit || this.mode === 'exercise') return;
    clearTimeout(this.evalT); this.evalT = null;
    if (this.mode === 'practice' || this.mode === 'build') {
      if (kind === 'compile') this.r = LS.compileRun(this.ide.code(), info, this.ide.files());
      if (!this.r) return;
      var r = this.r;
      r.ended = true; r.finished = kind === 'done'; r.error = kind === 'error' ? info : null; r.stopped = kind === 'stopped';
      r.out = this.ide.outText; r.err = this.ide.errText;
      this.evalPractice(true, kind);
      return;
    }
    // mission
    if (kind === 'compile') { this.r = null; this.ev = null; this.compileError = info && info[0]; this.renderAll(); this.toast('Fix the error in the Output first ✖', 'bad'); sfx('fail', this); this.shake(); return; }
    if (!this.r) return;
    var rm = this.r;
    rm.ended = true; rm.finished = kind === 'done'; rm.error = kind === 'error' ? info : null; rm.stopped = kind === 'stopped';
    rm.out = this.ide.outText;
    if (rm.finished && MS.hasCases(this.m)) this.cases = MS.runCases(this.m, rm.src);
    this.evaluate(false);
    if (this.completedRun) return;
    if (this.ev.done) { this.success(); return; }
    if (this.m.live && kind === 'stopped') return;
    if (kind === 'error') this.toast('Your program stopped with an error — see the Output', 'bad');
    else if (kind === 'stopped') this.toast('Stopped. Run it to the end to check the mission.', '');
    else this.toast(this.ev.passed + ' of ' + this.ev.total + ' goals · not yet — see the Lesson tab', 'bad');
    if (kind !== 'stopped') { sfx('fail', this); this.shake(); }
  };
  Q.later = function () {
    var self = this;
    if (this.evalT) return;
    this.evalT = setTimeout(function () {
      self.evalT = null;
      if (!self.r || self.r.ended) return;
      if (self.mode === 'mission') self.evaluate(false); else self.evalPractice(false);
    }, 120);
  };

  // ---------------- practice ----------------
  Q.evalPractice = function (final, kind) {
    var u = this.unit, c = this.curSteps(), pr = c.pr, ur = c.ur, r = this.r, self = this, build = this.mode === 'build';
    r.out = this.ide.outText;
    r.err = this.ide.errText;
    var from = ur.done, res = LS.advance(pr, r, from);
    this.stepWhy = res.why;
    if (res.done > from) {
      ur.done = res.done; this.save();
      sfx(res.done >= pr.steps.length ? 'win' : 'tick', this);
      this.stepWhy = '';      // the next step just became current: no red reason yet
      for (var k = from; k < res.done; k++) (function (k, n) {
        setTimeout(function () { self.o.effects.rise({ x: 0.3 + 0.4 * ((n % 3) / 2), cls: 'fx-md fx-glow', color: '#39FF6A', text: 'STEP ' + (k + 1) + ' ✓', sub: pr.steps[k].short }); }, n * 450);
      })(k, k - from);
      this.justDone = res.done;
      if (ur.done >= pr.steps.length && !ur.practice) { ur.practice = true; this.save(); setTimeout(function () { if (build) self.buildComplete(); else self.practiceComplete(); }, 900); }
      else if (ur.done < pr.steps.length) this.toast('Step ' + (ur.done + 1) + ': ' + pr.steps[ur.done].short + ' — read it in the Lesson tab', '');
    } else if (final && kind !== 'stopped' && !res.pending && ur.done < pr.steps.length) {
      sfx('fail', this); this.shake();
      this.toast('Step ' + (from + 1) + ' not yet — ' + (res.why || 'see the Lesson tab'), 'bad');
    }
    this.renderAll();
    this.justDone = null;
  };
  Q.practiceComplete = function () {
    var self = this, u = this.unit, i = this.uindex(u), next = UNITS[i + 1], m = u.mission && MS.byId(u.mission), xs = PI.of(u.id), bst = PR.of(u.id);
    this.o.effects.rise({ x: 0.5, cls: 'fx-xl fx-glow', color: '#39FF6A', text: 'PRACTICE COMPLETE', sub: 'Unit ' + (i + 1) + ' · ' + u.title, dur: 4000 });
    ['#00E5FF', '#39FF6A', '#FFE83B'].forEach(function (c, k) { self.o.effects.burst(0.3 + k * 0.2, c, 10); });
    this.renderAll();
    this.modal('q-fin', function (card) {
      card.innerHTML = '<div class="q-win">PRACTICE COMPLETE</div><div class="q-name">Unit ' + (i + 1) + ' · ' + esc(u.title) + '</div>' +
        '<p class="q-center">' + (bst ? 'Now add this unit’s piece to <b>your own ShifraBot</b>: stage ' + bst.n + ' · <b>' + esc(bst.title) + '</b>.' + (xs.length ? ' Then ' + xs.length + ' exercises, graded by the Grader.' : '') : xs.length ? 'Now prove it without help: <b>' + xs.length + ' exercise' + (xs.length > 1 ? 's' : '') + '</b>, graded by the Grader.' + (m ? ' Then the mission <b>' + esc(m.title) + '</b>.' : '') :
          m ? 'You know the tools. Now use them alone: the mission <b>' + esc(m.title) + '</b> is waiting.' : next ? 'Unit ' + (i + 2) + ' · <b>' + esc(next.title) + '</b> is open.' : 'You finished the whole course!') + '</p>' +
        '<div class="q-foot"><button class="btn btn-sm q-nb">📓 Notebook</button><span class="spacer"></span><button class="btn btn-sm q-stay">Stay here</button>' +
        (xs.length && m ? '<button class="btn btn-sm q-mis">★ Mission</button>' : '') +
        '<button class="btn btn-sm btn-primary q-go">' + (bst ? '🔧 Build ShifraBot ▶' : xs.length ? '⚔ Exercises ▶' : m ? '★ Mission: ' + esc(m.title) + ' ▶' : next ? 'Next unit ▶' : '☰ All units') + '</button></div>';
    });
    var card = this.cur;
    card.querySelector('.q-stay').onclick = function () { self.closeModal(); };
    card.querySelector('.q-nb').onclick = function () { self.showNotebook(u.id); };
    if (card.querySelector('.q-mis')) card.querySelector('.q-mis').onclick = function () { self.openMission(m.id, { brief: true }); };
    card.querySelector('.q-go').onclick = function () {
      if (bst) { self.closeModal(); self.openUnit(u.id, 'build'); }
      else if (xs.length) { self.closeModal(); self.openUnit(u.id, 'exercise'); }
      else if (m) self.openMission(m.id, { brief: true });
      else if (next) self.openUnit(next.id, 'auto');
      else self.showMap();
    };
  };

  // ---------------- mission checking ----------------
  Q.evaluate = function (first) {
    var m = this.m, r = this.r, self = this;
    r.out = this.ide.outText;
    this.ev = MS.evaluate(m, r, this.cases);
    this.ev.items.forEach(function (it, i) {
      var was = self.okBefore[i];
      self.okBefore[i] = it.state === 'ok';
      it.fresh = !first && !was && it.state === 'ok';
    });
    if (this.ev.items.some(function (it) { return it.fresh; })) sfx('tick', this);
    this.renderAll();
    if (this.ev.done && m.live && !this.completedRun) this.success();
  };
  Q.success = function () {
    var self = this, m = this.m, rec = this.rec(m.id), first = !rec.done;
    this.completedRun = true;
    rec.done = true;
    rec.stars[0] = true;
    if (rec.hints <= 1 && !rec.sol) rec.stars[1] = true;
    this.save();
    this.renderAll();
    sfx('win', this);
    var fx = this.o.effects;
    fx.rise({ x: 0.5, cls: 'fx-xl fx-glow', color: '#39FF6A', text: 'MISSION COMPLETE', sub: m.title, dur: 4200 });
    ['#00E5FF', '#FF4FD8', '#FFE83B', '#39FF6A'].forEach(function (c, i) { fx.burst(0.2 + i * 0.2, c, 10); });
    var last = this.index(m) === LIST.length - 1;
    if (last && first) setTimeout(function () { fx.show({ type: 'hacker', on: true }); }, 900);
    setTimeout(function () { self.debrief(); }, 1500);
  };

  // ---------------- rendering ----------------
  Q.renderAll = function () { this.renderBtn(); this.renderHud(); this.renderTab(); };
  Q.renderBtn = function () {
    this.o.btn.innerHTML = '★ <span>Course</span> <b>' + this.points() + '/' + this.maxPoints() + '</b>';
    this.o.btn.classList.toggle('on', !!this.unit);
  };
  Q.itemState = function (it) { return it.state === 'fail' && this.r && !this.r.ended ? 'pending' : it.state; };

  Q.renderHud = function () {
    var hud = this.o.hud, u = this.unit, self = this;
    this.o.stage.classList.toggle('quest', !!u);
    hud.hidden = !u;
    if (!u) return;
    var i = this.uindex(u), mission = this.mode === 'mission', exer = this.mode === 'exercise', build = this.mode === 'build';
    var rec = mission ? this.rec(this.m.id) : build ? this.brec(this.stage.id) : this.urec(u.id), steps = build ? this.stage.steps : u.practice.steps;
    var title = mission ? this.m.title : exer ? 'ex' + this.x.n + ' · ' + this.x.name : build ? this.stage.title : u.title, done = mission ? rec.done : exer ? this.xrec(this.x.id).ok : rec.practice;
    var h = '<div class="q-hud-top"><span class="q-num">' + (build ? 'BUILD ' + this.stage.n + '/' + PR.stages.length : 'UNIT ' + (i + 1)) + '</span><span class="q-topic">' + (mission ? 'Mission' : exer ? 'Exercise' : build ? PR.file : 'Practice') + '</span>' +
      '<span class="q-title">' + esc(title) + '</span>' + (done ? '<span class="q-done">✓ ' + (exer ? 'OK' : 'done') + '</span>' : '') +
      '<span class="spacer"></span><button class="q-mute" title="Sound on/off">' + (this.muted ? '🔇' : '🔊') + '</button></div><div class="q-chips">';
    if (exer) {
      PI.of(u.id).forEach(function (e) {
        var xr = self.p.x[e.id] || {}, st = xr.ok ? 'ok' : e === self.x ? 'cur' : xr.tries ? 'fail' : '';
        h += '<span class="q-chip ' + st + '">' + (xr.ok ? '✓' : e === self.x ? '▸' : xr.tries ? '✗' : '○') + ' ex' + e.n + ' ' + esc(e.name) + '</span>';
      });
    } else if (mission) {
      if (this.compileError) h += '<span class="q-chip bad">✖ compile error — see Output</span>';
      else if (this.ev) {
        this.ev.items.forEach(function (it) {
          var st = self.itemState(it);
          h += '<span class="q-chip ' + st + (it.fresh ? ' pop' : '') + '">' + (st === 'ok' ? '✓' : st === 'fail' ? '✗' : '○') + ' ' + md(it.short) + '</span>';
        });
        this.ev.rules.forEach(function (ru) { if (!ru.ok) h += '<span class="q-chip bad">⛔ rule broken</span>'; });
      } else this.m.objectives.forEach(function (o) { h += '<span class="q-chip">○ ' + md(o.short) + '</span>'; });
    } else {
      steps.forEach(function (s, k) {
        var st = k < rec.done ? 'ok' : k === rec.done ? 'cur' : '';
        var pop = self.justDone != null && k < self.justDone && k >= self.justDone - 3 && st === 'ok' ? ' pop' : '';
        h += '<span class="q-chip ' + st + pop + '">' + (st === 'ok' ? '✓' : st === 'cur' ? '▸' : '○') + ' ' + (k + 1) + ' ' + md(s.short) + '</span>';
      });
    }
    hud.innerHTML = h + '</div>';
    hud.querySelector('.q-mute').onclick = function () { self.muted = !self.muted; store.set('quest.mute', self.muted ? '1' : '0'); self.renderHud(); };
  };

  Q.renderTab = function () {
    var root = this.o.tab, self = this, u = this.unit;
    root.innerHTML = '';
    if (!u) {
      var free = el('div', 'q-free');
      free.innerHTML = '<div class="q-free-title">Free play</div><p>You are writing your own program. Open the course to learn C from zero with ShifraBot: ' + UNITS.length + ' units, each with a lesson, a guided practice, exercises and missions.</p>';
      var b = el('button', 'btn btn-primary', '★ Open the course');
      b.onclick = function () { self.showMap(); };
      free.appendChild(b);
      root.appendChild(free);
      return;
    }
    var i = this.uindex(u), ur = this.urec(u.id), mrec = u.mission ? this.rec(u.mission) : null;
    var head = el('div', 'q-head');
    head.innerHTML = '<div class="q-icon">' + u.icon + '</div><div class="q-hmain"><div class="q-kicker">Unit ' + (i + 1) + ' · ' + esc(u.topic) + '</div>' +
      '<div class="q-name">' + esc(u.title) + '</div></div>';
    root.appendChild(head);

    // the three parts
    var parts = el('div', 'q-parts');
    var bl = el('button', 'q-part' + (ur.learn ? ' done' : ''), '<b>📖 Learn</b><span>' + (ur.learn ? '✓ read' : u.learn.length + ' cards') + '</span>');
    var bp = el('button', 'q-part' + (this.mode === 'practice' ? ' on' : '') + (ur.practice ? ' done' : ''), '<b>🛠 Practice</b><span>' + ur.done + ' / ' + u.practice.steps.length + '</span>');
    bl.onclick = function () { self.showLesson(); };
    bp.onclick = function () { if (self.mode !== 'practice') self.openPractice(); };
    parts.appendChild(bl); parts.appendChild(bp);
    var bs0 = PR.of(u.id);
    if (bs0) {
      var br = this.brec(bs0.id), bopen = ur.practice || this.unlockAll || br.done > 0;
      var bb = el('button', 'q-part' + (this.mode === 'build' ? ' on' : '') + (br.practice ? ' done' : '') + (bopen ? '' : ' locked'),
        '<b>🔧 Build ShifraBot</b><span>' + (bopen ? 'stage ' + bs0.n + ' · ' + br.done + ' / ' + bs0.steps.length : '🔒 after practice') + '</span>');
      bb.onclick = function () {
        if (!bopen) { bb.classList.remove('shake'); void bb.offsetWidth; bb.classList.add('shake'); self.toast('Finish the practice first — then add this unit’s piece to your ShifraBot.', ''); return; }
        if (self.mode !== 'build') self.openUnit(u.id, 'build');
      };
      parts.appendChild(bb);
    }
    var xs = PI.of(u.id);
    if (xs.length) {
      var xopen = ur.practice || this.unlockAll || this.xdone(u.id) > 0;
      var bx = el('button', 'q-part' + (this.mode === 'exercise' ? ' on' : '') + (this.xdone(u.id) === xs.length ? ' done' : '') + (xopen ? '' : ' locked'),
        '<b>⚔ Exercises</b><span>' + (xopen ? this.xdone(u.id) + ' / ' + xs.length + ' OK' : '🔒 after practice') + '</span>');
      bx.onclick = function () {
        if (!xopen) { bx.classList.remove('shake'); void bx.offsetWidth; bx.classList.add('shake'); self.toast('Finish the practice first — the exercises come without hints.', ''); return; }
        if (self.mode !== 'exercise') self.openUnit(u.id, 'exercise');
      };
      parts.appendChild(bx);
    }
    if (u.mission) {
      var mm = MS.byId(u.mission), open = ur.practice || this.unlockAll || mrec.done;
      var bm = el('button', 'q-part' + (this.mode === 'mission' ? ' on' : '') + (mrec.done ? ' done' : '') + (open ? '' : ' locked'),
        '<b>★ Mission</b><span>' + (open ? esc(mm.title) + ' ' + starsInline(mrec.stars) : '🔒 after practice') + '</span>');
      bm.onclick = function () {
        if (!open) { bm.classList.remove('shake'); void bm.offsetWidth; bm.classList.add('shake'); self.toast('Finish the practice first — the mission uses what you practise.', ''); return; }
        if (self.mode !== 'mission') self.openMission(mm.id, { brief: true });
      };
      parts.appendChild(bm);
    }
    root.appendChild(parts);

    if (this.mode === 'mission') this.renderMissionBody(root);
    else if (this.mode === 'exercise') this.renderExerciseBody(root);
    else if (this.mode === 'build') this.renderBuildBody(root);
    else this.renderPracticeBody(root);

    var act = el('div', 'q-actions');
    var bMap = el('button', 'btn btn-sm', '☰ All units'); bMap.onclick = function () { self.showMap(); };
    var bNb = el('button', 'btn btn-sm', '📓 Notebook'); bNb.onclick = function () { self.showNotebook(u.id); };
    var bReset = el('button', 'btn btn-sm', '↺ Restart code');
    bReset.onclick = function () {
      if (!confirm(self.mode === 'build' ? 'Replace your shifrabot_mine.c with the model file from the START of this stage?' : 'Throw away your code here and start again from the beginning?')) return;
      if (self.mode === 'mission') { self.ide.loadCode(self.m.starter, 'm.' + self.m.id); store.set('m.' + self.m.id, self.m.starter); }
      else if (self.mode === 'exercise') { var st = PI.starter(self.x); self.ide.resetFiles('x.' + self.x.id); self.ide.loadCode(st, 'x.' + self.x.id, self.x.support); store.set('x.' + self.x.id, st); }
      else if (self.mode === 'build') { self.ide.resetFiles('b'); self.ide.loadCode(self.stage.prev, 'b', self.stage.prevFiles); store.set('b', self.stage.prev); }
      else { self.ide.resetFiles('p.' + u.id); self.ide.loadCode(u.practice.starter, 'p.' + u.id, u.practice.files); store.set('p.' + u.id, u.practice.starter); }
    };
    act.appendChild(bMap); act.appendChild(bNb); act.appendChild(bReset);
    if (this.mode === 'mission' && mrec.done) { var bD = el('button', 'btn btn-sm', '✦ What I learned'); bD.onclick = function () { self.debrief(true); }; act.appendChild(bD); }
    root.appendChild(act);
  };

  function starsInline(st) { return '<i class="q-mini-stars">' + st.map(function (s) { return s ? '★' : '☆'; }).join('') + '</i>'; }

  Q.renderSensors = function (root, sensors, fnName) {
    var self = this;
    Object.keys(sensors || {}).forEach(function (k) {
      var s = sensors[k], box = el('div', 'q-sensor'), v = self.sensorVals[k];
      var batt = k === 'battery';
      box.innerHTML = '<div class="q-sensor-top"><span>' + esc(s.label) + '</span>' + (batt ? '<span class="q-batt"><i></i></span>' : '<span class="q-therm"><i></i></span>') + '<b>' + v + s.unit + '</b></div>' +
        '<input type="range" min="' + s.min + '" max="' + s.max + '" value="' + v + '">' +
        '<div class="q-sub">' + esc(s.fn || fnName || 'read_battery()') + ' returns this value. Change it, then Run again.</div>';
      var inp = box.querySelector('input'), lab = box.querySelector('b'), bar = box.querySelector('i');
      function paint() {
        var x = self.sensorVals[k], pct = (x - s.min) / (s.max - s.min) * 100;
        lab.textContent = x + s.unit;
        bar.style.width = pct + '%';
        bar.style.background = batt ? (x < 20 ? '#FF3B3B' : x < 60 ? '#FFE83B' : '#39FF6A') : (x > 30 ? '#FF3B3B' : x < 10 ? '#4FC3F7' : '#39FF6A');
      }
      inp.oninput = function () { self.sensorVals[k] = +inp.value; paint(); };
      paint();
      root.appendChild(box);
    });
  };

  Q.renderPracticeBody = function (root) {
    var self = this, u = this.unit, pr = u.practice, ur = this.urec(u.id);
    if (!ur.learn) {
      var nudge = el('div', 'q-banner info', '📖 New here? Read the <b>Learn</b> cards first — 3 minutes, with examples you can run.');
      nudge.onclick = function () { self.showLesson(); };
      root.appendChild(nudge);
    }
    root.appendChild(el('div', 'q-goal', mdBlock(pr.intro)));
    this.renderSensors(root, pr.sensors);
    this.renderSteps(root, pr, ur);
    if (ur.done < pr.steps.length) return;
    var fin = el('div', 'q-banner ok', '✓ Practice complete!' + (u.mission ? ' The mission is open.' : ''));
    root.appendChild(fin);
    if (!ur.sol) {
      var bs = el('button', 'btn btn-sm', 'Compare with a model solution');
      bs.onclick = function () { ur.sol = true; self.save(); self.renderTab(); };
      root.appendChild(bs);
    } else root.appendChild(el('pre', 'q-sol', esc(pr.solution)));
  };
  Q.renderSteps = function (root, pr, ur) {
    var self = this;
    var running = this.r && !this.r.ended;
    root.appendChild(el('div', 'q-sec', 'Steps' + (running ? ' <span class="q-live">● running</span>' : '')));
    if (this.r && this.r.error && this.r.ended) root.appendChild(el('div', 'q-banner bad', '✖ Line ' + (this.r.error.line || '?') + ': ' + esc(this.r.error.message)));
    var list = el('div', 'q-objs');
    pr.steps.forEach(function (s, k) {
      var st = k < ur.done ? 'ok' : k === ur.done ? 'cur' : 'later';
      var row = el('div', 'q-obj q-step ' + st + (self.justDone != null && st === 'ok' && k >= (self.justDone - 3) && k < self.justDone ? ' pop' : ''));
      var h = '<span class="q-mark">' + (st === 'ok' ? '✓' : k + 1) + '</span><div class="q-otext">';
      if (st === 'later') h += '<span class="q-dim">' + md(s.short) + '</span>';
      else if (st === 'ok') h += md(s.text);
      else {
        h += '<div class="q-now">' + md(s.text) + '</div>';
        if (self.stepWhy && self.r && self.r.ended) h += '<div class="q-why">' + md(self.stepWhy) + '</div>';
        if (ur.hints[k]) h += '<div class="q-hint"><b>💡</b> ' + md(s.hint) + '</div>';
      }
      row.innerHTML = h + '</div>';
      if (st === 'cur' && !ur.hints[k]) {
        var bh = el('button', 'btn btn-sm q-hbtn', '💡 Hint');
        bh.onclick = function () { ur.hints[k] = 1; self.save(); self.renderTab(); sfx('blip', self); };
        row.querySelector('.q-otext').appendChild(bh);
      }
      list.appendChild(row);
    });
    root.appendChild(list);
    if (ur.done < pr.steps.length) root.appendChild(el('div', 'q-sub', 'Write the code for step ' + (ur.done + 1) + ', then press <b>▶ Run</b>. Steps you already passed stay green.'));
  };

  // ---- Build your own ShifraBot: blueprint, What/Why/When/How, picture, steps ----
  Q.blueprint = function (highlight) {
    var done = this.bdone(), built = PR.built(done).map(function (f) { return f.name; }), n = 0, off = 0, h = '';
    PR.fields.forEach(function (f) {
      var on = built.indexOf(f.name) >= 0, hi = highlight && highlight.indexOf(f.name) >= 0;
      if (on) n += f.size;
      h += '<div class="bp-f' + (on ? ' on' : '') + (hi ? ' hi' : '') + '" style="flex:' + (f.size === 16 ? 8 : 1) + '" title="' + f.name + ' · byte ' + off + (f.size > 1 ? '–' + (off + f.size - 1) : '') + '">' +
        '<span class="bp-o">' + off + '</span><span class="bp-n">' + ({ look_x: 'lx', look_y: 'ly', eye_open: 'open', eye_color: 'col', brightness: 'brt', effect: 'fx' }[f.name] || f.name) + '</span></div>';
      off += f.size;
    });
    var whole = done.indexOf('struct') >= 0;
    return '<div class="bp' + (whole ? ' whole' : '') + '"><div class="bp-top"><b>Your ShifraBot</b><span>' + n + ' / 23 bytes built' + (whole ? ' · one struct ✓' : '') + '</span></div><div class="bp-row">' + h + '</div></div>';
  };
  Q.renderBuildBody = function (root) {
    var self = this, s = this.stage, ur = this.brec(s.id);
    var head = el('div', 'b-head', '<span class="b-n">STAGE ' + s.n + ' / ' + PR.stages.length + '</span><b>' + esc(s.title) + '</b><code>' + PR.file + '</code>');
    root.appendChild(head);
    var bp = el('div'); bp.innerHTML = this.blueprint(s.builds); root.appendChild(bp);
    root.appendChild(el('div', 'q-goal', mdBlock(s.intro)));
    var w = el('div', 'b-4w');
    [['What', 'what', '?'], ['Why', 'why', '!'], ['When', 'when', '⏱'], ['How', 'how', '⚙']].forEach(function (q) {
      w.appendChild(el('div', 'b-w b-' + q[1], '<div class="b-wh"><i>' + q[2] + '</i>' + q[0] + '</div><div>' + md(s.w[q[1]]) + '</div>'));
    });
    root.appendChild(w);
    if (s.art) root.appendChild(el('pre', 'q-art b-art', esc(s.art)));
    if (s.viz && ShifraBot.Viz) { var vz = el('div', 'l-viz'); root.appendChild(vz); try { ShifraBot.Viz.widget(s.viz, vz, { showFace: function (b) { self.o.showFace(b); } }); } catch (e) { vz.remove(); } }
    var tb = el('div', 'b-tools');
    var bt = el('button', 'btn btn-sm', '🎞 Step through my file');
    var tbox = el('div', 'l-trace');
    bt.onclick = function () {
      if (self.tracePlayer) { self.tracePlayer.stop(); self.tracePlayer = null; }
      var t = ShifraBot.Viz.trace(self.ide.code(), { max: 400 });
      if (t.compileErrors) { tbox.innerHTML = '<div class="q-banner bad">✖ Fix the compile error first — press ▶ Run to see it.</div>'; return; }
      tbox.innerHTML = '';
      self.tracePlayer = ShifraBot.Viz.player(tbox, t, self.ide.ed, { showFace: function (b) { self.o.showFace(b); } });
    };
    if (!s.refFiles) tb.appendChild(bt);
    if (!s.refFiles) tb.appendChild(el('span', 'q-sub', 'Your whole file, statement by statement: every variable as bytes, with the robot following.'));
    root.appendChild(tb); root.appendChild(tbox);
    this.renderSensors(root, s.sensors);
    this.renderSteps(root, s, ur);
    var lost = el('details', 'b-lost');
    lost.innerHTML = '<summary>' + (ur.practice ? '✓ Stage done — compare with the model file' : 'Lost? See the model file') + '</summary>';
    var bl = el('button', 'btn btn-sm', '↺ Load the model file from the start of this stage');
    bl.onclick = function () { if (confirm('Replace your files with the model files from the start of this stage?')) { self.ide.resetFiles('b'); self.ide.loadCode(s.prev, 'b', s.prevFiles); store.set('b', s.prev); } };
    if (s.n > 1) lost.appendChild(bl);
    if (ur.practice) {
      lost.appendChild(el('pre', 'q-sol', '<b>// ' + PR.file + '</b>\n' + esc(s.ref)));
      for (var fn in (s.refFiles || {})) lost.appendChild(el('pre', 'q-sol', '<b>' + (/akefile/.test(fn) ? '# ' : '// ') + esc(fn) + '</b>\n' + esc(s.refFiles[fn])));
    }
    else lost.appendChild(el('div', 'q-sub', 'The model file after this stage opens here once you finish it. Your file may look different — that’s fine, as long as the steps are green.'));
    root.appendChild(lost);
    if (ur.practice) {
      var nx = PR.stages[s.n], xs = PI.of(s.unit), u = this.unit;
      var bar = el('div', 'x-bar');
      bar.appendChild(el('span', 'q-banner ok', '✓ Stage ' + s.n + ' done — your ShifraBot grew.'));
      root.appendChild(bar);
      var bn = el('button', 'btn btn-sm btn-primary', xs.length ? '⚔ Exercises ▶' : u.mission ? '★ Mission ▶' : 'Next unit ▶');
      bn.onclick = function () { if (xs.length) self.openUnit(u.id, 'exercise'); else if (u.mission) self.openMission(u.mission, { brief: true }); else { var nu = UNITS[self.uindex(u) + 1]; if (nu) self.openUnit(nu.id, 'auto'); else self.showMap(); } };
      root.appendChild(bn);
      if (nx) root.appendChild(el('div', 'q-sub', 'Next stage: <b>' + esc(nx.title) + '</b> — in Unit ' + (UNITS.indexOf(LS.byId(nx.unit)) + 1) + ' · ' + esc(LS.byId(nx.unit).title) + '.'));
    }
  };
  Q.buildComplete = function () {
    var self = this, s = this.stage, built = PR.built(this.bdone()).reduce(function (a, f) { return a + f.size; }, 0), last = s.n === PR.stages.length;
    this.o.effects.rise({ x: 0.5, cls: 'fx-xl fx-glow', color: '#FFB74D', text: last ? 'YOUR ShifraBot IS COMPLETE' : 'STAGE ' + s.n + ' BUILT', sub: s.title + ' · ' + built + ' / 23 bytes', dur: 4000 });
    ['#FFB74D', '#00E5FF', '#39FF6A'].forEach(function (c, k) { self.o.effects.burst(0.3 + k * 0.2, c, 10); });
    this.renderAll();
    this.toast(last ? 'Every byte of the robot’s face comes from your code — now a real project, built with make.' : 'Stage ' + s.n + ' done. ' + (PR.stages[s.n] ? 'Next piece: “' + PR.stages[s.n].title + '” in a later unit.' : ''), '');
  };


  // ---- exercise: the subject, ⚖ Submit, the grader's trace ----
  Q.renderExerciseBody = function (root) {
    var self = this, x = this.x, u = this.unit, rec = this.xrec(x.id), xs = PI.of(u.id);
    var list = el('div', 'x-list');
    xs.forEach(function (e) {
      var xr = self.p.x[e.id] || {};
      var b = el('button', 'x-tab' + (e === x ? ' on' : '') + (xr.ok ? ' ok' : xr.tries ? ' ko' : ''), 'ex' + e.n + (xr.ok ? ' ✓' : xr.tries ? ' ✗' : ''));
      b.title = e.name;
      b.onclick = function () { if (e !== x) self.openExercise(e.id); };
      list.appendChild(b);
    });
    root.appendChild(list);
    var sub = el('div', 'x-subject');
    var h = '<div class="x-row"><span>Exercise ' + x.n + '</span><b>' + esc(x.name) + '</b></div>' +
      '<div class="x-row"><span>Turn-in file</span><code>' + esc(x.file) + '</code></div>' +
      (x.kind === 'make' ? '' : '<div class="x-row"><span>Allowed functions</span><code>' + (x.allowed.length ? esc(x.allowed.join(', ')) : 'none') + '</code></div>') +
      (x.kind === 'func' ? '<div class="x-row"><span>Prototype</span><code>' + esc(x.proto) + '</code></div>' : '<div class="x-row"><span>Turn in</span><code>' + (x.kind === 'header' ? 'a header (the Grader brings its own main.c)' : x.kind === 'make' ? 'a Makefile (the Grader runs make, make clean, make fclean, make re)' : 'a program (with main)') + '</code></div>') +
      '<div class="x-text">' + mdBlock(x.text) + '</div>' + (x.example ? '<pre class="x-ex">' + esc(x.example) + '</pre>' : '');
    sub.innerHTML = h;
    root.appendChild(sub);
    if (x.kind === 'prog' && x.tests.some(function (t) { return t.args; })) {
      var ab = el('div', 'x-args', '<span>$> ./' + esc(x.name) + '</span>');
      var inp = el('input'); inp.value = (this.xArgs[x.id] || []).join(' '); inp.spellcheck = false; inp.placeholder = 'arguments for ▶ Run';
      inp.oninput = function () { self.xArgs[x.id] = inp.value.trim() ? inp.value.trim().split(/\s+/) : []; };
      ab.appendChild(inp);
      root.appendChild(ab);
    }
    var bar = el('div', 'x-bar');
    var bs = el('button', 'btn btn-primary', '⚖ Submit to the Grader');
    bs.onclick = function () { self.submit(); };
    bar.appendChild(bs);
    bar.appendChild(el('span', 'q-sub', rec.ok ? '✓ OK' + (rec.tries ? ' · ' + rec.tries + ' submission' + (rec.tries > 1 ? 's' : '') : '') : rec.tries ? rec.tries + ' submission' + (rec.tries > 1 ? 's' : '') + ', not OK yet' : 'Not submitted yet'));
    root.appendChild(bar);
    var last = this.xLast[x.id];
    if (last) {
      var pre = el('div', 'x-trace');
      last.lines.forEach(function (l) { pre.appendChild(el('div', 'x-l ' + l.k, esc(l.s))); });
      root.appendChild(pre);
      if (last.ok) {
        var i = xs.indexOf(x), nx = xs[i + 1];
        var bn = el('button', 'btn btn-sm btn-primary', nx ? 'Next: ex' + nx.n + ' · ' + esc(nx.name) + ' ▶' : (u.mission ? '★ Mission ▶' : 'All units ☰'));
        bn.onclick = function () { if (nx) self.openExercise(nx.id); else if (u.mission) self.openMission(u.mission, { brief: true }); else self.showMap(); };
        root.appendChild(bn);
      }
    }
    root.appendChild(el('div', 'q-sub x-rules', 'No hints here. Use only the allowed functions · a function exercise has **no main** (the Grader brings its own; test with your own main, then comment it out) · every warning is an error · your output is compared byte by byte with a reference solution, on tests you don’t see. Stuck? Go back to 📖 Learn.'.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')));
  };

  Q.renderMissionBody = function (root) {
    var self = this, m = this.m, rec = this.rec(m.id);
    var top = el('div', 'q-mhead', '<span class="q-micon">' + m.icon + '</span><b>' + esc(m.title) + '</b>' + starsHtml(rec.stars));
    root.appendChild(top);
    root.appendChild(el('div', 'q-goal', '<b>Goal</b> ' + md(m.goal)));
    var replay = el('button', 'btn btn-sm q-replay', '▶ Replay briefing');
    replay.onclick = function () { self.brief(); };
    root.appendChild(replay);
    this.renderSensors(root, m.sensors);

    if (m.moves) {
      var mv = el('div', 'q-moves');
      m.moves.forEach(function (x, n) {
        mv.innerHTML += '<div class="q-move"><span class="q-idx">[' + n + ']</span><span class="q-glyph" style="color:' + Face.PALETTE[x[1]] + '">' + GLYPH[x[0]] + '</span>' +
          '<span class="q-mlab">' + Face.MOOD_NAMES[x[0]] + '<br>' + Face.PALETTE_NAMES[x[1]] + '</span></div>';
      });
      root.appendChild(el('div', 'q-sec', 'The 6 moves'));
      root.appendChild(mv);
    }

    var running = this.r && !this.r.ended;
    root.appendChild(el('div', 'q-sec', 'Objectives' + (running ? ' <span class="q-live">● checking live</span>' : '')));
    if (this.compileError) root.appendChild(el('div', 'q-banner bad', '✖ The code doesn’t compile yet. Click the red message in the Output to jump to the line.'));
    else if (this.r && this.r.error) root.appendChild(el('div', 'q-banner bad', '✖ Line ' + (this.r.error.line || '?') + ': ' + esc(this.r.error.message)));
    var list = el('div', 'q-objs');
    var items = this.ev ? this.ev.items : m.objectives.map(function (o) { return { text: o.text, state: 'pending', cases: !!o.cases, why: o.cases ? 'Tested with ' + o.cases.length + ' values when your program ends.' : '' }; });
    items.forEach(function (it) {
      var st = self.itemState(it), row = el('div', 'q-obj ' + st + (it.fresh ? ' pop' : ''));
      var showWhy = it.why && (st === 'fail' || (st === 'pending' && (m.live || it.cases)));
      row.innerHTML = '<span class="q-mark">' + (st === 'ok' ? '✓' : st === 'fail' ? '✗' : '') + '</span><div class="q-otext">' + md(it.text) +
        (showWhy ? '<div class="q-why">' + md(it.why) + '</div>' : '') +
        (it.results ? '<div class="q-cases">' + it.results.map(function (c) { return '<span class="' + (c.ok ? 'ok' : 'fail') + '">' + (c.ok ? '✓ ' : '✗ ') + esc(c.label) + '</span>'; }).join('') + '</div>' : '') + '</div>';
      list.appendChild(row);
    });
    root.appendChild(list);
    if (!this.r && !this.compileError) root.appendChild(el('div', 'q-sub', 'Press <b>▶ Run</b> — the goals are checked while your program runs.'));

    if ((m.rules || []).length) {
      root.appendChild(el('div', 'q-sec', 'Rules'));
      var rules = this.ev ? this.ev.rules : m.rules.map(function (x) { return { text: x.msg, ok: true }; });
      rules.forEach(function (ru) { root.appendChild(el('div', 'q-rule' + (ru.ok ? '' : ' broken'), (ru.ok ? '🔒 ' : '⛔ ') + md(ru.text))); });
    }

    root.appendChild(el('div', 'q-sec', 'Hints'));
    for (var k = 0; k < Math.min(rec.hints, m.hints.length); k++) root.appendChild(el('div', 'q-hint', '<b>' + (k + 1) + '</b> ' + md(m.hints[k])));
    if (rec.sol) root.appendChild(el('pre', 'q-sol', esc(m.solution)));
    var hb = el('div', 'q-hint-bar');
    if (rec.hints < m.hints.length) {
      var bh = el('button', 'btn btn-sm', '💡 Get a hint (' + (m.hints.length - rec.hints) + ' left)');
      bh.onclick = function () { rec.hints++; self.save(); self.renderTab(); sfx('blip', self); };
      hb.appendChild(bh);
      if (rec.hints >= 1 && !rec.done) hb.appendChild(el('span', 'q-sub', 'More than 1 hint costs the ★ for “solved alone”.'));
    } else if (!rec.sol) {
      var bs = el('button', 'btn btn-sm', 'Show a solution');
      bs.onclick = function () { if (confirm('Show a complete solution? Try once more first — you learn the most from the last step!')) { rec.sol = true; self.save(); self.renderTab(); } };
      hb.appendChild(bs);
    }
    root.appendChild(hb);
  };

  function starsHtml(st, big) {
    return '<div class="q-stars' + (big ? ' big' : '') + '">' + st.map(function (s, i) {
      return '<span class="' + (s ? 'on' : '') + '" title="' + ['Mission complete', 'Solved with at most 1 hint', 'Checkpoint question right first time'][i] + '">★</span>';
    }).join('') + '</div>';
  }

  Q.toast = function (text, cls) {
    var t = el('div', 'q-toast ' + (cls || ''), esc(text));
    this.o.stage.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 2800);
    setTimeout(function () { t.remove(); }, 3400);
  };
  Q.shake = function () { var h = this.o.hud; h.classList.remove('shake'); void h.offsetWidth; h.classList.add('shake'); };

  // ---------------- modals ----------------
  Q.modal = function (cls, build) {
    this.closeModal();
    var back = el('div', 'q-back ' + cls), self = this;
    var card = el('div', 'q-card');
    back.appendChild(card);
    build(card);
    back.addEventListener('mousedown', function (e) { if (e.target === back && !/q-brief|q-lesson/.test(back.className)) self.closeModal(); });
    this.o.modal.appendChild(back);
    this.cur = back;
    return card;
  };
  Q.closeModal = function () { if (this.cur) { this.cur.remove(); this.cur = null; } clearTimeout(this.typeT); this.briefNext = null; this.lessonKey = null; if (this.tracePlayer) { this.tracePlayer.stop(); this.tracePlayer = null; } };
  Q.key = function (e) {
    if (!this.cur) return;
    var typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === 'Escape') { if (this.cur.classList.contains('q-brief') && this.briefNext) this.briefEnd(); else this.closeModal(); e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && !typing && this.cur.classList.contains('q-brief') && this.briefNext) { e.preventDefault(); this.briefNext(); }
    else if (this.lessonKey && !typing) this.lessonKey(e);
  };

  // ---- the course map ----
  Q.showMap = function () {
    var self = this;
    this.modal('q-map', function (card) {
      var top = el('div', 'q-map-top');
      top.innerHTML = '<div><div class="q-map-title">ShifraBot · LEARN C</div><div class="q-sub">' + UNITS.length + ' units · ' + PI.all.length + ' exercises · from your first write() to hacking memory</div></div>' +
        '<div class="q-rank"><div class="q-sub">Rank</div><b>' + esc(self.rank()) + '</b><div class="q-total">★ ' + self.points() + ' / ' + self.maxPoints() + '</div></div>';
      card.appendChild(top);
      if (!self.p.seenWelcome) {
        card.appendChild(el('div', 'q-welcome', 'Every unit has up to 5 parts: <b>📖 Learn</b> — short cards with code you can run on me · <b>🛠 Practice</b> — guided steps, checked automatically · <b>🔧 Build ShifraBot</b> — one piece of your own ShifraBot, in one file that grows from empty · <b>⚔ Exercises</b> — subjects without hints, graded by the Grader · <b>★ Mission</b> — a challenge with up to 3 stars. ' +
          'Everything you must remember goes into your <b>📓 Notebook</b>.'));
        self.p.seenWelcome = true; self.save();
      }
      var grid = el('div', 'q-grid');
      UNITS.forEach(function (u, i) {
        var ur = self.p.u[u.id] || {}, open = self.unitOpen(i), cur = self.unit === u, mr = u.mission ? (self.p.m[u.mission] || { stars: [false, false, false] }) : null;
        var c = el('button', 'q-node' + (open ? '' : ' locked') + (self.unitDone(u) ? ' done' : '') + (cur ? ' cur' : ''));
        c.innerHTML = '<div class="q-node-n">' + (i + 1) + '</div><div class="q-node-icon">' + (open ? u.icon : '🔒') + '</div>' +
          '<div class="q-node-title">' + esc(u.title) + '</div><div class="q-node-topic">' + esc(u.topic) + '</div>' +
          '<div class="q-node-prog"><span class="' + (ur.learn ? 'on' : '') + '" title="Learn">📖' + (ur.learn ? '✓' : '') + '</span><span class="' + (ur.practice ? 'on' : '') + '" title="Practice">🛠 ' + (ur.done || 0) + '/' + u.practice.steps.length + '</span>' +
          (PR.of(u.id) ? '<span class="' + (self.brec(PR.of(u.id).id).practice ? 'on' : '') + '" title="Build your own ShifraBot">🔧</span>' : '') +
          (PI.of(u.id).length ? '<span class="' + (self.xdone(u.id) === PI.of(u.id).length ? 'on' : '') + '" title="Exercises">⚔ ' + self.xdone(u.id) + '/' + PI.of(u.id).length + '</span>' : '') +
          (mr ? '<span class="q-node-stars" title="Mission">' + mr.stars.map(function (s) { return s ? '★' : '☆'; }).join('') + '</span>' : '') + '</div>';
        c.onclick = function () {
          if (!open) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); sfx('fail', self); return; }
          sfx('open', self);
          self.openUnit(u.id, 'auto');
          if (!self.cur || !self.cur.classList.contains('q-lesson')) self.closeModal();
        };
        grid.appendChild(c);
      });
      card.appendChild(grid);
      var foot = el('div', 'q-foot');
      var bNb = el('button', 'btn btn-sm', '📓 Notebook'); bNb.onclick = function () { self.showNotebook(); };
      var bFree = el('button', 'btn btn-sm', self.unit ? 'Leave the course · free play' : 'Free play');
      bFree.onclick = function () { if (self.unit) self.exit(); else self.closeModal(); };
      var bReset = el('button', 'btn btn-sm q-danger', 'Reset progress');
      bReset.onclick = function () {
        if (!confirm('Delete all progress, stars and saved code of the course on this computer?')) return;
        LIST.forEach(function (m) { try { localStorage.removeItem('shifra.m.' + m.id); } catch (e) {} });
        UNITS.forEach(function (u) { try { localStorage.removeItem('shifra.p.' + u.id); } catch (e) {} });
        PI.all.forEach(function (x) { try { localStorage.removeItem('shifra.x.' + x.id); } catch (e) {} });
        try { localStorage.removeItem('shifra.b'); } catch (e) {}
        self.p = { v: 2, m: {}, u: {}, x: {}, b: {}, cur: null, seen: true }; self.save(); self.xLast = {};
        self.exit();
        self.showMap();
      };
      var bClose = el('button', 'btn btn-sm btn-primary', 'Close'); bClose.onclick = function () { self.closeModal(); };
      foot.appendChild(bReset); foot.appendChild(bNb); foot.appendChild(el('span', 'spacer q-ver', 'ShifraBot v' + ShifraBot.VERSION)); foot.appendChild(bFree); foot.appendChild(bClose);
      card.appendChild(foot);
    });
  };

  // ---- notebook: everything to remember, unit by unit ----
  Q.showNotebook = function (focusId) {
    var self = this;
    this.modal('q-notebook', function (card) {
      var h = '<div class="q-map-top"><div><div class="q-map-title">📓 NOTEBOOK</div><div class="q-sub">The key facts of every unit you have read. Read it again before a test!</div></div></div>';
      UNITS.forEach(function (u, i) {
        var ur = self.p.u[u.id], got = ur && ur.learn;
        h += '<div class="q-nb-unit' + (got ? '' : ' locked') + '" id="nb-' + u.id + '"><div class="q-nb-h"><span>' + u.icon + '</span> Unit ' + (i + 1) + ' · ' + esc(u.title) + '</div>' +
          (got ? '<ul>' + u.remember.map(function (x) { return '<li>' + md(x) + '</li>'; }).join('') + '</ul>' : '<div class="q-sub">Read the Learn cards of this unit to fill this page.</div>') + '</div>';
      });
      h += '<div class="q-foot"><button class="btn btn-sm q-print">🖨 Print</button><span class="spacer"></span><button class="btn btn-sm btn-primary q-close">Close</button></div>';
      card.innerHTML = h;
      card.querySelector('.q-print').onclick = function () { window.print(); };
      card.querySelector('.q-close').onclick = function () { self.closeModal(); };
    });
    if (focusId) { var t = document.getElementById('nb-' + focusId); if (t) t.scrollIntoView({ block: 'center' }); }
  };

  // ---- Learn: the lesson reader ----
  Q.showLesson = function (startAt) {
    var self = this, u = this.unit, i = this.uindex(u), ur = this.urec(u.id);
    var pages = [];
    // quick recall: 2 questions from earlier units (retrieval practice), only before the first read
    if (i > 0 && !ur.learn) {
      var pool = [];
      UNITS.slice(0, i).forEach(function (pu) { pu.learn.forEach(function (c) { if (c.predict) pool.push({ unit: pu, card: c }); }); });
      var picks = [];
      while (pool.length && picks.length < 2) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      if (picks.length) pages.push({ recall: picks });
    }
    u.learn.forEach(function (c) { pages.push({ card: c }); });
    pages.push({ remember: true });
    var at = startAt || 0;

    var card = this.modal('q-lesson', function () {});
    var playing = null;
    function go(n) {
      at = Math.max(0, Math.min(pages.length - 1, n));
      render();
    }
    function render() {
      var pg = pages[at];
      self.stopPlayback();
      if (self.tracePlayer) { self.tracePlayer.stop(); self.tracePlayer = null; }
      card.innerHTML = '';
      var top = el('div', 'l-top', '<span class="q-num">UNIT ' + (i + 1) + '</span><span class="q-topic">📖 Learn · ' + esc(u.topic) + '</span><span class="spacer"></span>' +
        '<span class="l-count">' + (at + 1) + ' / ' + pages.length + '</span><button class="q-mute l-x" title="Close (Esc)">✕</button>');
      card.appendChild(top);
      top.querySelector('.l-x').onclick = function () { self.closeModal(); };
      var body = el('div', 'l-body');
      card.appendChild(body);
      if (pg.recall) renderRecall(body, pg.recall);
      else if (pg.remember) renderRemember(body);
      else renderCard(body, pg.card);
      var foot = el('div', 'l-foot');
      var back = el('button', 'btn btn-sm', '◂ Back'); back.disabled = at === 0; back.onclick = function () { go(at - 1); };
      var dots = el('span', 'q-dots', pages.map(function (x, k) { return '<i class="' + (k <= at ? 'on' : '') + '"></i>'; }).join(''));
      var next = el('button', 'btn btn-sm btn-primary', pg.remember ? 'Start practice ▶' : 'Next ▸');
      next.onclick = function () {
        if (!pg.remember) { go(at + 1); sfx('blip', self); return; }
        ur.learn = true; self.save();
        self.closeModal();
        if (self.mode !== 'practice') self.openPractice(); else self.renderAll();
        self.o.showTab('mission');
        self.toast('Practice: step 1 is in the Lesson tab →', '');
        self.o.focusCode();
      };
      foot.appendChild(back); foot.appendChild(dots); foot.appendChild(el('span', 'spacer')); foot.appendChild(next);
      card.appendChild(foot);
      body.scrollTop = 0;
    }
    function renderCard(body, c) {
      body.appendChild(el('h2', 'l-title', md(c.t)));
      body.appendChild(el('div', 'l-text', mdBlock(c.b)));
      if (c.art) body.appendChild(el('pre', 'l-art', esc(c.art)));
      if (c.viz) {
        var vz = el('div', 'l-viz');
        body.appendChild(vz);
        ShifraBot.Viz.widget(c.viz, vz, { showFace: function (b) { self.stopPlayback(); if (self.ide.active()) self.ide.stop(true); self.o.showFace(b); } });
      }
      if (!c.code) {
        if (c.predict) body.appendChild(predictBox(c.predict, null));
        return;
      }
      var lines = c.code.split('\n').length;
      if (c.args) body.appendChild(el('div', 'l-args', '<span>$></span> ./a.out ' + esc(c.args.join(' ')) + '<i>  ← the words main receives in argv</i>'));
      var edBox = el('div', 'l-ed');
      edBox.style.height = Math.min(lines * 20 + 18, 340) + 'px';
      body.appendChild(edBox);
      // a card with several files: tabs above its editor, each file keeps its edits
      var mainN = c.main || 'main.c', fcur = null, fon = mainN, ftabs = null;
      if (c.files) {
        fcur = {}; fcur[mainN] = c.code;
        for (var fk in c.files) fcur[fk] = c.files[fk];
        ftabs = el('div', 'ide-tabs l-ftabs');
        body.insertBefore(ftabs, edBox);
        var fl = Object.keys(fcur).map(function (n) { return fcur[n].split('\n').length; });
        edBox.style.height = Math.min(Math.max.apply(null, fl) * 20 + 18, 340) + 'px';
      }
      var ed = new ShifraBot.Editor(edBox, {});
      ed.setValue(c.code);
      function drawFtabs() {
        if (!ftabs) return;
        ftabs.innerHTML = '';
        Object.keys(fcur).forEach(function (n) {
          var t = el('button', 'ide-tab' + (n === fon ? ' on' : ''), '<span>' + esc(n) + '</span>');
          t.onclick = function () { fcur[fon] = ed.value(); fon = n; ed.realTabs = /akefile$/.test(n); ed.setValue(fcur[n]); ed.setError(null); drawFtabs(); };
          ftabs.appendChild(t);
        });
      }
      drawFtabs();
      function snippetSrc() { if (!fcur) return ed.value(); fcur[fon] = ed.value(); return fcur[mainN]; }
      var bar = el('div', 'l-run');
      var bRun = el('button', 'btn btn-sm btn-primary', '▶ Run on ShifraBot');
      var bTrace = el('button', 'btn btn-sm l-tbtn', '🎞 Step through memory');
      var bReset = el('button', 'btn btn-sm', '↺ Reset');
      bar.appendChild(bRun);
      if (c.expect !== 'compile' && !c.files) bar.appendChild(bTrace);
      bar.appendChild(bReset);
      bar.appendChild(el('span', 'q-sub', 'Change the code and run it again.'));
      var out = el('div', 'l-out'), tbox = el('div', 'l-trace');
      var pbox = c.predict ? predictBox(c.predict, function () { bRun.disabled = false; bTrace.disabled = false; run(); if (c.trace) trace(); }) : null;
      if (pbox) { body.appendChild(pbox); bRun.disabled = true; bTrace.disabled = true; bRun.title = bTrace.title = 'Predict first!'; }
      body.appendChild(bar);
      body.appendChild(out);
      body.appendChild(tbox);
      if (c.trace && !c.predict) bTrace.classList.add('pulse');
      function run() { bRun.classList.remove('pulse'); var s = snippetSrc(); self.runSnippet(s, out, c.args, fcur, mainN); }
      // the memory movie: every statement, every byte
      function trace() {
        bTrace.classList.remove('pulse');
        if (self.tracePlayer) self.tracePlayer.stop();
        self.stopPlayback();
        if (self.ide.active()) self.ide.stop(true);
        var t = ShifraBot.Viz.trace(ed.value(), { args: c.args });
        if (t.compileErrors) { self.runSnippet(ed.value(), out, c.args); tbox.innerHTML = ''; return; }
        tbox.innerHTML = '';
        tbox.appendChild(el('div', 'l-kind', '🎞 Memory, step by step · ◀ ▶ or the arrow keys · the highlighted line runs next'));
        var holder = el('div');
        tbox.appendChild(holder);
        self.tracePlayer = ShifraBot.Viz.player(holder, t, ed, { showFace: function (b) { self.o.showFace(b); } });
        tbox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      bRun.onclick = run;
      bTrace.onclick = trace;
      bReset.onclick = function () { if (fcur) { fcur = null; fcur = {}; fcur[mainN] = c.code; for (var k in c.files) fcur[k] = c.files[k]; fon = mainN; drawFtabs(); } ed.setValue(c.code); ed.setCurrent(null); out.innerHTML = ''; tbox.innerHTML = ''; if (self.tracePlayer) self.tracePlayer.stop(); };
    }
    // a multiple-choice "predict first" box; onAnswer runs after the first answer
    function predictBox(p, onAnswer) {
      var box = el('div', 'l-predict'), done = false;
      box.appendChild(el('div', 'l-ptag', '🤔 Predict first'));
      box.appendChild(el('div', 'q-q', md(p.q)));
      var opts = el('div', 'q-opts'), why = el('div', 'q-qwhy');
      p.o.forEach(function (o, k) {
        var b = el('button', 'q-opt', md(o));
        b.onclick = function () {
          if (done) return;
          done = true;
          var ok = k === p.a;
          b.classList.add(ok ? 'ok' : 'bad');
          opts.children[p.a].classList.add('ok');
          why.innerHTML = (ok ? '<b>Right!</b> ' : '<b>Not quite.</b> ') + md(p.why) + (onAnswer ? '<div class="q-sub">Now watch it run ↓</div>' : '');
          sfx(ok ? 'ok' : 'fail', self);
          if (onAnswer) setTimeout(onAnswer, 350);
        };
        opts.appendChild(b);
      });
      box.appendChild(opts); box.appendChild(why);
      return box;
    }
    function renderRecall(body, picks) {
      body.appendChild(el('h2', 'l-title', 'Quick recall'));
      body.appendChild(el('div', 'l-text', '<p>Before we start: two questions from earlier units. Remembering on purpose is the best way to make it stick.</p>'));
      picks.forEach(function (pk) {
        var b = predictBox(pk.card.predict, null);
        b.querySelector('.l-ptag').textContent = '↺ From unit ' + (self.uindex(pk.unit) + 1) + ' · ' + pk.unit.title;
        if (pk.card.code) b.insertBefore(el('pre', 'l-art', esc(pk.card.code)), b.children[1]);
        body.appendChild(b);
      });
    }
    function renderRemember(body) {
      body.appendChild(el('h2', 'l-title', '📓 Remember'));
      body.appendChild(el('div', 'l-text', '<p>These go into your Notebook. Say them in your own words before you continue.</p>'));
      body.appendChild(el('ul', 'l-remember', u.remember.map(function (x) { return '<li>' + md(x) + '</li>'; }).join('')));
      body.appendChild(el('div', 'q-sub', 'Next: <b>🛠 Practice</b> — ' + u.practice.steps.length + ' guided steps' + (u.mission ? ', then the mission <b>' + esc(MS.byId(u.mission).title) + '</b>.' : '.')));
    }
    this.lessonKey = function (e) {
      if (e.key === 'ArrowRight') { var n = card.querySelector('.l-foot .btn-primary'); if (n && !pages[at].remember) go(at + 1); }
      else if (e.key === 'ArrowLeft') go(at - 1);
    };
    render();
  };

  // run a Learn example without the editor: output under the card, the face animates on the robot
  Q.runSnippet = function (src, out, args, files, main) {
    var multi = files && ShifraBot.Linker.isMulti(files);
    var res = multi ? ShifraBot.Linker.build(files, main) : ShifraBot.C.compile(src), h = '';
    var at = function (e) { return e.kind === 'link' ? 'Linker: ' : e.line ? (e.file ? esc(e.file) + ':' + (e.line | 0) : 'Line ' + (e.line | 0)) + ': ' : ''; };
    var GS = ShifraBot.GccSays;
    var gcc = function (e) {   // what gcc prints for the same mistake (gccsay.js)
      var g = GS && GS.lookup(e, e.file && files && files[e.file] != null ? files[e.file] : src, e.file || main || 'main.c');
      return g ? '<div class="con-gcc"><span class="con-gcc-tag">gcc says</span><code>' + esc(g) + '</code></div>' : '';
    };
    out.innerHTML = '';
    if (!res.ok) {
      res.errors.slice(0, 3).forEach(function (e) {
        h += '<div class="con-msg error"><div class="con-head">✖ ' + at(e) + esc(e.message) + '</div>' + (e.hint ? '<div class="con-hint">' + esc(e.hint) + '</div>' : '') + gcc(e) + '</div>';
      });
      var link = res.errors[0] && res.errors[0].kind === 'link';
      out.innerHTML = '<div class="l-kind bad">' + (link ? 'Every file compiled — but the LINKER failed. Nothing ran' : 'Compile error — nothing ran') + '</div>' + h;
      sfx('fail', this);
      return;
    }
    (res.warnings || []).forEach(function (w) { h += '<div class="con-msg warn"><div class="con-head">▲ ' + at(w) + esc(w.message) + '</div>' + (w.hint ? '<div class="con-hint">' + esc(w.hint) + '</div>' : '') + gcc(w) + '</div>'; });
    var r = MS.runHeadless(src, { maxSteps: 400000, args: args, files: files, main: main });
    if (r.err) h += '<pre class="con-out con-err">' + esc(r.err) + '</pre>';
    if (r.out) h += '<pre class="con-out">' + esc(r.out) + '</pre>';
    r.notes.forEach(function (n) { h += '<div class="con-msg note"><div class="con-head">● ' + (n.line ? 'Line ' + n.line + ': ' : '') + esc(n.msg) + '</div></div>'; });
    if (r.error) h += '<div class="con-msg error"><div class="con-head">✖ ' + (r.error.file ? esc(r.error.file) + ':' : 'Line ') + ((r.error.line | 0) || '?') + ': ' + esc(r.error.message) + '</div>' + (r.error.hint ? '<div class="con-hint">' + esc(r.error.hint) + '</div>' : '') + '</div>';
    if (r.waiting) h += '<div class="q-sub">This program waits for a touch — copy it into the editor to try it with the robot.</div>';
    if (r.timeout) h += '<div class="q-sub">Stopped: this program runs too long for a quick example.</div>';
    var kind = r.error ? '<div class="l-kind bad">Runtime error — it stopped on line ' + (r.error.line || '?') + '</div>' : '<div class="l-kind">Output' + (r.frames.length > 1 ? ' · watch ShifraBot ↗' : '') + '</div>';
    out.innerHTML = kind + (h || '<div class="q-sub">(nothing printed)</div>');
    this.playFrames(r.frames);
  };
  Q.stopPlayback = function () { this.playT.forEach(clearTimeout); this.playT = []; };
  Q.playFrames = function (frames) {
    var self = this;
    this.stopPlayback();
    if (frames.length < 2) return;
    if (this.ide.active()) this.ide.stop(true);
    var total = frames[frames.length - 1].t, k = total > 12000 ? 12000 / total : 1;
    frames.forEach(function (fr) { self.playT.push(setTimeout(function () { self.o.showFace(fr.b); }, fr.t * k)); });
  };

  // ---- mission briefing: ShifraBot talks, one line at a time ----
  Q.brief = function () {
    var self = this, m = this.m, line = 0;
    this.introFace(m);
    var card = this.modal('q-brief', function (card) {
      card.innerHTML = '<div class="q-brief-tag">ShifraBot <span>· unit ' + (self.uindex(self.unit) + 1) + ' mission · ' + esc(m.topic) + '</span></div><div class="q-brief-title">' + esc(m.title) + '</div>' +
        '<div class="q-say"></div><div class="q-brief-foot"><span class="q-dots"></span><span class="spacer"></span><button class="btn btn-sm q-skip">Skip</button><button class="btn btn-sm btn-primary q-next">Next ▸</button></div>';
    });
    var say = card.querySelector('.q-say'), next = card.querySelector('.q-next'), dots = card.querySelector('.q-dots');
    card.querySelector('.q-skip').onclick = function () { self.briefEnd(); };
    function show(n) {
      clearTimeout(self.typeT);
      dots.innerHTML = m.brief.map(function (x, k) { return '<i class="' + (k <= n ? 'on' : '') + '"></i>'; }).join('');
      var full = md(m.brief[n]), plain = el('div', null, full).textContent, k = 0;
      next.textContent = n === m.brief.length - 1 ? 'Start mission ▶' : 'Next ▸';
      self.typing = true;
      (function type() {
        k += 2;
        if (k >= plain.length) { say.innerHTML = full; self.typing = false; return; }
        say.textContent = plain.slice(0, k);
        if (k % 6 === 0) sfx('blip', self);
        self.typeT = setTimeout(type, 22);
      })();
    }
    this.briefNext = function () {
      if (self.typing) { clearTimeout(self.typeT); say.innerHTML = md(m.brief[line]); self.typing = false; return; }
      if (line < m.brief.length - 1) show(++line); else self.briefEnd();
    };
    next.onclick = function () { self.briefNext(); };
    say.onclick = function () { self.briefNext(); };
    show(0);
  };
  Q.briefEnd = function () {
    this.briefNext = null;
    this.closeModal();
    this.o.showTab('mission');
    this.toast('Mission: ' + this.m.goal, '');
    this.o.focusCode();
  };

  // ---- mission debrief: stars, your memory, what you learned, checkpoint ----
  Q.debrief = function (review) {
    var self = this, m = this.m, rec = this.rec(m.id), ui = this.uindex(this.unit), next = UNITS[ui + 1];
    var bytes = this.r && this.r.frames.length ? this.r.frames[this.r.frames.length - 1].b : null;
    var card = this.modal('q-debrief', function (card) {
      var h = '<div class="q-win">' + (review ? 'MISSION' : 'MISSION COMPLETE') + '</div><div class="q-name">' + esc(m.title) + '</div>' + starsHtml(rec.stars, true) +
        '<div class="q-star-legend"><span>complete</span><span>≤ 1 hint</span><span>checkpoint</span></div>';
      if (bytes) h += '<div class="q-sec">Your memory at the end · <span class="q-addr">face @ 0x1000</span></div>' + memStrip(bytes, m.learn.fields);
      h += '<div class="q-sec">' + esc(m.learn.title) + '</div><ul class="q-learn">' + m.learn.points.map(function (p) { return '<li>' + md(p) + '</li>'; }).join('') + '</ul>';
      h += '<div class="q-quiz"><div class="q-sec">Checkpoint' + (rec.stars[2] ? ' · ★ earned' : '') + '</div><div class="q-q">' + md(m.quiz.q) + '</div><div class="q-opts"></div><div class="q-qwhy"></div></div>';
      h += '<div class="q-foot"><span class="spacer"></span><button class="btn btn-sm q-stay">' + (review ? 'Close' : 'Stay here') + '</button>' +
        '<button class="btn btn-sm btn-primary q-go">' + (next ? 'Next unit ▶' : '★ All units') + '</button></div>';
      card.innerHTML = h;
    });
    var opts = card.querySelector('.q-opts'), why = card.querySelector('.q-qwhy'), answered = false;
    m.quiz.options.forEach(function (o, k) {
      var b = el('button', 'q-opt', md(o));
      b.onclick = function () {
        if (answered) return;
        answered = true;
        var ok = k === m.quiz.answer;
        b.classList.add(ok ? 'ok' : 'bad');
        opts.children[m.quiz.answer].classList.add('ok');
        why.innerHTML = (ok ? '<b>Right!</b> ' : '<b>Not quite.</b> ') + md(m.quiz.why);
        if (ok && !rec.stars[2]) {
          rec.stars[2] = true; self.save(); sfx('star', self);
          var st = card.querySelectorAll('.q-stars.big span')[2];
          if (st) st.classList.add('on', 'pop');
          self.renderAll();
        } else if (!ok) sfx('fail', self);
        if (!ok && !rec.stars[2]) why.innerHTML += '<div class="q-sub">The ★ goes to the first answer. Finish the mission again to get another try.</div>';
      };
      opts.appendChild(b);
    });
    card.querySelector('.q-stay').onclick = function () { self.closeModal(); };
    card.querySelector('.q-go').onclick = function () { if (next) self.openUnit(next.id, 'auto'); else self.showMap(); };
  };

  // 23 bytes of face, coloured by field; the fields of this lesson are bright, the rest dim
  function memStrip(b, fields) {
    var h = '<div class="q-mem">';
    for (var i = 0; i < 23; i++) {
      var fd = Face.FIELDS[i < 16 ? 0 : i - 15], on = fields.indexOf(fd.name) >= 0;
      h += '<span class="q-byte ' + FC[fd.name] + (on ? ' on' : '') + '" title="+' + i + ' ' + fd.name + ' = ' + b[i] + '">' + h2(b[i]) + '</span>';
      if (i === 15) h += '<span class="q-gap"></span>';
    }
    h += '</div><div class="q-mem-lab">';
    fields.forEach(function (n) {
      var fd = Face.FIELDS.filter(function (x) { return x.name === n; })[0];
      var f = Face.decode(b), v = n === 'message' ? '"' + Face.displayText(f) + '"' : n === 'mood' ? f.mood + ' ' + (Face.MOOD_NAMES[f.mood] || '') :
        n === 'eye_color' ? f.eye_color + ' ' + Face.PALETTE_NAMES[f.eye_color & 7] : n === 'effect' ? '0x' + h2(f.effect) : String(f[n]);
      h += '<span class="' + FC[n] + '"><i></i>' + n + ' <em>+' + fd.offset + '</em> = ' + esc(v) + '</span>';
    });
    return h + '</div>';
  }

  ShifraBot.Quest = Quest;
})();
