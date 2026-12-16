// ShifraBot — #if arithmetic of the preprocessor: C precedence, C integer division, no eval.
//   node tests/test-preprocessor.js
const fs = require('fs'), vm = require('vm');
const { src } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'missions.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const cases = [
  ['1', 1], ['0', 0], ['2 + 3 * 4 == 14', 1], ['(2 + 3) * 4 == 20', 1], ['7 / 2 == 3', 1], ['-7 / 2 == -3', 1],
  ['7 % 3 == 1', 1], ['!0 && 1', 1], ['0 || !1', 0], ['V >= 2', 1], ['defined(V) && V < 10', 1], ['defined NOPE', 0],
  ['1 < 2 == 1', 1], ['10 - 2 - 3 == 5', 1]
];
let bad = 0;
for (const [e, want] of cases) {
  const code = '#define V 3\n#if ' + e + '\nint x = 1;\n#else\nint x = 0;\n#endif\nint main(void) { put_nbr(x); return (0); }\n';
  const r = ShifraBot.Missions.runHeadless(code, {});
  const got = r.compileErrors ? 'compile error: ' + r.compileErrors[0].message : r.out;
  if (got !== String(want)) { bad++; console.log('FAIL #if ' + e + ' -> ' + got); }
}
const z = ShifraBot.Missions.runHeadless('#if 1 / 0\n#endif\nint main(void) { return (0); }\n', {});
if (!(z.compileErrors && /can't be read/.test(z.compileErrors[0].message))) { bad++; console.log('FAIL #if 1 / 0 should be refused'); }
console.log((cases.length + 1) + ' cases. ' + (bad ? bad + ' FAILED' : 'all good'));
process.exit(bad ? 1 : 0);
