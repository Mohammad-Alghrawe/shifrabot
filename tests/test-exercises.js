// ShifraBot — exercise tests (Node only): every reference solution compiles without warnings,
// gives the expected output and passes the Grader; every starter and every known wrong solution is KO.
//   node tests/test-exercises.js        (-v prints the Grader trace of every starter)
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'linker.js', 'make.js', 'terminal.js', 'missions.js', 'exercises.js', 'lessons.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const P = ShifraBot.Exercises, L = ShifraBot.Lessons, M = ShifraBot.Missions, verbose = process.argv.includes('-v');
let fails = 0, n = 0, tests = 0;
const bad = m => { fails++; console.log('FAIL ' + m); };
for (const u in P.sets) if (!L.byId(u)) bad('exercises for an unknown unit ' + u);
P.all.forEach(ex => {
  n++;
  const c = ex.kind === 'make' ? { ok: true, warnings: [] } : ex.kind === 'header' ? ShifraBot.Linker.build(Object.assign({}, ex.support, { [ex.file]: ex.ref }), 'main.c') : ShifraBot.C.compile(ex.kind === 'prog' ? ex.ref : ex.ref + '\nint main(void) { return (0); }\n');
  if (!c.ok) return bad(ex.id + ': reference does not compile: ' + c.errors[0].message);
  if (c.warnings.length) bad(ex.id + ': reference has a warning: ' + c.warnings[0].message);
  if (ex.kind === 'header') ex.tests.forEach((t, i) => {
    tests++;
    const r = M.runHeadless('', { files: Object.assign({}, ex.support, { [ex.file]: ex.ref }), main: 'main.c', args: t.args });
    if (r.error || r.compileError || !r.out) bad(ex.id + ' test ' + (i + 1) + ': reference failed: ' + ((r.error || r.compileError || {}).message || 'no output'));
    else if (verbose) console.log('   ' + JSON.stringify(r.out));
  });
  if (ex.kind === 'prog' || ex.kind === 'func') ex.tests.forEach((t, i) => {
    tests++;
    const want = ex.kind === 'prog' ? t.want : t[1];
    const r = ex.kind === 'prog' ? M.runHeadless(ex.ref, { args: t.args }) : M.runHeadless(P.harness(ex.ref, t[0]), { maxSteps: 3e6 });
    if (r.error || r.timeout || r.compileError) bad(ex.id + ' test ' + (i + 1) + ': reference failed: ' + ((r.error || r.compileError || {}).message || 'timeout'));
    else if (want != null && r.out !== want) bad(ex.id + ' test ' + (i + 1) + ': reference gives ' + JSON.stringify(r.out) + ', expected ' + JSON.stringify(want));
    if (r.leaks && r.leaks.length) bad(ex.id + ' test ' + (i + 1) + ': reference leaks');
  });
  const g = P.grade(ex, ex.ref);
  if (!g.ok) bad(ex.id + ': reference is KO: ' + g.why + ' ' + g.lines.map(l => l.s).join(' | '));
  const st = P.grade(ex, P.starter(ex));
  if (st.ok) bad(ex.id + ': the starter passes');
  if (verbose) console.log(st.lines.map(l => '   ' + l.s).join('\n'));
  (ex.wrong || []).forEach((w, i) => { const gw = P.grade(ex, w); if (gw.ok) bad(ex.id + ': wrong solution ' + (i + 1) + ' passes'); else if (verbose) console.log('   wrong ' + (i + 1) + ' → ' + gw.why); });
  console.log('ok?  ' + ex.id.padEnd(14) + ex.name.padEnd(26) + ex.tests.length + ' test(s) · starter KO: ' + st.why);
});
// the Grader's rules themselves
const ex = P.byId('types/00');
const chk = (src, re, name) => { const g = P.grade(ex, src); if (g.ok || !re.test(g.why + ' ' + g.lines.map(l => l.s).join(' '))) bad('rule ' + name + ': ' + g.why); else console.log('ok   rule ' + name.padEnd(16) + g.why); };
chk('#include <unistd.h>\nvoid ft_putchar(char c) { write(1, &c, 1); }\nint main(void) { ft_putchar(65); return (0); }\n', /main/, 'no main');
chk('#include <stdio.h>\nvoid ft_putchar(char c) { printf("%c", c); }\n', /Forbidden function: printf/, 'forbidden');
chk('void ft_putchar(char c) { write(1, &c, 1); }\n', /Werror.*Implicit declaration/, '-Werror');
chk('#include <unistd.h>\nvoid ft_putchar(char c) { write(1, &c, 1) }\n', /Compilation error/, 'compile');
chk('#include <unistd.h>\nvoid ft_putchar(char c) { char *p = 0; *p = c; }\n', /Crash.*NULL/, 'crash');
chk('#include <unistd.h>\nvoid ft_putchar(char c) { while (1) { } }\n', /Timeout/, 'timeout');
chk('#include <unistd.h>\nvoid ft_putchar(char c) { write(1, "c", 1); }\n', /expected/, 'output');
console.log(`\n${n} exercises, ${tests} tests. ` + (fails ? fails + ' FAILED' : 'all good'));
process.exit(fails ? 1 : 0);
