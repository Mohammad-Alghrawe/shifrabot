// ShifraBot — course tests (Node only): every Learn card compiles and runs as described,
// every predict has a valid answer, every practice starter fails step 1 and every solution passes all steps.
//   node tests/test-lessons.js        (-v prints the output of every card)
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'linker.js', 'make.js', 'terminal.js', 'memview.js', 'missions.js', 'lessons.js', 'viz.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const L = ShifraBot.Lessons, M = ShifraBot.Missions, V = ShifraBot.Viz, verbose = process.argv.includes('-v');
const PRINTF_AT = L.units.findIndex(u => u.id === 'printf');
const before = u => L.units.indexOf(u) < PRINTF_AT;
// before "Meet ShifraBot" the student knows only write: no helpers from shifrabot.h, no face
const ROBOT_AT = L.units.findIndex(u => u.id === 'robot');
const preRobot = (u, src, tag) => { if (L.units.indexOf(u) < ROBOT_AT && /\b(put_char|put_str|put_nbr|face|sleep_ms|blink)\b/.test(M.strip(src || ''))) bad(tag + ': uses shifrabot.h before Meet ShifraBot'); };
let fails = 0, cards = 0, steps = 0, traces = 0, vizzes = 0;
function bad(msg) { fails++; console.log('FAIL ' + msg); }
L.units.forEach((u, ui) => {
  const tag = String(ui + 1).padStart(2) + ' ' + u.id;
  if (u.mission && !M.byId(u.mission)) bad(tag + ': unknown mission ' + u.mission);
  u.learn.forEach((c, ci) => {
    cards++;
    if (c.predict && !(c.predict.a >= 0 && c.predict.a < c.predict.o.length)) bad(tag + ' card ' + ci + ': predict answer out of range');
    if (c.viz) { vizzes++; if (V.names.indexOf(c.viz) < 0) bad(tag + ' card "' + c.t + '": unknown diagram ' + c.viz); }
    if (c.trace && !c.code) bad(tag + ' card "' + c.t + '": trace without code');
    if (!c.code) return;
    if (c.files && c.trace) bad(tag + ' card "' + c.t + '": a memory movie needs one file');
    if (c.expect !== 'compile' && !c.files) {
      const t = V.trace(c.code, { args: c.args });
      traces++;
      if (!t.steps.length) bad(tag + ' card "' + c.t + '": empty memory movie');
      if (c.trace && !t.steps.some(st => st.vars.length)) bad(tag + ' card "' + c.t + '": memory movie shows no variables');
      if (c.trace && verbose) console.log('    movie: ' + t.steps.length + ' steps, max vars ' + Math.max(...t.steps.map(st => st.vars.length)));
    }
    const r = L.headless(c.code, {}, c.args, c.files, c.main);
    if (!c.warn && !c.expect && r.warnings && r.warnings.length) bad(`${tag} card "${c.t}": unexpected warning: ${r.warnings[0].message}`);
    preRobot(u, c.code, `${tag} card "${c.t}"`);
    if (before(u) && /\b(s?n?printf)\s*\(/.test(M.strip(c.code))) bad(`${tag} card "${c.t}": printf before the printf unit`);
    const kind = r.compileErrors ? 'compile' : r.error ? 'runtime' : r.waiting ? 'waiting' : r.timeout ? 'timeout' : 'ok';
    if ((c.expect || 'ok') !== kind) bad(`${tag} card "${c.t}": expected ${c.expect || 'ok'}, got ${kind} ${r.compileErrors ? r.compileErrors[0].message : r.error ? r.error.message : ''}`);
    if (verbose || c.predict) console.log(`  ${tag} · ${c.t}\n    out: ${JSON.stringify(r.out)}${r.error ? ' ERR ' + r.error.message : ''}${r.compileErrors ? ' CE ' + r.compileErrors[0].message : ''}` +
      (c.predict ? `\n    predict → ${c.predict.o[c.predict.a]}` : ''));
  });
  const p = u.practice;
  const sens = {}; for (const k in p.sensors || {}) sens[k] = p.sensors[k].value;
  const st = L.advance(p, L.headless(p.starter, sens, p.args, p.files, p.main), 0);
  if (st.done !== 0) bad(tag + ': starter already passes ' + st.done + ' step(s)');
  const soR = L.headless(p.solution, sens, p.args, p.solutionFiles, p.main);
  if (p.solutionLaunch) soR.launch = p.solutionLaunch;
  if (p.solutionFiles && p.solutionFiles.Makefile) {
    const T = ShifraBot.Terminal.headless(Object.assign({}, p.solutionFiles, { [p.main]: p.solution })), m = T.run('make');
    if (m.status || !T.bins[p.solutionLaunch.name]) bad(tag + ': make fails on the solution: ' + m.out);
    else if (!/Nothing to be done/.test(T.run('make').out)) bad(tag + ': the solution Makefile relinks');
  }
  if (soR.warnings && soR.warnings.length) bad(tag + ': solution has a warning: ' + soR.warnings[0].message);
  preRobot(u, p.solution + p.starter, tag + ' practice');
  if (before(u) && /\b(s?n?printf)\s*\(/.test(M.strip(p.solution + p.starter))) bad(tag + ': printf in practice before the printf unit');
  const so = L.advance(p, soR, 0);
  steps += p.steps.length;
  if (so.done !== p.steps.length) bad(`${tag}: solution stops at step ${so.done + 1} (${p.steps[so.done].short}): ${so.why}`);
  console.log(`ok?  ${tag.padEnd(12)} ${u.learn.length} cards · practice ${p.steps.length} steps · starter fails at 1: "${st.why}"`);
});
console.log(`\n${L.units.length} units, ${cards} cards (${vizzes} diagrams, ${traces} memory movies), ${steps} steps. ` + (fails ? fails + ' FAILED' : 'all good'));
process.exit(fails ? 1 : 0);
