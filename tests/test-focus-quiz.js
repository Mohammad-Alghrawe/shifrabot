// ShifraBot — tests for Focus and Quiz (Node only, no DOM, no robot).
//   node tests/test-focus-quiz.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('../tools/app-files');
global.window = global;
// minimal DOM shims for the modules that touch document (we never call .open() in these tests).
const mk = () => { const el = { appendChild() {}, querySelector() { return mk(); }, querySelectorAll() { return []; }, style: {}, classList: { add() {}, remove() {}, toggle() {} }, set innerHTML(v) {}, set textContent(v) {}, set onclick(v) {}, remove() {} }; return el; };
  global.document = { createElement: mk, body: { appendChild() {} }, querySelector: () => mk(), getElementById: () => mk() };
global.localStorage = { _: {}, getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } };
global.performance = { now: () => Date.now() };
global.requestAnimationFrame = () => 0;
for (const f of ['face.js', 'cc.js', 'vm.js', 'linker.js', 'make.js', 'memview.js', 'missions.js', 'lessons.js', 'quiz-bank.js', 'focus.js', 'quiz.js']) {
  vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
}
const Face = ShifraBot.Face;
let fails = 0;
const bad = m => { fails++; console.log('FAIL ' + m); };
const ok = m => console.log('ok   ' + m);

// ---------------- QuizBank ----------------
const B = ShifraBot.QuizBank, Z = ShifraBot.Quiz;
if (B.BANK.length < 100) bad('bank too small: ' + B.BANK.length);
const seenQ = {};
B.BANK.forEach((q, i) => {
  const tag = 'bank[' + i + '] ' + q.q.slice(0, 30);
  if (!q.q || q.q.length > 99) bad(tag + ': question too long (' + q.q.length + ')');
  if (/[^\x20-\x7E]/.test(q.q + q.o.join(''))) bad(tag + ': not plain ASCII');
  if (!Array.isArray(q.o) || q.o.length < 2 || q.o.length > 4) bad(tag + ': needs 2..4 answers');
  q.o.forEach(o => { if (!o || o.length > 60) bad(tag + ': answer too long: ' + o); });
  if (new Set(q.o).size !== q.o.length) bad(tag + ': two answers are the same');
  if (q.a < 0 || q.a >= q.o.length) bad(tag + ': bad answer index');
  if (!ShifraBot.Lessons.byId(q.u)) bad(tag + ': unknown unit ' + q.u);
  if (seenQ[q.q]) bad(tag + ': duplicate question'); seenQ[q.q] = 1;
});
const perUnit = {}; B.BANK.forEach(q => perUnit[q.u] = (perUnit[q.u] || 0) + 1);
ShifraBot.Lessons.units.forEach(u => { if ((perUnit[u.id] || 0) < 4) bad('unit ' + u.id + ' has only ' + (perUnit[u.id] || 0) + ' quiz questions'); });
ok('bank: ' + B.BANK.length + ' self-contained questions, every unit has ≥ 4');

// lesson questions: only the ones whose card has no code (they must make sense alone)
const fromL = B.fromLessons();
fromL.forEach(q => { if (q.o.length < 2 || q.o.length > 4 || q.a < 0 || q.a >= q.o.length) bad('card question malformed: ' + q.q); });
ok('lesson questions usable on the robot: ' + fromL.length);

// picking + answer shuffling keeps the right answer
const p10 = B.pick({ source: 'bank', count: 10, seed: 3 });
if (p10.length !== 10) bad('pick 10 returned ' + p10.length);
p10.forEach(q => { const orig = B.BANK.find(x => x.q === q.q); if (!orig || q.o[q.a] !== orig.o[orig.a]) bad('shuffled answer lost: ' + q.q); });
const pUnit = B.pick({ source: 'both', unit: 'types', count: 999 });
pUnit.forEach(q => { if (q.u !== 'types') bad('unit filter leak: ' + q.u); });
const firsts = {}; B.pick({ source: 'bank', count: 999, seed: 11 }).forEach(q => firsts[q.a] = (firsts[q.a] || 0) + 1);
if (Object.keys(firsts).length < 4) bad('answers are not spread over A..D after shuffling: ' + JSON.stringify(firsts));
ok('pick: shuffled answers keep the right one; right answers spread over A-D ' + JSON.stringify(firsts));
const a1 = B.pick({ source: 'bank', count: 5, seed: 42 }).map(q => q.q + q.a).join('|');
const a2 = B.pick({ source: 'bank', count: 5, seed: 42 }).map(q => q.q + q.a).join('|');
if (a1 !== a2) bad('shuffle not deterministic with a seed');

