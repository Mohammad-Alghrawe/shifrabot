// ShifraBot — the editor's built-in examples (the Examples menu, and the first program a visitor sees)
// compile with no error and no warning, and run to the end.
//   node tests/test-examples.js
const fs = require('fs'), vm = require('vm');
const { src } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'missions.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
// the EXAMPLES array of ide.js, read from its source (ide.js needs a browser)
const t = fs.readFileSync(src('ide.js'), 'utf8');
const i = t.indexOf('var EXAMPLES = [') + 'var EXAMPLES = '.length;
let d = 0, j = i;
for (; j < t.length; j++) { if (t[j] === '[') d++; else if (t[j] === ']' && --d === 0) break; }
const EX = new Function('return ' + t.slice(i, j + 1))();
let fails = 0;
for (const [name, lines] of EX) {
  const code = lines.join('\n') + '\n';
  const r = ShifraBot.C.compile(code);
  const msgs = (r.errors || []).concat(r.warnings || []);
  if (msgs.length) { fails++; console.log('FAIL ' + name + ': ' + msgs.map(e => e.message).join(' | ')); continue; }
  const run = ShifraBot.Missions.runHeadless(code, { maxMs: 20000 });
  if (run.error) { fails++; console.log('FAIL ' + name + ' at run time: ' + run.error.message); continue; }
  console.log('ok   ' + name);
}
console.log(EX.length + ' examples. ' + (fails ? fails + ' FAILED' : 'all good'));
process.exit(fails ? 1 : 0);
