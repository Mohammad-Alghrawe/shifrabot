// ShifraBot — builds ShifraBot_Solutions.html: every exercise with its subject, a reference
// solution, the key idea, the tests the Grader runs (with the real expected output) and typical KO
// mistakes. Generated from exercises.js, so it always matches what the Grader grades.
//   node tools/build-solutions.js          → teacher/ShifraBot_Solutions.html (never published)
const fs = require('fs'), path = require('path'), vm = require('vm');
const { src, ROOT } = require('./app-files');
global.window = global;
for (const f of ['version.js', 'face.js', 'cc.js', 'vm.js', 'linker.js', 'make.js', 'terminal.js', 'missions.js', 'lessons.js', 'exercises.js']) vm.runInThisContext(fs.readFileSync(src(f), 'utf8'), { filename: f });
const P = ShifraBot.Exercises, L = ShifraBot.Lessons, M = ShifraBot.Missions;

// the key idea of every exercise — what to understand, not just what to type
const IDEA = {
  'hello/00': 'Count the bytes: 13 visible characters + 1 for `\\n` = 14. write writes exactly that many — no more, no less.',
  'hello/01': 'One write is enough: the three lines are one string of 3 × 6 = 18 bytes. Each `\\n` counts as one byte.',
  'robot/00': 'Change only what the subject asks; every other field keeps its default, and the Grader compares all 23 bytes. `strcpy` needs `<string.h>`.',
  'robot/01': 'Use the names (`MOOD_SLEEP`, `COLOR_PURPLE`) — the byte is the same, but the code says what it means.',
  'syntax/00': "`0x3`, `03`, `0b11` and `'\\3'` are four spellings of the same number. A leading 0 means octal, and `'\\3'` is the character whose code is 3.",
  'types/00': 'write wants an address, not a value. `c` is the value, `&c` is where it lives: write 1 byte from there.',
  'ops/00': 'Parentheses first: `(a + b) / 2`. Without them `/` wins and you get `a + b / 2`. Integer division cuts towards zero, so −7 / 2 is −3.',
  'ops/01': '`n % 2 == 0`, not `n % 2`: for negative n, `-3 % 2` is −1 (not 1), so only the comparison with 0 is safe.',
  'ops/02': '`n % 10` is the last digit, `n / 10` the first. Rebuild: last × 10 + first.',
  'casts/00': 'A digit character minus `\'0\'` is its value. Check the range first, or `\'a\' - \'0\'` gives 49.',
  'casts/01': 'The opposite direction: value + `\'0\'`. 7 + 48 = 55 = `\'7\'`.',
  'casts/02': 'A cast cuts towards zero, it never rounds. So add 0.5 for positive numbers and subtract 0.5 for negative ones, then cast.',
  'decide/00': 'Zero is not negative: `n < 0`, not `n <= 0`. INT_MIN is just another negative number here.',
  'decide/01': 'Start with `max = a` (not 0 — all three could be negative), then let b and c replace it if bigger.',
  'decide/02': 'Reject out-of-range scores first, then test from the top down: once `score >= 90` failed, `>= 80` means 80–89.',
  'for/00': 'Characters are numbers: a loop from `\'a\'` to `\'z\'` walks the alphabet. Write each with `write(1, &c, 1)`.',
  'for/01': 'Same loop backwards: start at `\'z\'`, stop after `\'a\'`, `c--`.',
  'for/02': 'Same idea with the digit characters `\'0\'` … `\'9\'`.',
  'for/03': 'Three nested loops, each starting one above the previous digit, so every combination is ascending and unique. No `, ` after the last one (789).',
  'while/00': 'Divide by 10 until one digit is left. Testing `n >= 10 || n <= -10` works for negatives without ever writing `-n` — so INT_MIN is safe.',
  'while/01': 'Test `i <= nb / i` instead of `i * i <= nb`: near the int limit, `i * i` overflows and the loop goes wrong.',
  'while/02': 'Divisors only need to be tried up to √nb, with the same `i <= nb / i` trick. 0 and 1 are not prime.',
  'func/00': 'Multiply down from nb to 2. Handle the edge cases first: negative → 0, 0! = 1.',
  'func/01': 'n! = n × (n−1)!. The base case (`nb <= 1`) stops the recursion; without it the stack overflows.',
  'func/02': 'Multiply nb into the result `power` times. power < 0 → 0; power 0 → the loop never runs and 1 is returned.',
  'func/03': 'Two base cases (index 0 and 1), then the definition itself: f(n) = f(n−1) + f(n−2).',
  'arrays/00': 'Swap the first and last, move inwards, stop at the middle (`size / 2`). Going further swaps everything back.',
  'arrays/01': 'Bubble sort: compare neighbours and swap if out of order. After each pass the biggest value is at the end, so each pass can stop one earlier.',
  'arrays/02': 'Start with `tab[0]`, not 0 — an array of only negative numbers would return 0. And check `len == 0` before reading `tab[0]`.',
  'strings/00': 'Count the characters up to `\\0`, then one write with that length.',
  'strings/01': 'Walk until `str[i]` is `\\0`. The `\\0` is not counted.',
  'strings/02': 'Copy every character, then **add the `\\0`** — the loop stops before copying it. Return dest.',
  'strings/03': 'Advance while both are equal and not finished, then subtract — as `unsigned char`, like the real strcmp.',
  'strings/04': 'A lowercase letter is 32 above its uppercase twin. Change only `\'a\'` … `\'z\'`; leave everything else.',
  'putnbr/00': 'Recursion prints the digits in order. INT_MIN can’t be negated in an int, so it is handled before anything else.',
  'putnbr/01': 'Three loops in a row: white space, signs (count the minuses), digits (`result * 10 + digit`).',
  'putnbr/02': 'Validate the base first. Then it’s ft_putnbr with `len` instead of 10 — on an `unsigned int`, so INT_MIN works.',
  'printf/00': '`%3d` pads to 3 columns, `%02X` prints 2 uppercase hex digits. A char is promoted to int, so `%d` and `%c` both work.',
  'printf/01': 'Print the sign yourself: for −50 cents, `-50 / 100` is 0, and printf would show `0.-50`. `%02d` pads the cents.',
  'structs/00': 'A struct passed by value is a copy: read `a.x`, `b.x`… Take the absolute value of each difference.',
  'structs/01': 'Keep the index of the best so far. Use `>` (not `>=`) so the first of two equal ages wins.',
  'pointers/00': '`*nbr = 42` writes into the int that nbr points to — the caller’s variable.',
  'pointers/01': 'Nine stars to follow nine arrows, ending at the int.',
  'pointers/02': 'A temporary variable: without it, the first assignment destroys a value you still need.',
  'pointers/03': 'Two results from one function: write them through the pointers.',
  'pointers/04': 'Compute `*a / *b` into a temporary **before** changing *a — otherwise `*a % *b` uses the new value.',
  'heap/00': '`len + 1` bytes: the copy needs its `\\0`. Check malloc’s NULL. The caller frees.',
  'heap/01': '`(max - min) * sizeof(int)` bytes — malloc counts bytes, not ints. min ≥ max → NULL.',
  'heap/02': '`(*range)[i]`, with the parentheses: first follow the pointer to the array, then index it. `*range[i]` means something else.',
  'args/00': 'argv[0] is the program name. Cast unused parameters to void: `(void)argc;`.',
  'args/01': 'Start at 1 (skip the name), stop before argc.',
  'args/02': 'Start at argc − 1, stop at 1.',
  'args/03': 'Sort the pointers in argv, not the characters — swapping two `char *` swaps whole words.',
  'files/00': 'A header is only promises: each prototype is the first line of the function plus `;`. The guard makes a second `#include "ft.h"` harmless. The Grader brings the definitions in its own `.c` file — a wrong type there is a compile error.',
  'files/01': 'A macro is text pasted in place. `EVEN(nbr)` becomes `((nbr) % 2 == 0)`: the parentheses keep it right for any argument. The header also includes `<unistd.h>`, because main.c calls write and includes only this header.',
  'files/02': 'Parenthesize the parameter **everywhere** and the whole body: without them `ABS(2 - 5)` turns into `2 - 5 < 0 ? -2 - 5 : 2 - 5`, which is −7.',
  'files/03': 'A `typedef struct s_point { … } t_point;` in the header: every file that includes it knows the type and its size (8 bytes here).',
  'files/04': 'The library depends on the `.o` files, and each `.o` on its `.c`: make rebuilds only what is older than its dependencies. A rule whose target is never created (or is .PHONY) runs every time — that is a relink.',
  'bits/00': 'Bit i is `(octet >> i) & 1`. Start at 7 (the most significant) and add `\'0\'` to print it.',
  'bits/01': 'Take the lowest bit of octet and push it into r from the right, 8 times.',
  'bits/02': '`octet >> 4` moves the high half down, `octet << 4` moves the low half up; the return type cuts away the overflow.',
  'bits/03': 'Add `n & 1`, shift right, until n is 0. Unsigned, so `>>` fills with zeros.',
  'memory/00': 'Copy at most n, then pad with `\\0` up to n. If src is long, dest gets **no** terminator — strncpy’s famous trap.',
  'memory/01': 'At most size − 1 characters and always a `\\0`. Return strlen(src): if it is ≥ size, the text was cut.'
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
// small C highlighter (done here, so the page needs no script for it)
const KW = new Set('auto break case char const continue default do double else enum extern float for goto if int long register return short signed sizeof static struct switch typedef union unsigned void volatile while bool uint8_t int8_t uint16_t int16_t uint32_t int32_t size_t NULL'.split(' '));
function hl(src) {
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(#\s*\w+[^\n]*)|\b(0[xX][0-9a-fA-F]+|0[bB][01]+|\d+\.?\d*[fF]?)\b|\b([A-Za-z_]\w*)\b(\s*\()?/g;
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index)); last = re.lastIndex;
    if (m[1]) out += '<i class="c">' + esc(m[1]) + '</i>';
    else if (m[2]) out += '<i class="s">' + esc(m[2]) + '</i>';
    else if (m[3]) out += '<i class="p">' + esc(m[3]) + '</i>';
    else if (m[4]) out += '<i class="n">' + esc(m[4]) + '</i>';
    else if (KW.has(m[5])) out += '<i class="k">' + m[5] + '</i>' + (m[6] || '');
    else if (m[6]) out += '<i class="f">' + m[5] + '</i>' + esc(m[6]);
    else if (/^(MOOD|COLOR|FX|TOUCH)_/.test(m[5]) || m[5] === 'face') out += '<i class="n">' + m[5] + '</i>';
    else out += m[5];
  }
  return out + esc(src.slice(last));
}
const shown = s => s === '' ? '<span class="nothing">(nothing)</span>' : esc(s).replace(/\t/g, '<span class="ws">→</span>\t').replace(/\n/g, '<span class="ws">⏎</span>\n');