// ---------------- Quiz helpers ----------------
if (Z.ascii('It doesn’t — `x++` **now** ≤ 3 → done…') !== "It doesn't - x++ now <= 3 -> done...") bad('ascii: ' + Z.ascii('It doesn’t — `x++` **now** ≤ 3 → done…'));
if (!Z.verGE('0.12.0', '0.12.0') || !Z.verGE('0.13.1', '0.12.0') || Z.verGE('0.11.1', '0.12.0') || Z.verGE(undefined, '0.12.0')) bad('verGE');
// the screen's answer boxes: A top-left, B top-right, C bottom-left, D bottom-right; the question area is not a box
const P = (x, y, n) => Z.pickAt(x, y, n || 4);
if (P(100, 160) !== 0 || P(400, 160) !== 1 || P(100, 280) !== 2 || P(400, 280) !== 3) bad('pickAt quadrants');
if (P(240, 60) !== null) bad('pickAt: a tap on the question must not answer');
if (P(400, 280, 3) !== null) bad('pickAt: box D does not exist with 3 answers');
ok('ascii, verGE, pickAt (A B / C D boxes)');
if (Z.fitMessage('this question is far too long for the robot?', 16).length > 16) bad('fitMessage over limit');
[['1', '2', '3', '4'], ['42', '0', '-1', '255'], ['yes', 'no']].forEach(o => { if (Z.fmtOptions(o).length > 16) bad('fmtOptions too long'); });
const zmap = { eye_left: 0, eye_right: 1, cheek_left: 2, cheek_right: 3 };
for (const z in zmap) if (Z.zoneToPick(z) !== zmap[z]) bad('zoneToPick(' + z + ')');
ok('old-firmware fallback helpers (16 letters, zones)');

// ---------------- Focus helpers ----------------
if (ShifraBot.Focus.mmss(0) !== '00:00') bad('mmss(0)');
if (ShifraBot.Focus.mmss(90) !== '01:30') bad('mmss(90)');
if (ShifraBot.Focus.mmss(3599) !== '59:59') bad('mmss(3599)');
if (ShifraBot.Focus.mmss(-5) !== '00:00') bad('mmss negative');
ok('mmss: time format');

// ---------------- Focus & Quiz state machines (headless) ----------------
// Mock an app that captures the face bytes and the json messages sent to the "link".
function mockApp() {
  const sent = { faces: [], jsons: [] };
  const link = {
    kind: 'virtual',
    isOpen: () => true,
    sendFace: (b) => { sent.faces.push(b.slice()); return true; },
    sendJson: (o) => { sent.jsons.push(o); return true; },
    release: () => sent.jsons.push({ cmd: 'release' })
  };
  const events = { rise() {}, burst() {} };
  const ide = { active: () => false, stop() {} };
  return { app: { link, events, ide, showFace: (b) => sent.faces.push(b.slice()) }, sent };
}

// Focus cycle: start → work → break → work → done
const m1 = mockApp();
const F = ShifraBot.Focus.init(m1.app);
F.start({ work: 1, brk: 1, longBrk: 1, cycles: 2 });
if (!F.running()) bad('Focus not running after start');
if (F.state().phase !== 'work') bad('Focus initial phase ' + F.state().phase);
if (F.state().cycle !== 1) bad('Focus initial cycle ' + F.state().cycle);
// synthetic tick: set remain to 1 and advance
F.state().remain = 1; F._tick();                         // → remain 0 → _advance → break
if (F.state().phase !== 'break') bad('after work advance expected break, got ' + F.state().phase);
F.state().remain = 1; F._tick();                         // break 0 → next work cycle
if (F.state().phase !== 'work' || F.state().cycle !== 2) bad('after break expected work cycle 2');
F.state().remain = 1; F._tick();                         // last work ends → done
if (F.state().phase !== 'done') bad('expected done, got ' + F.state().phase);
if (m1.sent.faces.length === 0) bad('Focus did not push any face frames');
ok('Focus state machine: work → break → work → done, ' + m1.sent.faces.length + ' face frames');

// Virtual link gets a cmd focus (since kind != 'robot', linkFocusMode is false and app drives).
if (!m1.sent.jsons.some(j => j.cmd === 'focus')) bad('no focus command sent');
ok('Focus sent config to link');

