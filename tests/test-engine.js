// ShifraBot — engine tests (Node only, not part of the app): compile errors, warnings, runtime errors.
//   node tests/test-engine.js
const { run } = require('../tools/run-c');
const W = s => `int main() {\n${s}\n  return 0;\n}\n`;
const cases = [
  ['missing semi', W('  face.mood = 1\n  face.eye_open = 50;'), /Missing ';'/, 2],
  ['message assign', W('  face.message = "Hi";'), /Arrays can't be changed/, 2],
  ['undeclared', W('  i = 5;'), /'i' is not declared/],
  ['typo func', W('  sleep(100);'), /sleep_ms/],
  ['typo func2', W('  pritnf("x");'), /printf/],
  ['field typo', W('  face.colour = 2;'), /eye_color/],
  ['Face type', W('  Face.mood = 2;'), /lowercase/],
  ['happy const', W('  face.mood = HAPPY;'), /MOOD_HAPPY/],
  ['single quote str', W("  printf('hello');"), /Single quotes/],
  ['curly quote', W('  printf(“hi”);'), /curly|isn't C/],
  ['arabic semicolon', W('  face.mood = 1؛'), /isn't C/],
  ['unclosed brace', 'int main() {\n  if (1) {\n  face.mood = 1;\n  return 0;\n}\n', /never closed/],
  ['no main', 'int f() { return 1; }\n', /main\(\)/],
  ['dot on ptr', W('  Face *f = &face;\n  f.mood = 1;'), /use ->/],
  ['arrow on struct', W('  face->mood = 1;'), /use '\.'/],
  ['arg count', W('  sleep_ms(1, 2);'), /takes 1 value/],
  ['void return', 'void f() { return 5; }\nint main() { f(); return 0; }', /void, so it can't return/],
  ['break outside', W('  break;'), /inside a loop/],
  ['type order', W('  x int;'), /type comes first|not declared/],
  ['str too long', W('  char s[4] = "hello";'), /holds only 4/],
  ['ptr from int', W('  int *p = 5;'), /number into a pointer/],
  ['funcptr', 'int main() { int (*f)(int); return 0; }', /Function pointers/],
  ['int x int', W('  int int = 3;'), /keyword/],
  ['redeclare', W('  int a = 1;\n  int a = 2;'), /already declared on line 2/],
  ['struct twice face', 'typedef struct { int a; } Face;\nint main(){return 0;}', /already/],
  ['octal 08', W('  int x = 08;'), /octal/],
  ['number name', W('  int 3x = 1;'), /valid number or name/],
  ['too many init', W('  int a[2] = {1,2,3};'), /holds only 2/],
  ['deref int', W('  int x = 1;\n  *x = 2;'), /not a pointer/],
  ['unknown include', '#include <math.h>\nint main(){ return 0; }', null, 0, /math.h/],
  ['assign in if', W('  int x = 1;\n  if (x = 2) x = 3;'), null, 0, /Did you mean '=='/],
  ['== statement', W('  int x = 1;\n  x == 2;'), null, 0, /does nothing/],
  ['if semicolon', W('  int x = 1;\n  if (x > 0);\n  x = 3;'), null, 0, /controls nothing/],
  ['wrap warn', W('  face.look_x = 150;'), null, 0, /150 doesn't fit in int8_t \(-128\.\.127\), so face\.look_x becomes -106/],
  ['printf mismatch', W('  int x = 3;\n  printf("%s", x);'), null, 0, /%s prints text/],
  ['else no if', W('  else { }'), /no 'if'/],
  ['for commas', W('  for (int i = 0, i < 3, i++) {}'), /for loop/],
  ['call no type', 'foo() { }\nint main(){return 0;}', /no return type/],
  ['code outside', 'face.mood = 1;\nint main(){return 0;}', /inside a function/],
  ['ptr arith void', W('  void *p = &face;\n  p++;'), /void \*/],
  ['nested func', 'int main() { int f() { return 1; } return 0; }', /outside other functions|Missing/],
  ['macro arg count', '#define SQ(x) x*x\nint main(){return SQ(1,2);}', /takes 1 argument, not 2/],
  ['const assign', W('  const int k = 3;\n  k = 4;'), /is const/],
  ['string literal write', W('  char *s = "hi";\n  s[0] = 1;'), null, 0, null, /string literal/],
  ['battery typo', W('  int b = battery();'), /read_battery/],
  ['implicit write', W('  write(1, "a", 1);'), null, 0, /Implicit declaration of 'write'.*unistd\.h/],
  ['implicit malloc', W('  char *p = malloc(4);\n  free(p);'), null, 0, /stdlib\.h/],
  ['main argv ok', '#include <unistd.h>\nint main(int argc, char **argv) { write(1, argv[0], 1); return 0; }', null, 0, /^$/],
  ['main bad params', 'int main(int x) { return 0; }', /int argc, char \*\*argv/],
];
let pass = 0;
for (const [name, src, errRe, line, warnRe, rtRe] of cases) {
  const r = run(src);
  let ok = true, info = '';
  if (errRe) {
    if (r.ok) { ok = false; info = 'expected error, compiled OK'; }
    else { const e = r.errors[0]; info = `L${e.line}:${e.col} ${e.message} | ${e.hint}`; if (!errRe.test(e.message + ' ' + e.hint)) ok = false; if (line && e.line !== line) { ok = false; info += ' (line?)'; } }
  } else {
    if (!r.ok) { ok = false; info = 'unexpected error: ' + r.errors[0].message; }
    else if (warnRe) { const w = r.warnings.map(w => w.message + ' ' + w.hint).join(' / '); info = w; if (!warnRe.test(w)) ok = false; }
    if (rtRe) { const e = r.runtimeError; info = e ? `RT L${e.line}: ${e.message}` : 'no runtime error'; if (!e || !rtRe.test(e.message)) ok = false; }
  }
  if (ok) pass++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(20) + info);
}
console.log(pass + '/' + cases.length);



{
const cases = [
  ['null deref', W('  int *p = NULL;\n  *p = 5;'), /NULL pointer/, 3],
  ['past face', W('  for (int i = 0; i < 30; i++) face.message[i] = 65;'), /byte \+23 of face/],
  ['face idx 16 ok', W('  face.message[16] = 3;\n  printf("%d", face.mood);'), null],
  ['div zero', W('  int z = 0;\n  int x = 5 / z;'), /Division by zero/, 3],
  ['recursion', 'int f(int n) { return f(n + 1); }\nint main() { f(0); return 0; }', /Too many function calls/],
  ['global overflow', 'int a[4];\nint main() { for (int i = 0; i <= 10; i++) a[i] = 1; return 0; }', /doesn't belong/],
  ['random bad', W('  int r = random(5, 5);'), /bigger/],
  ['printf null %s', W('  char *s = 0;\n  printf("%s\\n", s);'), null],
  ['sleep huge', W('  sleep_ms(4000000000);'), /10 minutes/],
  ['use after free', '#include <stdlib.h>\n' + W('  int *p = malloc(8);\n  free(p);\n  p[0] = 1;'), /Use after free.*freed at line 4/, 5],
  ['double free', '#include <stdlib.h>\n' + W('  char *p = malloc(8);\n  free(p);\n  free(p);'), /Double free/, 5],
  ['heap overflow', '#include <stdlib.h>\n' + W('  char *p = malloc(3);\n  for (int i = 0; i <= 3; i++) p[i] = 65;'), /Heap buffer overflow.*block of 3 bytes/],
  ['free stack', '#include <stdlib.h>\n' + W('  int x;\n  free(&x);'), /didn't come from malloc/],
  ['free middle', '#include <stdlib.h>\n' + W('  char *p = malloc(8);\n  free(p + 2);'), /exact address/],
  ['write fd 1', '#include <unistd.h>\n' + W('  char c = 65;\n  write(1, &c, 1);\n  write(1, "BC\\n", 3);'), null],
];
for (const [name, src, re, line] of cases) {
  const r = run(src);
  if (!r.ok) { console.log('FAIL ' + name + ' compile: ' + r.errors[0].message); continue; }
  const e = r.runtimeError;
  let ok = re ? (e && re.test(e.message) && (!line || e.line === line)) : !e;
  console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(18) + (e ? `L${e.line}: ${e.message} | ${e.hint}` : 'out=' + JSON.stringify(r.out)));
}
// runtime notes
let r = run(W('  int v = 100;\n  for (int i = 0; i < 3; i++) { face.look_x = v; v += 20; }\n  uint8_t c = 250;\n  for (int i = 0; i < 10; i++) c++;\n  face.mood = -1 + v - v;\n  float f = 2.5f;\n  int k = f;'));
console.log('notes:', r.notes);
// step events & face address
r = run(W('  uint8_t *p = (uint8_t *)0x1000;\n  p[16] = 4;\n  printf("%d %p %p\\n", face.mood, &face, &face.mood);'));
console.log(r.out, r.runtimeError && r.runtimeError.message);
// sensors
r = run(W('  printf("%d %d\\n", read_battery(), read_temp());'), { sensor: n => n === 'battery' ? 140 : null });
console.log('sensors:', JSON.stringify(r.out), r.out === '100 22\n' ? 'ok' : 'FAIL');
// heap: leak note, garbage, calloc, NULL when full; argv
r = run('#include <stdlib.h>\n#include <unistd.h>\n' + W('  char *a = malloc(2);\n  char *b = calloc(2, 1);\n  put_nbr(a[0]); put_nbr(b[0]);\n  free(b);'));
console.log('heap:', JSON.stringify(r.out), r.notes.map(n => n.msg || n).join(' / '), r.out === '-660' && /leak: 2 bytes.*line 4/.test(r.notes.map(n => n.msg || n).join()) ? 'ok' : 'FAIL');
r = run('#include <stdlib.h>\n' + W('  int n = 0;\n  while (malloc(1024)) n++;\n  put_nbr(n);'));
console.log('heap full → NULL:', r.out, /^1[0-9]$/.test(r.out) ? 'ok' : 'FAIL');
}
