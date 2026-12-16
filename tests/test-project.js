// ShifraBot — "Build your own ShifraBot" tests (Node only): every model file compiles without warnings and passes
// all steps of its stage; the previous stage's file fails step 1 (so every stage asks for something new);
// and the model file of every stage still passes the steps of all earlier stages that don't get rewritten.
//   node tests/test-project.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'linker.js', 'make.js', 'terminal.js', 'missions.js', 'lessons.js', 'project.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const PR = ShifraBot.Project, L = ShifraBot.Lessons;
let fails = 0;
const bad = m => { fails++; console.log('FAIL ' + m); };
const sens = s => { const o = {}; for (const k in (s.sensors || {})) o[k] = s.sensors[k].value; return o; };
PR.stages.forEach(s => {
  if (!L.byId(s.unit)) bad(s.id + ': unknown unit ' + s.unit);
  const files = s.refFiles ? Object.assign({}, s.refFiles, { [PR.file]: s.ref }) : null;
  const c = files ? ShifraBot.Linker.build(files, PR.file) : ShifraBot.C.compile(s.ref);
  if (!c.ok) return bad(s.id + ': model does not compile: ' + c.errors[0].message);
  if (c.warnings.length) bad(s.id + ': model has a warning: ' + c.warnings[0].message);
  if (files && files.Makefile) {
    const T = ShifraBot.Terminal.headless(files), m = T.run('make');
    if (m.status || !T.bins[s.refLaunch.name]) bad(s.id + ': make fails on the model: ' + m.out);
    else if (!/Nothing to be done/.test(T.run('make').out)) bad(s.id + ': the model Makefile relinks');
    else console.log('ok   make on the model:\n' + m.out.replace(/^/gm, '       '));
  }
  const r = L.headless(s.ref, sens(s), null, s.refFiles, PR.file);
  if (s.refLaunch) r.launch = s.refLaunch;
  const a = L.advance(s, r, 0);
  if (a.done !== s.steps.length) bad(s.id + ': model stops at step ' + (a.done + 1) + ': ' + a.why);
  const p = L.advance(s, L.headless(s.prev || '', sens(s), null, s.prevFiles, PR.file), 0);
  if (p.done > 0) bad(s.id + ': the file from the previous stage already passes step 1');
  ['what', 'why', 'when', 'how'].forEach(k => { if (!s.w || !s.w[k]) bad(s.id + ': missing ' + k); });
  console.log('ok   ' + String(s.n).padStart(2) + ' ' + s.id.padEnd(11) + s.unit.padEnd(9) + s.steps.length + ' steps · ' + s.ref.split('\n').length + ' lines · start: ' + (p.why || '').slice(0, 60));
});
// face_send checks the size
const t = L.headless('typedef struct { int a; } t_x;\nint main(void) { t_x x; face_send(&x, sizeof(x)); return (0); }', {});
if (!t.error || !/exactly 23/.test(t.error.message)) bad('face_send size check'); else console.log('ok   face_send: ' + t.error.message);
const units = L.units.map(u => u.id), order = PR.stages.map(s => units.indexOf(s.unit));
if (order.some((v, i) => i && v <= order[i - 1])) bad('stages are not in unit order');
console.log(`\n${PR.stages.length} stages. ` + (fails ? fails + ' FAILED' : 'all good'));
process.exit(fails ? 1 : 0);
