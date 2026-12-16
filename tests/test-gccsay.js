// ShifraBot — "gcc says" (gccsay.js): for each common mistake, the gcc message shown under ShifraBot's message.
// Also counts how many of the course's error demos (cards with expect: 'compile', practice starters) get one.
//   node tests/test-gccsay.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('../tools/app-files');
global.window = global;
for (const f of ['face.js', 'cc.js', 'vm.js', 'linker.js', 'make.js', 'terminal.js', 'memview.js', 'missions.js', 'lessons.js', 'gccsay.js'])
  vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const G = ShifraBot.GccSays, L = ShifraBot.Lessons;
let fails = 0;
const bad = m => { fails++; console.log('FAIL ' + m); };
const main = body => 'int main(void)\n{\n' + body + '\n    return (0);\n}\n';
function first(src) {
  const r = ShifraBot.C.compile(src);
  const e = (r.errors && r.errors[0]) || (r.warnings && r.warnings[0]);
  return e ? { e, gcc: G.lookup(e, src, 'main.c') } : null;
}
const CASES = [
  [main('    int lives = 3\n    put_nbr(lives);'), /^main\.c:4:5: error: expected ‘;’ before ‘put_nbr’$/],
  [main('    put_nbr(totl);'), /error: ‘totl’ undeclared \(first use in this function\)/],
  [main('    Int x = 3;'), /error: unknown type name ‘Int’/],
  [main('    int case = 2;'), /error: expected identifier or ‘\(’ before ‘case’/],
  [main('    int a = 1, b = 2;\n    int c = a+++++b;'), /error: lvalue required as increment operand/],
  [main('    int x = 1;\n    int x = 2;'), /error: redefinition of ‘x’/],
  [main('    int m = 09;'), /error: invalid digit ‘9’ in octal constant/],
  [main('    put_str("hi\\n);'), /error: missing terminating " character/],
  [main('    int x = 2; /* oops'), /error: unterminated comment/],
  [main('    char c = 300;\n    put_nbr(c);'), /warning: overflow in conversion from ‘int’ to ‘char’ changes value from ‘300’ to ‘44’ \[-Woverflow\]/],
  [main('    int x = 1;\n    if (x = 5)\n        put_nbr(x);'), /warning: suggest parentheses around assignment used as truth value/],
  [main('    int x = 2;\n    if (x > 5);\n        put_nbr(x);'), /warning: suggest braces around empty body in an ‘if’ statement/],
  [main('    foo(3);'), /warning: implicit declaration of function ‘foo’/],
  ['int f(int a)\n{\n    if (a)\n        return (1);\n}\n' + main('    put_nbr(f(1));'), /warning: control reaches end of non-void function/],
  ['int f(int a, int b)\n{\n    return (a + b);\n}\n' + main('    put_nbr(f(1));'), /error: too few arguments to function ‘f’/],
  ['#include <stdio.h>\n' + main('    printf("%d\\n", "hi");'), /warning: format ‘%d’ expects argument of type ‘int’/],
  [main('    break;'), /error: break statement not within loop or switch/],
  ['#include <string.h>\n' + main('    char s[4];\n    s = "hi";'), /error: assignment to expression with array type/],
  ['int main(void)\n{\n    int x = 1;\n    put_nbr(x);\n', /error: expected declaration or statement at end of input/],
];
CASES.forEach(([src, want], i) => {
  const r = first(src);
  if (!r) return bad('case ' + i + ': compiles without a message');
  if (!r.gcc) return bad('case ' + i + ': no gcc line for: ' + r.e.message);
  if (!want.test(r.gcc)) return bad('case ' + i + ': ' + r.gcc + '\n     for: ' + r.e.message);
  console.log('ok   ' + r.e.message.slice(0, 60).padEnd(60) + ' → ' + r.gcc);
});
// coverage over the course's own error demos
let demos = 0, covered = 0;
const miss = [];
L.units.forEach(u => {
  const srcs = u.learn.filter(c => c.expect === 'compile' && c.code).map(c => c.code).concat([u.practice.starter]);
  srcs.forEach(src => {
    const r = ShifraBot.C.compile(src);
    (r.errors || []).forEach(e => { demos++; if (G.lookup(e, src)) covered++; else miss.push(u.id + ': ' + e.message); });
  });
});
console.log('\ncourse error demos with a gcc line: ' + covered + ' / ' + demos);
miss.forEach(m => console.log('  (none) ' + m));
if (covered / demos < 0.8) bad('fewer than 80% of the course\'s error demos get a gcc line');
console.log(fails ? fails + ' FAILED' : 'all good');
process.exit(fails ? 1 : 0);
