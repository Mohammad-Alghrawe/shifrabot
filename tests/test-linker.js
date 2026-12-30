// ShifraBot — multi-file programs (Node only): headers with guards, separate compilation, the linker's errors,
// and positions mapped back to file:line.   node tests/test-linker.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'missions.js', 'linker.js', 'make.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const LK = ShifraBot.Linker, M = ShifraBot.Missions;
let fails = 0;
const ok = (name, cond, info) => { if (cond) console.log('ok   ' + name); else { fails++; console.log('FAIL ' + name + (info ? ' — ' + info : '')); } };
const run = (files, main = 'main.c', args) => {
  const b = LK.build(files, main);
  if (!b.ok) return { b };
  const out = []; const v = new ShifraBot.VM(b.program, { out: (s, k) => { if (k !== 'note') out.push(s); }, now: () => 0, sensor: () => null, args });
  const g = v.run(); let r, err = null;
  try { do { r = g.next(); } while (!r.done); } catch (e) { err = e; }
  return { b, out: out.join(''), err, vm: v };
};
const FT_H = '#ifndef FT_H\n# define FT_H\n\nvoid\tft_putchar(char c);\nvoid\tft_putstr(char *s);\nextern int g_count;\n\n#endif\n';
const base = {
  'main.c': '#include "ft.h"\n\nint g_count = 0;\n\nint main(void)\n{\n    ft_putstr("Hello\\n");\n    ft_putchar(48 + g_count);\n    return (0);\n}\n',
  'ft_putchar.c': '#include <unistd.h>\n#include "ft.h"\n\nvoid ft_putchar(char c)\n{\n    write(1, &c, 1);\n    g_count++;\n}\n',
  'ft_putstr.c': '#include "ft.h"\n\nvoid ft_putstr(char *s)\n{\n    while (*s)\n        ft_putchar(*s++);\n}\n',
  'ft.h': FT_H
};
let r = run(base);
ok('3 files + a guarded header run', r.b.ok && r.out === 'Hello\n6', JSON.stringify(r.out) + ' ' + (r.b.errors || []).map(e => e.message).join('; '));
ok('isMulti', LK.isMulti(base) && !LK.isMulti({ 'main.c': 'int main(void){return 0;}' }));
// header included twice in one file: the guard saves it
r = run(Object.assign({}, base, { 'main.c': '#include "ft.h"\n#include "ft.h"\n' + base['main.c'].replace('#include "ft.h"\n', '') }));
ok('double include + guard', r.b.ok, (r.b.errors || []).map(e => e.message).join());
// … without the guard: an error in that file
r = run(Object.assign({}, base, { 'ft.h': 'typedef struct s_p { int x; } t_p;\nvoid ft_putchar(char c);\nvoid ft_putstr(char *s);\nextern int g_count;\n', 'main.c': '#include "ft.h"\n#include "ft.h"\nint g_count;\nint main(void) { return (0); }\n' }));
ok('double include without guard → error in ft.h', !r.b.ok && r.b.errors[0].file === 'ft.h', JSON.stringify(r.b.errors && r.b.errors[0]));
// missing function → undefined reference
const noStr = Object.assign({}, base); delete noStr['ft_putstr.c'];
r = run(noStr);
ok('undefined reference', !r.b.ok && r.b.stage === 'link' && /undefined reference to `ft_putstr'/.test(r.b.errors[0].message), JSON.stringify(r.b.errors));
// defined twice → multiple definition
r = run(Object.assign({}, base, { 'other.c': '#include "ft.h"\nvoid ft_putchar(char c) { (void)c; }\n' }));
ok('multiple definition', !r.b.ok && /multiple definition of `ft_putchar'/.test(r.b.errors[0].message), JSON.stringify(r.b.errors));
// a variable defined in the header → multiple definition (classic)
r = run(Object.assign({}, base, { 'ft.h': FT_H.replace('extern int g_count;', 'extern int g_count;\nint g_total = 0;'), }));
ok('variable defined in a header', !r.b.ok && /multiple definition of `g_total'/.test(r.b.errors[0].message), JSON.stringify(r.b.errors));
// no main
const noMain = Object.assign({}, base); delete noMain['main.c'];
r = run(noMain, 'ft_putchar.c');
ok('no main', !r.b.ok && /undefined reference to `main'/.test(r.b.errors.map(e => e.message).join()), JSON.stringify(r.b.errors));
// missing header
r = run(Object.assign({}, base, { 'main.c': '#include "libft.h"\nint main(void) { return (0); }\n' }));
ok('missing header', !r.b.ok && /libft.h: No such file/.test(r.b.errors[0].message) && r.b.errors[0].file === 'main.c' && r.b.errors[0].line === 1, JSON.stringify(r.b.errors[0]));
// compile error mapped to the right file and line
r = run(Object.assign({}, base, { 'ft_putstr.c': '#include "ft.h"\n\nvoid ft_putstr(char *s)\n{\n    while (*s)\n        ft_putchar(*s++)\n}\n' }));
ok('compile error → ft_putstr.c:6', !r.b.ok && r.b.errors[0].file === 'ft_putstr.c' && r.b.errors[0].line === 6, JSON.stringify(r.b.errors[0]));
// a call with no prototype in that file
r = run(Object.assign({}, base, { 'ft_putstr.c': 'void ft_putstr(char *s)\n{\n    while (*s)\n        ft_putchar(*s++);\n}\n' }));
ok('no prototype → error in ft_putstr.c', !r.b.ok && r.b.errors[0].file === 'ft_putstr.c', JSON.stringify(r.b.errors[0]));
// runtime error mapped back
r = run(Object.assign({}, base, { 'ft_putstr.c': '#include "ft.h"\n\nvoid ft_putstr(char *s)\n{\n    s = 0;\n    ft_putchar(*s);\n}\n' }));
const w = r.err && LK.where(r.b.program, r.err.pos);
ok('runtime error → ft_putstr.c:6', w && w.file === 'ft_putstr.c' && w.line === 6, JSON.stringify(w) + ' ' + (r.err && r.err.message));
// static helpers with the same name in two files → clear message
r = run(Object.assign({}, base, { 'a.c': 'static int helper(void) { return 1; }\nint fa(void) { return helper(); }\n', 'b.c': 'static int helper(void) { return 2; }\nint fb(void) { return helper(); }\n' }));
ok('two statics with one name → message', !r.b.ok && /static/.test(r.b.errors[0].message), JSON.stringify(r.b.errors));
// #define in one .c doesn't leak into the next
r = run({ 'main.c': '#define N 3\nint get(void);\nint main(void) { return (N + get()); }\n', 'z.c': 'int N2 = 4;\nint get(void) { int N = 1; return (N); }\n' });
ok('#define stays in its file', r.b.ok, JSON.stringify(r.b.errors));
// conditionals
r = run({ 'main.c': '#define DEBUG\n#include <unistd.h>\nint main(void)\n{\n#ifdef DEBUG\n    write(1, "D", 1);\n#else\n    write(1, "R", 1);\n#endif\n#if 0\n    this is not compiled\n#endif\n    return (0);\n}\n' });
ok('#ifdef / #else / #if 0', r.b.ok && r.out === 'D', JSON.stringify(r.out) + JSON.stringify(r.b.errors));
// Makefile $(patsubst): same results as GNU make (only the first % is the stem; $& in a file name is plain text)
const mk = s => ShifraBot.Make.expand(s, {}, {}, []);
ok('patsubst', mk('$(patsubst %.c,%.o,a.c b.c x.h)') === 'a.o b.o x.h', mk('$(patsubst %.c,%.o,a.c b.c x.h)'));
ok('patsubst: only the first %', mk('$(patsubst %.c,obj/%/%.o,a.c)') === 'obj/a/%.o', mk('$(patsubst %.c,obj/%/%.o,a.c)'));
ok('patsubst: $& in a name', mk('$(patsubst %.c,%.o,a$$&b.c)') === 'a$&b.o', mk('$(patsubst %.c,%.o,a$$&b.c)'));
console.log(fails ? fails + ' FAILED' : 'all good');
process.exit(fails ? 1 : 0);