// Quiz flow (virtual robot: the app shows the quiz screen and judges taps by position)
const m2 = mockApp();
const Q = ShifraBot.Quiz.init(m2.app);
Q.start({ source: 'bank', unit: 'all', count: 3 });
if (!Q.running() || Q.state.phase !== 'intro') bad('Quiz should start with the intro');
if (!Q.screen() || Q.screen().phase !== 'intro') bad('intro must be a quiz screen (no face)');
const BOX = [[100, 160], [400, 160], [100, 280], [400, 280]];
const tap = k => Q.onTouch({ type: 'touch', zone: 'face', x: BOX[k][0], y: BOX[k][1] });
const skip = () => { Q.state.phaseEnd = performance.now() - 1; Q._tick(); };
skip();
if (Q.state.phase !== 'question' || !Q.screen()) bad('question phase must show the quiz screen');
if (Q.onTouch({ type: 'touch', x: 240, y: 60 })) bad('a tap on the question text must not answer');
tap(Q.state.qs[0].a);                                   // right
if (Q.state.phase !== 'reveal' || Q.state.score !== 1) bad('right tap: expected reveal with score 1');
if (!Q.screen() || Q.screen().phase !== 'reveal') bad('reveal must still be the quiz screen');
skip();
if (Q.state.phase !== 'feedback' || Q.screen() !== null) bad('feedback must show the FACE, not the screen');
let f = Face.decode(m2.sent.faces[m2.sent.faces.length - 1]);
if (f.mood !== 1 || !(f.effect & 1) || ShifraBot.Quiz.PRAISE.indexOf(f.message) < 0) bad('right answer: face should smile, blush and cheer, got ' + JSON.stringify([f.mood, f.effect, f.message]));
skip();
if (Q.state.phase !== 'question' || Q.state.i !== 1) bad('next question expected');
const q1 = Q.state.qs[1]; tap((q1.a + 1) % q1.o.length);    // wrong
if (Q.state.score !== 1) bad('score went up for a wrong answer');
skip();
f = Face.decode(m2.sent.faces[m2.sent.faces.length - 1]);
if (f.mood !== 2 || f.message !== 'Answer: ' + 'ABCD'[q1.a]) bad('wrong answer: face should frown and show the right letter, got ' + JSON.stringify([f.mood, f.message]));
Q.state.faceAt -= 2000; Q._pushFace();
f = Face.decode(m2.sent.faces[m2.sent.faces.length - 1]);
if (f.message !== 'Review: ' + q1.u) bad('wrong answer: then ask to review the unit, got ' + f.message);
skip();                                                  // → question 3
tap(Q.state.qs[2].a);
skip(); skip();                                          // reveal → feedback → final
if (Q.state.phase !== 'final' || Q.state.score !== 2) bad('expected final with 2/3, got ' + Q.state.phase + ' ' + Q.state.score);
f = Face.decode(m2.sent.faces[m2.sent.faces.length - 1]);
if (!/^Score 2\/3$/.test(f.message)) bad('final face should show the score, got ' + f.message);
ok('Quiz: intro screen → question screen → tap box → reveal → face reacts (smile / review) → final score');
let maxMsgLen = 0;
m2.sent.faces.forEach(b => { const x = Face.decode(b); maxMsgLen = Math.max(maxMsgLen, (x.message || '').length); });
if (maxMsgLen > 16) bad('a face message is longer than 16');

// Real robot with firmware ≥ 0.12: the app sends the questions one by one and lets the robot run the quiz
const m3 = mockApp(); m3.app.link.kind = 'robot'; m3.app.link.info = { fw: '0.12.0' };
const Q3 = ShifraBot.Quiz.init(m3.app);
Q3.start({ source: 'bank', count: 4 });
const cmds = m3.sent.jsons.map(j => j.cmd);
if (cmds[0] !== 'quiz_begin' || cmds.filter(c => c === 'quiz_q').length !== 4 || cmds[cmds.length - 1] !== 'quiz_start') bad('firmware protocol: ' + cmds.join(','));
m3.sent.jsons.filter(j => j.cmd === 'quiz_q').forEach(j => {
  if (JSON.stringify(j).length > 600) bad('one quiz_q message is too big for the robot buffer: ' + JSON.stringify(j).length);
  if (/[^\x20-\x7E]/.test(j.q + j.o.join(''))) bad('quiz_q is not ASCII');
});
if (m3.sent.faces.length) bad('with firmware ≥ 0.12 the app must not drive the face');
if (Q3.onTouch({ type: 'touch', x: 100, y: 160 })) bad('the robot judges taps itself — the app must not count them twice');
ok('firmware ≥ 0.12: quiz_begin + ' + cmds.filter(c => c === 'quiz_q').length + ' × quiz_q + quiz_start, robot judges taps');
// Old firmware: fallback (app drives the 16 letters)
const m4 = mockApp(); m4.app.link.kind = 'robot'; m4.app.link.info = { fw: '0.11.1' };
const Q4 = ShifraBot.Quiz.init(m4.app);
Q4.start({ source: 'bank', count: 2 });
if (m4.sent.jsons.some(j => /^quiz/.test(j.cmd || ''))) bad('old firmware must not get quiz commands');
if (Q4.screen() !== null) bad('old firmware: no quiz screen');
Q4.stop(true);
Q3.stop(true);
ok('older firmware: falls back to the 16-letter message');

F.stop && F.stop(true); Q.stop && Q.stop(true);
if (fails) { console.log('\n' + fails + ' FAILED'); process.exit(1); }
console.log('\nall good'); process.exit(0);
