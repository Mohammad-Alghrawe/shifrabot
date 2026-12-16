// ShifraBot — hostile C programs: the compiler and the VM must refuse or stop them, never crash or freeze.
//   node tests/test-security.js
// See docs/SECURITY-TESTS.md for the full checklist (browser and robot tests included).
const fs = require('fs'), vm = require('vm');
const { src } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'missions.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const M = ShifraBot.Missions;

const macroBomb = '#define A0 x\n' + Array.from({ length: 40 }, (_, i) => `#define A${i + 1} A${i} A${i}\n`).join('') +
  'int main(void) { int x = 0; return (A40); }\n';

// [name, C source, what must happen (regexp on the compile error or the runtime result), max milliseconds]
const cases = [
  ['deeply nested ( )', 'int main(void) { return ' + '('.repeat(20000) + '1' + ')'.repeat(20000) + '; }\n', /nested too deeply/, 3000],
  ['deeply nested { }', 'int main(void)' + '{'.repeat(20000) + '}'.repeat(20000) + '\n', /nested too deeply/, 3000],
  ['macro bomb (2^40 tokens)', macroBomb, /grow too big/, 3000],
  ['self-referencing macro', '#define X X + 1\nint main(void) { int X = 0; return (0); }\n', null, 3000],
  ['array too big for memory', 'int main(void) { char big[200000]; big[0] = 1; return (big[0]); }\n', /too big/, 3000],
  ['infinite loop', 'int main(void) { while (1) {} return (0); }\n', 'stops', 5000],
  ['endless recursion', 'int f(int n) { return (f(n + 1) + 1); }\nint main(void) { return (f(0)); }\n', 'stops', 5000],
  ['write through NULL', 'int main(void) { char *p = 0; *p = 1; return (0); }\n', 'stops', 3000],
  ['write past all memory', 'int main(void) { char x; char *p = &x; int i = 0; while (i < 100000) { p[i] = 7; i++; } return (0); }\n', 'stops', 5000],
  ['malloc 1 GB', '#include <stdlib.h>\nint main(void) { char *p = malloc(1000000000); return (p == 0); }\n', 'returned 1', 3000],
  ['negative malloc', '#include <stdlib.h>\nint main(void) { char *p = malloc(-1); return (p == 0); }\n', 'returned 1', 3000],
];

let bad = 0;
for (const [name, code, want, maxMs] of cases) {
  const t0 = Date.now();
  let r, crash = null;
  try { r = M.runHeadless(code, { maxSteps: 2e6 }); } catch (e) { crash = e; }
  const ms = Date.now() - t0;
  let ok, got;
  if (crash) { ok = false; got = 'CRASH: ' + (crash.message || crash); }
  else if (want instanceof RegExp) { got = r.compileErrors ? r.compileErrors[0].message : 'compiled'; ok = want.test(got); }
  else if (want === null) { got = r.compileErrors ? r.compileErrors[0].message : 'ran'; ok = true; }
  else if (want === 'stops') { got = r.compileErrors ? 'compile error: ' + r.compileErrors[0].message : r.error ? r.error.message : r.timeout ? 'stopped after too many steps' : 'returned ' + r.ret; ok = !r.compileErrors && (!!r.error || !!r.timeout); }
  else { got = r.compileErrors ? r.compileErrors[0].message : r.error ? r.error.message : 'returned ' + r.ret; ok = got === want; }
  if (ms > maxMs) { ok = false; got += ` (took ${ms} ms, limit ${maxMs})`; }
  if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(28) + ' ' + String(got).slice(0, 110) + (ok ? ` · ${ms} ms` : ''));
}
console.log('\n' + cases.length + ' hostile programs. ' + (bad ? bad + ' FAILED' : 'all good'));
process.exit(bad ? 1 : 0);