let fails = 0, nTests = 0;
const units = L.units.filter(u => P.of(u.id).length);
let nav = '', body = '';
units.forEach(u => {
  const ui = L.units.indexOf(u) + 1, xs = P.of(u.id);
  nav += `<a href="#u-${u.id}"><b>${ui}</b> ${esc(u.title)} <span>${xs.length}</span></a>`;
  body += `<section class="unit" id="u-${u.id}"><h2><span class="num">UNIT ${ui}</span>${esc(u.title)}</h2>`;
  xs.forEach(ex => {
    const g = P.grade(ex, ex.ref);
    if (!g.ok) { fails++; console.log('reference KO: ' + ex.id + ' ' + g.why); }
    const multi = ex.kind === 'header' || ex.kind === 'make';
    const tests = ex.kind === 'make' ? (() => {
      nTests++;
      const fsx = Object.assign({}, ex.support, { Makefile: ex.ref }), T = ShifraBot.Terminal.headless(fsx);
      return ['make', 'make', 'ar t libft.a', 'make clean', 'make fclean', 'make re'].map((c, i) => `<tr><td class="ti">${i + 1}</td><td><pre class="call">$> ${esc(c)}</pre></td><td><pre class="out">${esc(T.run(c).out.trimEnd()) || '(nothing)'}</pre></td></tr>`).join('');
    })() : ex.kind === 'header' ? ex.tests.map((t, i) => {
      nTests++;
      const r = M.runHeadless('', { files: Object.assign({}, ex.support, { [ex.file]: ex.ref }), main: 'main.c', args: t.args });
      return `<tr><td class="ti">${i + 1}</td><td><pre class="call">$> ./${esc(ex.name.replace(/\.h$/, '') + (t.args && t.args.length ? ' ' + t.args.join(' ') : ''))}</pre></td><td><pre class="out">${shown(r.out)}</pre></td></tr>`;
    }).join('') : ex.tests.map((t, i) => {
      nTests++;
      const r = ex.kind === 'prog' ? M.runHeadless(ex.ref, { args: t.args }) : M.runHeadless(P.harness(ex.ref, t[0]), { maxSteps: 3e6 });
      const call = ex.kind === 'prog' ? '$> ./' + ex.name + (t.args && t.args.length ? ' ' + t.args.join(' ') : '') : t[0].split('\n').map(l => l.trim()).join('\n');
      const face = ex.face ? '<div class="face">final face: ' + (() => { const f = r.frames[r.frames.length - 1].f; return ShifraBot.Face.FIELDS.map(x => x.name + ' = ' + JSON.stringify(f[x.name])).join(' · '); })() + '</div>' : '';
      return `<tr><td class="ti">${i + 1}</td><td><pre class="call">${ex.kind === 'prog' ? esc(call) : hl(call)}</pre></td><td><pre class="out">${shown(r.out)}</pre>${face}</td></tr>`;
    }).join('');
    const wrong = (ex.wrong || []).map(w => {
      const gw = P.grade(ex, w);
      return `<div class="wrong"><div class="why">✗ ${esc(gw.why)}${gw.lines.filter(l => l.k === 'info' && /expected|got|Crash|line/.test(l.s)).slice(0, 2).map(l => '<br><span>' + esc(l.s.trim()) + '</span>').join('')}</div><pre class="code">${hl(w.trimEnd())}</pre></div>`;
    }).join('');
    body += `<article class="ex" id="${ex.id.replace('/', '-')}" data-search="${esc((ex.name + ' ' + u.title + ' ' + ex.id).toLowerCase())}">
<header><span class="exn">ex${ex.n}</span><h3>${esc(ex.name)}</h3><a class="perma" href="#${ex.id.replace('/', '-')}">#</a></header>
<div class="subject">
  <div class="row"><span>Turn-in file</span><code>${esc(ex.file)}</code></div>
  ${ex.kind === 'make' ? '' : `<div class="row"><span>Allowed functions</span><code>${ex.allowed.length ? esc(ex.allowed.join(', ')) : 'none'}</code></div>`}
  <div class="row"><span>${ex.kind === 'func' ? 'Prototype' : 'Turn in'}</span><code>${ex.kind === 'func' ? esc(ex.proto) : ex.kind === 'header' ? 'a header (the Grader brings its own main.c)' : ex.kind === 'make' ? 'a Makefile' : 'a program (with main)'}</code></div>
  <div class="text">${md(ex.text)}</div>${ex.example ? `<pre class="example">${esc(ex.example)}</pre>` : ''}
  ${(ex.rules || []).length ? '<div class="rules">Extra rules: ' + ex.rules.map(r => esc(r.msg)).join(' · ') + '</div>' : ''}
</div>
<details class="sol"><summary>Show the solution</summary>
  <div class="idea"><b>Key idea.</b> ${md(IDEA[ex.id] || '')}</div>
  <div class="codebox"><div class="cap">${esc(ex.file)}<button class="copy" title="Copy">Copy</button></div><pre class="code">${ex.kind === 'make' ? esc(ex.ref.trimEnd()) : hl(ex.ref.trimEnd())}</pre></div>
  ${multi ? Object.keys(ex.support).map(n => `<div class="codebox given"><div class="cap">${esc(n)} · given</div><pre class="code">${hl(ex.support[n].trimEnd())}</pre></div>`).join('') : ''}
  <h4>What the Grader tests</h4>
  <table class="tests"><thead><tr><th>#</th><th>${ex.kind === 'func' ? 'Its main calls' : 'Command'}</th><th>Expected output</th></tr></thead><tbody>${tests}</tbody></table>
  ${wrong ? '<h4>Typical KO</h4>' + wrong : ''}
</details>
</article>`;
    if (!IDEA[ex.id]) { fails++; console.log('no key idea for ' + ex.id); }
  });
  body += '</section>';
});

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ShifraBot · Exercises — Solutions</title>
<style>
:root { --bg:#0b0e15; --panel:#121723; --line:#262c3b; --text:#d9e0ee; --dim:#8a93a8; --cyan:#00E5FF; --green:#39FF6A; --red:#FF6E6E; --yellow:#FFD54F; --mono: ui-monospace, Menlo, Consolas, "Courier New", monospace; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.top { position: sticky; top: 0; z-index: 5; display: flex; gap: 14px; align-items: center; padding: 12px 22px; background: rgba(11,14,21,.92); backdrop-filter: blur(6px); border-bottom: 1px solid var(--line); }
.brand { font: 700 15px var(--mono); letter-spacing: .2em; color: var(--cyan); }
.top .sub { color: var(--dim); font-size: 13px; }
.top input { margin-left: auto; width: min(260px, 40vw); background: var(--panel); border: 1px solid var(--line); border-radius: 8px; color: var(--text); padding: 7px 10px; font: 13px var(--mono); }
.top button { background: var(--panel); border: 1px solid var(--line); color: var(--text); border-radius: 8px; padding: 7px 10px; cursor: pointer; font-size: 13px; }
.top button:hover { border-color: var(--cyan); }
.wrap { display: grid; grid-template-columns: 250px 1fr; max-width: 1240px; margin: 0 auto; }
nav { position: sticky; top: 58px; align-self: start; height: calc(100vh - 58px); overflow: auto; padding: 18px 10px 30px 18px; border-right: 1px solid var(--line); }
nav a { display: flex; gap: 8px; align-items: baseline; padding: 5px 8px; border-radius: 7px; color: var(--text); text-decoration: none; font-size: 14px; }
nav a b { font: 600 11px var(--mono); color: var(--dim); min-width: 18px; }
nav a span { margin-left: auto; font: 11px var(--mono); color: var(--dim); }
nav a:hover { background: var(--panel); color: var(--cyan); }
main { padding: 10px 28px 80px; min-width: 0; }
.intro { margin: 18px 0 8px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--dim); font-size: 14px; }
.intro b { color: var(--text); }
.unit h2 { margin: 34px 0 10px; font-size: 22px; display: flex; gap: 12px; align-items: baseline; }
.num { font: 600 12px var(--mono); letter-spacing: .15em; color: var(--cyan); }
.ex, .unit { scroll-margin-top: 70px; }
.ex { border: 1px solid var(--line); border-radius: 14px; background: var(--panel); margin: 14px 0; overflow: hidden; }
.ex > header { display: flex; align-items: center; gap: 10px; padding: 12px 16px 0; }
.exn { font: 700 12px var(--mono); color: var(--bg); background: var(--cyan); border-radius: 6px; padding: 2px 7px; }
.ex h3 { margin: 0; font: 600 17px var(--mono); }
.perma { margin-left: auto; color: var(--dim); text-decoration: none; }
.subject { padding: 8px 16px 12px; }
.row { display: flex; gap: 12px; padding: 3px 0; border-bottom: 1px dashed var(--line); font-size: 13px; }
.row span { min-width: 140px; color: var(--dim); }
.row code { color: var(--yellow); font: 13px var(--mono); }
.text { margin-top: 10px; }
code { font: .92em var(--mono); background: #0a0d14; padding: 1px 5px; border-radius: 4px; color: #e7ecf7; }
.example { margin: 10px 0 0; padding: 9px 11px; background: #0a0d14; border-radius: 8px; color: #b8c2d6; font: 13px var(--mono); white-space: pre-wrap; }
.rules { margin-top: 8px; font-size: 13px; color: var(--yellow); }
details.sol { border-top: 1px solid var(--line); }
details.sol > summary { cursor: pointer; padding: 10px 16px; color: var(--cyan); font-weight: 600; list-style: none; user-select: none; }
details.sol > summary::before { content: '▸ '; }
details.sol[open] > summary::before { content: '▾ '; }
details.sol > summary:hover { background: #161c2a; }
details.sol > *:not(summary) { margin-left: 16px; margin-right: 16px; }
.idea { padding: 10px 12px; border-left: 3px solid var(--green); background: rgba(57,255,106,.06); border-radius: 0 8px 8px 0; font-size: 14px; }
.codebox { margin: 12px 16px; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.codebox.given { opacity: .8; }
.codebox.given .cap { font-style: italic; }
.cap { display: flex; align-items: center; padding: 6px 10px; background: #0f131c; color: var(--dim); font: 12px var(--mono); border-bottom: 1px solid var(--line); }
.copy { margin-left: auto; background: none; border: 1px solid var(--line); color: var(--dim); border-radius: 6px; font-size: 11px; padding: 2px 8px; cursor: pointer; }
.copy:hover { color: var(--cyan); border-color: var(--cyan); }
pre.code { margin: 0; padding: 12px 14px; background: #07090e; font: 13px/1.5 var(--mono); overflow-x: auto; tab-size: 4; }
i { font-style: normal; } i.k { color: #c792ea; } i.f { color: #82aaff; } i.s { color: #c3e88d; } i.n { color: #f78c6c; } i.c { color: #637083; } i.p { color: #89ddff; }
h4 { margin: 16px 16px 6px; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: var(--dim); }
table.tests { width: calc(100% - 32px); border-collapse: collapse; font-size: 13px; }
.tests th { text-align: left; color: var(--dim); font-weight: 500; padding: 4px 8px; border-bottom: 1px solid var(--line); }
.tests td { vertical-align: top; padding: 6px 8px; border-bottom: 1px solid #1b2130; }
.tests .ti { color: var(--dim); font: 12px var(--mono); width: 24px; }
.tests pre { margin: 0; font: 12.5px/1.45 var(--mono); white-space: pre-wrap; word-break: break-word; }
pre.out { color: var(--green); }
.ws { color: #4a5368; } .nothing { color: var(--dim); font-style: italic; }
.face { margin-top: 4px; font: 11.5px var(--mono); color: var(--yellow); }
.wrong { margin: 8px 16px 12px; border: 1px solid #4a2630; border-radius: 10px; overflow: hidden; }
.wrong .why { padding: 7px 11px; background: rgba(255,110,110,.08); color: var(--red); font: 12.5px var(--mono); }
.wrong .why span { color: var(--dim); }
.wrong pre.code { background: #0a0709; }
details.sol[open] { padding-bottom: 8px; }
.foot { margin-top: 40px; color: var(--dim); font-size: 13px; text-align: center; }
.hidden { display: none !important; }
@media (max-width: 860px) { .wrap { grid-template-columns: 1fr; } nav { display: none; } .top { flex-wrap: wrap; padding: 10px 12px; gap: 8px; } .top .sub, #all, #none { display: none; } .top input { width: auto; flex: 1; } main { padding: 6px 12px 60px; } .row span { min-width: 110px; } }
@media print {
  :root { --bg:#fff; --panel:#fff; --line:#ccc; --text:#111; --dim:#555; --cyan:#006b7a; --green:#126b2b; --red:#a11; --yellow:#7a5a00; }
  .top, nav, .copy, .perma { display: none !important; }
  .wrap { display: block; } main { padding: 0; }
  details.sol > summary { display: none; }
  details.sol > *:not(summary) { display: block !important; }
  .ex { break-inside: avoid-page; border-color: #bbb; }
  pre.code, .example, code, .cap { background: #f5f5f5 !important; color: #111; }
  i.k { color: #6b1fa8; } i.f { color: #1f4fa8; } i.s { color: #2e6b12; } i.n { color: #a84a1f; } i.c { color: #777; } i.p { color: #1f6b8a; }
}
</style>
</head>
<body>
<div class="top"><span class="brand">ShifraBot</span><span class="sub">Exercises · Solutions · v${ShifraBot.VERSION}</span>
<input id="q" type="search" placeholder="Search: ft_putnbr, pointers…" autocomplete="off">
<button id="all">Show all</button><button id="none">Hide all</button><button onclick="window.print()">Print</button></div>
<div class="wrap">
<nav>${nav}</nav>
<main>
<div class="intro"><b>For teachers, and for students who already got their OK.</b> ${P.all.length} exercises from ${units.length} units, the same ones the app grades. Each solution is hidden until you open it: the subject, the <b>key idea</b>, a reference solution, the exact tests the Grader runs with their expected output (⏎ = newline, → = tab), and typical mistakes that get a KO.<br>
There is never only one right answer — any code that gives the same output, uses only the allowed functions and compiles without warnings gets the OK.</div>
${body}
<div class="foot">Generated from exercises.js · ShifraBot ${ShifraBot.VERSION} · ${P.all.length} exercises · ${nTests} tests</div>
</main>
</div>
<script>
(function () {
  var q = document.getElementById('q'), exs = [].slice.call(document.querySelectorAll('.ex')), units = [].slice.call(document.querySelectorAll('.unit'));
  q.addEventListener('input', function () {
    var v = q.value.trim().toLowerCase();
    exs.forEach(function (e) { e.classList.toggle('hidden', !!v && e.getAttribute('data-search').indexOf(v) < 0); });
    units.forEach(function (u) { u.classList.toggle('hidden', !u.querySelector('.ex:not(.hidden)')); });
  });
  document.getElementById('all').onclick = function () { document.querySelectorAll('details.sol').forEach(function (d) { d.open = true; }); };
  document.getElementById('none').onclick = function () { document.querySelectorAll('details.sol').forEach(function (d) { d.open = false; }); };
  document.addEventListener('click', function (e) {
    if (!e.target.classList.contains('copy')) return;
    var code = e.target.closest('.codebox').querySelector('pre').innerText, b = e.target;
    function done() { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1200); }
    try { navigator.clipboard.writeText(code).then(done, function () {}); } catch (err) {}
  });
  // printing shows every solution (closed <details> would print empty), then restores what was open
  var wasOpen = [];
  window.addEventListener('beforeprint', function () { wasOpen = [].map.call(document.querySelectorAll('details.sol'), function (d) { var o = d.open; d.open = true; return o; }); });
  window.addEventListener('afterprint', function () { document.querySelectorAll('details.sol').forEach(function (d, i) { d.open = !!wasOpen[i]; }); });
  if (location.hash) { var t = document.querySelector(location.hash); if (t && t.querySelector('details')) t.querySelector('details').open = true; }
})();
</script>
</body>
</html>
`;
const outFile = path.join(ROOT, 'teacher', 'ShifraBot_Solutions.html');
fs.writeFileSync(outFile, html);
console.log(`${P.all.length} exercises, ${nTests} tests → ${path.relative(process.cwd(), outFile)} (${Math.round(html.length / 1024)} KB)` + (fails ? ` · ${fails} PROBLEM(S)` : ''));
process.exit(fails ? 1 : 0);
