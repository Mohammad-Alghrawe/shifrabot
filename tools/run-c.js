// ShifraBot — run a C file with the engine in Node (not part of the app):  node tools/run-c.js file.c
// Node harness: load the app's classic scripts and run a C file to completion.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('./app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
function run(src, opts = {}) {
  const r = ShifraBot.C.compile(src);
  let out = '';
  const notes = [];
  if (!r.ok) return { ok: false, errors: r.errors, warnings: r.warnings };
  const m = new ShifraBot.VM(r.program, { out: (s, k) => { if (k === 'note') notes.push(s.msg); else out += s; }, now: () => Date.now(), sensor: opts.sensor });
  const g = m.run();
  let res, steps = 0, val;
  try {
    for (;;) {
      res = g.next(val); val = undefined;
      if (res.done) break;
      if (res.value.t === 'touch') val = opts.touch || 1;
      if (++steps > (opts.max || 5e6)) throw new Error('too many steps');
    }
  } catch (e) { if (!e.shifra) throw e; return { ok: true, out, runtimeError: e, notes, warnings: r.warnings, vm: m }; }
  return { ok: true, out, ret: res.value, notes, warnings: r.warnings, vm: m, steps };
}
module.exports = { run };
if (require.main === module) {
  const src = fs.readFileSync(process.argv[2], 'utf8');
  const r = run(src);
  if (!r.ok) { r.errors.forEach(e => console.log(`ERROR line ${e.line}:${e.col} ${e.message}${e.hint ? ' | ' + e.hint : ''}`)); process.exit(2); }
  r.warnings.forEach(e => console.log(`WARN line ${e.line}: ${e.message}`));
  process.stdout.write(r.out);
  if (r.runtimeError) console.log(`RUNTIME line ${r.runtimeError.line}: ${r.runtimeError.message}`);
}
