// ShifraBot — app wiring: connect screen, face display, effects, C workspace, memory viewer, dev panel, missions.
(function () {
  'use strict';
  var Face = ShifraBot.Face;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);

  var store = {
    get: function (k) { try { return localStorage.getItem('shifra.' + k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('shifra.' + k, v); } catch (e) {} }
  };

  // version, shown on the connect screen and in the top bar
  $('ver-top').textContent = 'v' + ShifraBot.VERSION;
  $('ver-top').title = 'ShifraBot ' + ShifraBot.VERSION + ' · build ' + ShifraBot.BUILD + ' · protocol ' + ShifraBot.PROTOCOL;
  $('ver-connect').textContent = 'version ' + ShifraBot.VERSION + ' · ' + ShifraBot.BUILD;

  var link = null;             // RobotLink or VirtualRobot
  var mirror = Face.defaults(); // last known struct of the real robot
  var lastSent = null;
  var lastPoll = 0;
  var quest = null;            // missions (created after the IDE)
  var renderer = new ShifraBot.FaceRenderer($('face'));
  var effects = new ShifraBot.Effects($('fx'));
  var panel = new ShifraBot.Panel($('panel'), {
    onGet: function () { if (link) { panelFollow = true; link.get(); } },
    onRelease: function () { if (link) { link.release(); panelFollow = true; } },
    onEdit: function () { panelFollow = false; ide.pokeFace(panel.bytes); },
    onFakeEvent: function (ev) { effects.show(ev); panel.log(ev, 'fake'); if (quest) quest.onRobotEvent(ev); ide.onRobotEvent(ev); }
  });
  var panelFollow = true;      // the panel shows the robot's struct until the user edits it

  // Send a whole face to the robot (program frames, mission intro faces)
  function sendFace(bytes) {
    panelFollow = false;
    panel.setBytes(bytes);
    if (link && link.isOpen() && link.sendFace(bytes)) lastSent = bytes.slice();
    if (!link || link.kind === 'robot') mirror = Face.decode(bytes);
  }

  // The C workspace. Every time the program changes face, the bytes go to the robot.
  var ide = new ShifraBot.IDE($('code'), $('memview'), {
    onFace: sendFace,
    onState: function () { caption(); },
    onFrame: function (b, t) { if (quest) quest.onFrame(b, t); },
    onRunStart: function (src, vm) { if (quest) quest.onRunStart(src, vm); },
    onRunEnd: function (kind, info) { if (quest) quest.onRunEnd(kind, info); caption(); },
    sensor: function (name) { return quest ? quest.sensor(name) : null; },
    args: function () { return quest ? quest.args() : undefined; },
    terminal: {
      fileName: function () { return quest ? quest.fileName() : 'main.c'; },
      command: function (c, a, term) { return quest ? quest.termCommand(c, a, term) : false; }
    },
    onExample: function () { if (quest && quest.unit) quest.exit(true); }
  });

  function bytesOf(f) {
    var b = Face.encode(f);
    if (f.messageRaw) b.set(f.messageRaw.subarray(0, 16), 0);
    return b;
  }

  // ---------------- connect screen ----------------
  function defaultHost() {
    if (params.get('host')) return params.get('host');
    // Served by the ESP32 itself (phase 5): the robot is the page's own host
    if (location.protocol === 'http:' && location.hostname && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return location.hostname;
    return store.get('host') || 'shifrabot.local';
  }
  $('host').value = defaultHost();
  if (location.protocol === 'https:') $('https-warn').hidden = false;

  function startLink(l) {
    if (link) link.disconnect();
    link = l;
    setFaceMode();
    lastSent = null; panelFollow = true;
    l.on('state', onState);
    l.on('hello', function (h) {
      $('link-info').textContent = h.virtual ? 'virtual robot' : (h.host || '') + (h.ip ? ' · ' + h.ip : '') + (h.fw ? ' · fw ' + h.fw : '');
      if (h.proto !== Face.PROTO || h.face_size !== Face.SIZE) {
        effects.show({ type: 'error', msg: 'protocol ' + h.proto + ' / ' + h.face_size + ' bytes (app expects ' + Face.PROTO + ' / ' + Face.SIZE + ')' });
      }
      setMode(l.mode);
    });
    l.on('face', function (f) {
      if (l.kind === 'robot' && !ide.active()) mirror = f;
      if (panelFollow && !panel.isAnimating()) panel.setBytes(bytesOf(f));
    });
    l.on('mode', function (m) { setMode(m); if (m === 'local') panelFollow = true; });
    l.on('event', function (ev) {
      if (ev.type === 'mode') setMode(ev.mode);
      effects.show(ev); panel.log(ev);
      if (quest) quest.onRobotEvent(ev);     // record the touch before the program reacts to it
      ide.onRobotEvent(ev);
    });
    l.on('error', function (e) { if (e.msg !== 'socket') { effects.show({ type: 'error', msg: e.msg, got: e.got }); panel.log(e); } });
    l.connect();
  }

  $('btn-connect').onclick = function () {
    var host = $('host').value.trim();
    if (!host) return;
    store.set('host', host);
    startLink(new ShifraBot.RobotLink(host));
  };
  $('host').onkeydown = function (e) { if (e.key === 'Enter') $('btn-connect').click(); };
  $('btn-virtual').onclick = function () { startLink(new ShifraBot.VirtualRobot()); };
  $('btn-cancel').onclick = $('btn-disconnect').onclick = function () {
    ide.stop(true);
    if (link) link.disconnect();
    link = null;
    if (quest) quest.closeModal();
    showScreen('connect');
    $('connect-status').textContent = ''; $('connect-busy').hidden = true;
  };
  $('btn-retry').onclick = $('btn-banner-retry').onclick = function () { if (link) link.retryNow(); };

  function showScreen(name) {
    $('connect').hidden = name !== 'connect';
    $('main').hidden = name !== 'main';
  }

  // ---------------- connection state ----------------
  var countdownTimer = null, welcomed = false;
  function onState(s) {
    clearInterval(countdownTimer);
    var pill = $('pill');
    pill.className = 'pill ' + s.state;
    var label = { open: 'Connected', connecting: 'Connecting…', waiting: 'Reconnecting', closed: 'Offline' }[s.state];
    $('pill-text').textContent = label;
    $('face').classList.toggle('touchable', !!link && link.kind === 'virtual');
    $('mirror').parentNode.hidden = !link || link.kind === 'virtual';

    if (s.state === 'open') {
      showScreen('main');
      $('banner').hidden = true;
      $('connect-busy').hidden = true;
      // back after a drop while a program runs: the robot gets the program's face again
      if (ide.active() && ide.lastFace && link.sendFace(ide.lastFace)) lastSent = ide.lastFace.slice();
      // first time ever: show the missions; a mission in progress: show its face again
      if (!welcomed) {
        welcomed = true;
        var fresh = !quest.p.seen && !params.get('mission') && !params.get('unit');
        // first start: the tips (once), then the course map
        if (store.get('tour.done') !== '1' && !params.get('mission') && !params.get('unit'))
          setTimeout(function () { startTour(function () { if (fresh) quest.showMap(); }); }, 500);
        else if (fresh) setTimeout(function () { quest.showMap(); }, 400);
        else if (quest.m && !ide.active()) quest.introFace(quest.m);
      }
      return;
    }
    if (s.state === 'closed') return;

    // connecting / waiting: before the first success we stay on the connect screen
    var onConnect = !s.everOpened;
    var status = onConnect ? $('connect-status') : $('banner-text');
    if (onConnect) { $('connect-busy').hidden = false; status.classList.toggle('bad', s.attempt > 1); }
    else $('banner').hidden = false;

    function paint() {
      if (s.state === 'connecting') {
        status.textContent = (onConnect ? 'Connecting to ' + s.url : 'Connection lost. Reconnecting to ' + s.url) + (s.attempt > 1 ? ' (attempt ' + s.attempt + ')' : '') + '…';
      } else {
        var sec = Math.max(0, Math.ceil((s.retryAt - Date.now()) / 1000));
        status.textContent = (onConnect ? 'Can’t reach ' + s.url + '.' : 'Connection lost.') + ' Retrying in ' + sec + ' s…';
      }
    }
    paint();
    if (s.state === 'waiting') countdownTimer = setInterval(paint, 250);
  }

  function setMode(m) {
    var b = $('mode-badge');
    b.textContent = m;
    b.classList.toggle('remote', m === 'remote');
    b.title = m === 'remote' ? 'The app controls the face' : 'The robot controls the face';
    caption();
  }

  function caption() {
    var t = '';
    if (ide && ide.active()) t = 'Your C program writes face · every change goes to the ' + (link && link.kind === 'robot' ? 'robot' : 'virtual robot');
    else if (quest && quest.unit) t = quest.caption();
    else if (link && link.kind === 'virtual') t = 'Virtual robot · click = tap, hold 1.5 s = long press, eyes L R L R = secret code';
    else if (link) t = link.mode === 'remote' ? 'Showing the struct the app sends' : ($('mirror').checked ? 'Mirroring the robot’s struct' : 'Last struct received from the robot');
    $('robot-caption').textContent = t;
  }
  $('mirror').onchange = caption;

  // ---------------- touching the virtual robot ----------------
  var canvas = $('face');
  function toScreen(e) {
    var r = canvas.getBoundingClientRect();
    return { x: Math.max(0, Math.min(479, (e.clientX - r.left) / r.width * 480)), y: Math.max(0, Math.min(319, (e.clientY - r.top) / r.height * 320)) };
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (!link || link.kind !== 'virtual') return;
    canvas.setPointerCapture(e.pointerId);
    var p = toScreen(e); link.touchDown(p.x, p.y);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (link && link.kind === 'virtual' && link.press) { var p = toScreen(e); link.press.x = p.x; link.press.y = p.y; }
  });
  ['pointerup', 'pointercancel'].forEach(function (t) {
    canvas.addEventListener(t, function () { if (link && link.kind === 'virtual') link.touchUp(); });
  });

  // ---------------- columns: code, side (mission / memory / panel) ----------------
  var PANES = ['mission', 'memview', 'panel'];
  function toggleSide(on) {
    var p = $('side');
    if (on === undefined) on = p.classList.contains('hidden');
    p.classList.toggle('hidden', !on);
    $('btn-panel').classList.toggle('on', on);
    store.set('panel', on ? '1' : '0');
  }
  function toggleCode(on) {
    var p = $('code');
    if (on === undefined) on = p.classList.contains('hidden');
    p.classList.toggle('hidden', !on);
    $('btn-code').classList.toggle('on', on);
    store.set('code.show', on ? '1' : '0');
  }
  // The face on screen: always shown with the virtual robot. With the real robot it's optional
  // (hidden by default — the robot shows it), and the space goes to the code and the lesson.
  var faceShown = true;
  function setFaceMode() {
    var real = !!link && link.kind === 'robot';
    $('btn-face').hidden = !real;
    toggleFace(real ? store.get('face.show') === '1' : true, true);
  }
  function toggleFace(on, keep) {
    var real = !!link && link.kind === 'robot';
    if (on === undefined) on = !faceShown;
    if (!real) on = true;
    faceShown = on;
    $('main').classList.toggle('noface', !on);
    $('face-off').hidden = on;
    $('btn-face').classList.toggle('on', on);
    if (real && !keep) store.set('face.show', on ? '1' : '0');
    lastSummary = '';
  }
  $('btn-face').onclick = function () { toggleFace(); };
  $('btn-face-show').onclick = function () { toggleFace(true); };
  function showTab(name, keepView) {
    if (PANES.indexOf(name) < 0) name = 'memview';
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) { t.classList.toggle('on', t.dataset.tab === name); });
    PANES.forEach(function (p) { $(p).hidden = p !== name; });
    store.set('tab', name);
    if (!keepView && phone.matches) setView(name);
  }

  // ---------------- phones: one view at a time (bottom bar) + the ⋯ menu ----------------
  // Views: code (with a small live face on top), robot (the face big), and the three side panes.
  // On wide screens none of this shows; the CSS uses #main[data-view] only inside the phone rule.
  var phone = window.matchMedia('(max-width: 760px), (max-height: 500px) and (max-width: 1000px)');
  var VIEWS = ['code', 'robot'].concat(PANES);
  function setView(v) {
    if (VIEWS.indexOf(v) < 0) v = 'code';
    $('main').dataset.view = v;
    Array.prototype.forEach.call(document.querySelectorAll('.mnav button'), function (b) { b.classList.toggle('on', b.dataset.view === v); });
    if (PANES.indexOf(v) >= 0) showTab(v, true);
    store.set('view', v);
    menu(false);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.mnav button'), function (b) { b.onclick = function () { setView(b.dataset.view); }; });
  $('btn-face-big').onclick = function () { setView('robot'); };
  function menu(open) {
    $('top-more').classList.toggle('open', !!open);
    $('btn-more').classList.toggle('on', !!open);
    $('btn-more').setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  $('btn-more').onclick = function (e) { e.stopPropagation(); menu(!$('top-more').classList.contains('open')); };
  $('top-more').addEventListener('click', function (e) { if (e.target.closest('button')) menu(false); });
  document.addEventListener('click', function (e) { if (!e.target.closest('#top-more')) menu(false); });
  // the on-screen keyboard is open when the visual viewport is much shorter than the layout one:
  // then the small face makes room for the code (CSS: #main.kbd)
  if (window.visualViewport) {
    var kbd = function () { $('main').classList.toggle('kbd', phone.matches && visualViewport.height < window.innerHeight * 0.75); };
    visualViewport.addEventListener('resize', kbd);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) { t.onclick = function () { showTab(t.dataset.tab); }; });
  $('btn-panel').onclick = function () { toggleSide(); };
  $('btn-code').onclick = function () { toggleCode(); };
  document.addEventListener('keydown', function (e) {
    if (e.key === '`' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) toggleSide();
  });
  toggleSide(params.get('panel') !== '0' && store.get('panel') !== '0');
  toggleCode(params.get('code') !== '0' && store.get('code.show') !== '0');
  showTab(params.get('tab') || store.get('tab') || 'memview', true);
  setView(params.get('view') || store.get('view') || 'code');

  // ---------------- missions ----------------
  quest = new ShifraBot.Quest({
    ide: ide, effects: effects,
    btn: $('btn-missions'), hud: $('q-hud'), tab: $('mission'), modal: $('q-modal'), stage: $('stage'),
    showFace: function (bytes) { if (link && link.isOpen()) sendFace(bytes); },
    showTab: function (name) { toggleSide(true); showTab(name); },
    focusCode: function () { toggleCode(true); if (phone.matches) setView('code'); else ide.ed.focus(); }   // a phone would pop up its keyboard
  });
  caption();

  // ---------------- first-run tips ----------------
  // One step per part of the screen. Phones get the Code view first (the small face is on top of it)
  // and the bottom bar; wide screens get the side tabs. A step whose part is hidden is skipped.
  var tour = null;
  function startTour(then) {
    if (tour) return;
    var ph = phone.matches, real = !!link && link.kind === 'robot';
    var toCode = function () { if (ph) setView('code'); };
    var q = function (sel) { return function () { return document.querySelector(sel); }; };
    var steps = [
      { title: '👋 Welcome to ShifraBot',
        text: 'You learn C by writing into a robot’s memory: its face is a <code>struct</code>, and every byte you change shows up on the face.<br>Six quick tips, then the course.' },
      { before: toCode, target: function () { return faceShown ? $('face') : $('face-off'); },
        title: real ? '🤖 The face lives on the robot' : '🤖 Touch the face — try it now!',
        text: real
          ? 'Touch the robot’s own screen: tap an eye to wink, tap a cheek to make it smile, hold 1.5 s to put it to sleep, and tap the eyes Left-Right-Left-Right for the secret hacker mode. What it does shows up here too.'
          : '<ul class="tour-list"><li><b>Tap an eye</b> → it winks, a bit annoyed</li><li><b>Tap a cheek</b> → it smiles and looks your way</li>' +
            '<li><b>Tap anywhere else</b> → surprised, it looks there</li><li><b>Hold 1.5 s</b> → it falls asleep (hold again to wake it)</li>' +
            '<li><b>Eyes L · R · L · R</b>, fast → secret hacker mode 🕶</li></ul>Later, your own programs will react to these touches.' },
      { before: toCode, target: function () { return ide.bRun; },
        title: '▶ Write, then Run',
        text: 'Write C in the editor and press <b>Run</b>' + (ph ? '' : ' (Ctrl+Enter)') + ': the program writes into <code>face</code> and the robot changes. ' +
          '<b>Step</b> runs one line at a time; tap a line number to stop there (a breakpoint).' },
      { before: toCode, target: q('.ide-con-head'),
        title: '💬 Output and errors',
        text: 'What your program prints shows up here. Errors explain what went wrong in plain words, with what <b>gcc</b> would say; tap one to jump to its line. <b>Terminal</b> is a small shell to compile and run like on a real computer.' },
      ph ? { target: q('.mnav'),
        title: '🧭 One view at a time',
        text: '<b>Code</b> with the small face · <b>Robot</b> big (or tap ⤢) · <b>Lesson</b> with the steps of your task · <b>Memory</b>: every byte of <code>face</code> and your variables · <b>Panel</b>: change the face by hand.' }
         : { target: q('#side .tabs'),
        title: '🧭 Lesson · Memory · Panel',
        text: '<b>Lesson</b>: the steps of your task · <b>Memory</b>: every byte of <code>face</code> and your variables, live · <b>Panel</b>: change the face by hand and see the bytes.' },
      { target: q('#btn-missions'),
        title: '★ Start the course here',
        text: '26 units, from your first <code>write()</code> to hacking memory: short lessons, practice checked automatically, exercises and missions with up to 3 stars.' },
      { target: q(ph ? '#btn-more' : '#btn-tips'),
        title: ph ? '⋯ More' : '❔ These tips again',
        text: (ph ? '<b>Focus</b> (a study timer on the face), <b>Quiz</b> (answer by touching the face), these <b>Tips</b> again, and Disconnect.'
                  : 'Press <b>❔ Tips</b> to see them again. <b>🍅 Focus</b> is a study timer on the face, <b>📝 Quiz</b> is a quiz you answer by touching the face.') +
          ' Have fun!' }
    ];
    menu(false);
    tour = new ShifraBot.Tour(steps, function () { tour = null; store.set('tour.done', '1'); if (then) then(); });
    tour.start();
  }
  $('btn-tips').onclick = function () { startTour(); };

  // ---------------- main loop (~30 fps, like the firmware) ----------------
  var lastFrame = 0, lastIdleMem = 0, idleBytes = null, lastSummary = '', lastSummaryT = 0;
  // a one-line picture of the struct while the face is hidden
  function faceSummary(f) {
    var col = Face.PALETTE[f.eye_color & 7], fx = Face.FX_NAMES.filter(function (n, b) { return f.effect & (1 << b); }).map(function (n) { return n.replace('FX_', ''); });
    var h = '<span class="fo-msg" style="color:' + col + '">' + (Face.displayText(f) ? '“' + esc(Face.displayText(f)) + '”' : '(no message)') + '</span>' +
      '<span>mood <b>' + (Face.MOOD_NAMES[f.mood] || f.mood) + '</b></span><span>eyes <b>' + Math.min(f.eye_open, 100) + '%</b> <i class="fo-sw" style="background:' + col + '"></i></span>' +
      '<span>look <b>' + f.look_x + ', ' + f.look_y + '</b></span>' + (fx.length ? '<span>' + fx.join(' | ') + '</span>' : '');
    if (h !== lastSummary) { lastSummary = h; $('fo-state').innerHTML = h; }
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function sameBytes(a, b) { if (!a || !b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }

  function frame(t) {
    requestAnimationFrame(frame);
    if (t - lastFrame < 33) return;
    lastFrame = t;
    var now = performance.now();

    if (link && link.isOpen()) {
      // app → robot: user edits in the panel, the Send button, or a blink animation
      if (panel.wantsSend(now)) {
        var out = panel.output(now);
        if (!sameBytes(out, lastSent) || panel.sendOnce) {
          if (link.sendFace(out)) {
            lastSent = out.slice();
            panelFollow = false;
            if (link.kind === 'robot') mirror = Face.decode(out);
          }
        }
        panel.markSent();
      }
      // robot → app: poll the struct while the robot drives its own face
      if (link.mode === 'local' && now - lastPoll > 200 && (link.kind === 'virtual' || $('mirror').checked)) {
        lastPoll = now;
        link.get();
      }
    }

    var f = link && link.kind === 'virtual' ? link.face : mirror;
    var qscr = ShifraBot.app && ShifraBot.app.quiz && ShifraBot.app.quiz.screen();
    if (faceShown && qscr) { renderer.renderQuiz(qscr); canvas.style.filter = 'none'; }
    else if (faceShown) {
      renderer.net = link && link.kind === 'virtual' ? 'VR' : 'UP';
      renderer.render(f, now);
      canvas.style.filter = 'brightness(' + renderer.brightness.toFixed(3) + ')';
    } else if (now - lastSummaryT > 200) { lastSummaryT = now; faceSummary(f); }
    effects.color = Face.PALETTE[f.eye_color & 7];

    // memory viewer before any program has run: show the robot's struct
    if (!ide.vm && now - lastIdleMem > 250) {
      lastIdleMem = now;
      var b = bytesOf(f);
      if (!sameBytes(b, idleBytes)) { idleBytes = b; ide.mem.showFace(b); }
    }
  }
  requestAnimationFrame(frame);

  // Deep links: ?virtual=1 starts the virtual robot, ?host=… fills in the robot's address (the student presses Connect),
  // ?connect=1 connects to the usual address, ?unit=for&part=learn opens a unit, ?mission=radar a mission.
  // A link must never connect the app to an address by itself: ?host= only fills in the field (SECURITY-TESTS 4.2).
  if (params.get('virtual') === '1') $('btn-virtual').click();
  else if (params.get('host')) $('btn-connect').focus();
  else if (params.get('connect') === '1') $('btn-connect').click();

  ShifraBot.app = { get link() { return link; }, panel: panel, effects: effects, renderer: renderer, ide: ide, quest: quest, toggleFace: toggleFace };

  // ---------------- Focus (Pomodoro) and Quiz on face ----------------
  var focus = null, quiz = null;
  var appCtx = {
    get link() { return link; },
    events: effects,
    ide: ide, quest: quest,
    showFace: sendFace
  };
  focus = ShifraBot.Focus.init(appCtx);
  quiz  = ShifraBot.Quiz.init(appCtx);
  ShifraBot.app.focus = focus;
  ShifraBot.app.quiz  = quiz;
  appCtx.focus = focus; appCtx.quiz = quiz;

  $('btn-focus').onclick = function () { focus.open(); };
  $('btn-quiz').onclick  = function () { quiz.open(); };

  // Route robot events into these modes. Touches drive the Quiz's answer flow; firmware's own
  // {type:'focus', ...} ticks keep our widget in sync when it runs standalone.
  var origOnFake = panel && panel.opts && panel.opts.onFakeEvent;
  function routeToModes(ev) {
    if (!ev) return;
    if (ev.type === 'touch' && quiz.running()) quiz.onTouch(ev);
    else if (ev.type === 'focus' || ev.type === 'focus_tick') focus.onLinkEvent(ev);
    else if (ev.type === 'quiz_answer' || (ev.type === 'quiz' && ev.done)) quiz.onLinkEvent(ev);
  }
  // Hook into the existing event stream (replaces nothing; it runs alongside).
  var _wrapLink = function (l) {
    if (!l) return;
    l.on && l.on('event', routeToModes);
  };
  // Patch connect helpers so every new link gets the hook.
  var origConnectWrapper = null;
  // app.js stores `link` after setupLink(...); the simplest way is to wrap at creation. Instead, we
  // peek at `link` once per animation frame — cheap, and avoids editing many lines of app.js.
  var seenLink = null;
  function watchLink() {
    if (link !== seenLink) {
      seenLink = link;
      if (link) {
        link.on && link.on('event', routeToModes);
        link.on && link.on('state', function (s) { if (s.state === 'open' || s.state === 'closed') { focus.onLinkChange(); quiz.onLinkChange(); } });
      }
    }
    requestAnimationFrame(watchLink);
  }
  requestAnimationFrame(watchLink);
  void origOnFake; void origConnectWrapper; void _wrapLink;
})();
