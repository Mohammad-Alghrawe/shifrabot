// ShifraBot — the course: 26 units that teach C from zero, the strict way (write first, printf later).
// Every unit = Learn (short cards with code you can edit and run on the robot, and a "predict first"
// question) → Practice (guided steps, each checked automatically) → Mission (missions.js, if any).
// No DOM here: tests/test-lessons.js checks every card and every practice in Node.
//
// Card:  { t: title, b: body (paragraphs split by a blank line, "- " bullets, `code`, **bold**),
//          art: preformatted diagram, code: C to edit and run, expect: 'compile' | 'runtime' (a demo of an error),
//          predict: { q, o: [options], a: right index, why },
//          viz: name of an interactive diagram (viz.js), trace: true → open the memory movie after running,
//          args: ['a', 'b'] → main(argc, argv) gets these words }
// Step:  { short, text, hint, when: 'compile' | 'live' | (default: after the program ends),
//          check(r, H, X) → true | 'why not yet' }
(function () {
  'use strict';
  var SH = window.ShifraBot, MS = SH.Missions;
  function code(s) { return s.replace(/^\n/, ''); }

  // extra helpers for practice checks
  var X = {
    run: function (r, sensors, args) { return MS.runHeadless(r.src, { sensors: sensors, args: args }); },
    lastOf: function (run) { return run.frames[run.frames.length - 1].f; },
    has: function (r, re) { return re.test(r.code); },
    msgs: function (r) { return r.frames.map(function (x) { return x.f.message; }); }
  };

  var UNITS = [

  // ================= hello =================
  {
    id: 'hello', title: 'Hello, Program', topic: 'Program basics · write', icon: '✎',
    learn: [
      { t: 'What is a program?',
        b: 'A computer is fast and exact, but it never guesses. It only follows **instructions**.\n\nA **program** is a list of instructions written in a programming language. This course uses **C**: the language of operating systems, robots, cars, game engines — and of ShifraBot’s own firmware on its **ESP32** chip.\n\nC is close to the machine. You will see the bytes your code changes, one by one — that’s what makes C programmers good at every other language too.',
        art: 'you  ──write──▶  hello.c  ──compile──▶  program  ──run──▶  bytes change  ──▶  you see it' },
      { t: 'Your first program, word by word',
        b: 'Every symbol here has a job:\n\n| Code | Meaning |\n|---|---|\n| `#include <unistd.h>` | copy in the declaration of `write` (unistd = UNIX standard) |\n| `int` | main gives a whole number back to the system |\n| `main` | the name where **every** C program starts |\n| `(void)` | main takes nothing |\n| `{ … }` | the body: the statements of main |\n| `write(1, "…", 18);` | write 18 bytes of that text to **1** = the screen |\n| `;` | ends a statement, like a full stop |\n| `return (0);` | finished — 0 means “no error” |\n\nPress **▶ Run on ShifraBot**. Then change the text and run again.',
        code: code(String.raw`
#include <unistd.h>

int main(void)
{
    write(1, "Hello, ShifraBot!\n", 18);
    return (0);
}
`),
        predict: { q: 'What will the Output show?', o: ['Hello, ShifraBot!', 'write(1, "Hello, ShifraBot!\\n", 18);', 'Hello, ShifraBot!\\n — with the backslash', '18'], a: 0,
          why: '`write` copies the bytes between the quotes to the screen. `\\n` is **one** byte (number 10) that means “new line” — it is not printed as two letters.' } },
      { t: 'Count your bytes',
        b: '`write` doesn’t know where your text ends. It writes **exactly** the number of bytes you ask for.\n\n- `"Hello, ShifraBot!\\n"` has 17 visible characters + 1 for `\\n` = **18**.\n- Ask for fewer → the text is cut.\n- Ask for more → write keeps reading whatever lies next in memory. That’s a real bug (Unit 25).\n\nThis is why C programmers count. Later, `ft_strlen` will count for you.',
        code: code(String.raw`
#include <unistd.h>

int main(void)
{
    write(1, "Hello, ShifraBot!\n", 18);
    write(1, "Hello, ShifraBot!\n", 5);
    write(1, "\n", 1);
    write(1, "C\n", 2);
    return (0);
}
`),
        predict: { q: 'What is the second line?', o: ['Hello, ShifraBot!', 'Hello', 'Hell', 'Nothing'], a: 1,
          why: 'Only the first 5 bytes: H e l l o. The `\\n` wasn’t among them, so the next write adds its own.' } },
      { t: 'Statements run in order',
        b: 'The CPU runs **one statement after another**, top to bottom. It never skips ahead and never goes back — unless you tell it to (if and loops, later).\n\nTip: in the editor, **Step (F10)** runs one line at a time, and **🎞 Step through memory** under every example plays the program like a film.',
        code: code(String.raw`
#include <unistd.h>

int main(void)
{
    write(1, "1. wake up\n", 11);
    write(1, "2. say hello\n", 13);
    write(1, "3. done\n", 8);
    return (0);
}
`),
        predict: { q: 'If you swap lines 2 and 3 of main, what changes?', o: ['Nothing: C sorts them', 'The output order', 'It doesn’t compile', 'Only the last line is printed'], a: 1,
          why: 'C does exactly what you wrote, in the order you wrote it.' } },
      { t: 'Comments and escape codes',
        b: '**Comments** are notes for humans. The compiler throws them away.\n- `// comment` until the end of the line\n- `/* comment */` anywhere, even over many lines\n\nInside quotes, a backslash starts an **escape code** — one byte you can’t type directly:\n\n| Code | Byte | Meaning |\n|---|---|---|\n| `\\n` | 10 | new line |\n| `\\t` | 9 | tab |\n| `\\"` | 34 | a quote inside quotes |\n| `\\\\` | 92 | a backslash |\n| `\\0` | 0 | the end-of-text mark (Unit 16) |\n\nEach escape is **one** byte when you count for write.',
        code: code(String.raw`
#include <unistd.h>

// This whole line is a comment.
int main(void)
{
    write(1, "C\tis\tfun\n", 9);      /* \t is a tab: 1 byte */
    write(1, "say \"hi\"\n", 9);
    // write(1, "You will never see this\n", 24);
    return (0);
}
`),
        predict: { q: 'How many bytes is "C\\tis\\tfun\\n"?', o: ['9', '12', '10', '8'], a: 0,
          why: 'C, tab, i, s, tab, f, u, n, newline = 9. A backslash plus a letter is one byte.' } },
      { t: 'Where output goes: 0, 1, 2',
        b: 'The first value of `write` is a **file descriptor**: a number for an open channel. Every program starts with three:\n\n| fd | Name | Usually |\n|---|---|---|\n| 0 | stdin | the keyboard (input) |\n| 1 | stdout | the screen: normal output |\n| 2 | stderr | the screen: error messages |\n\nWhy two outputs? So a user can save the normal output to a file and still see the errors. In ShifraBot both appear in the Output.\n\n**Why write and not printf?** `write` is a **system call**: your program asks the operating system to move bytes. It’s the bottom floor — everything else (printf too) is built on it. Strict C courses start the same way: the first exercises allow *only* write. You’ll build your own printing tools from it, and meet printf in Unit 18 knowing exactly what it does.',
        code: code(String.raw`
#include <unistd.h>

int main(void)
{
    write(1, "all good\n", 9);
    write(2, "something broke\n", 16);
    return (0);
}
`) }
    ],
    remember: [
      'Every C program starts in `int main(void) { … }` and ends with `return (0);` (0 = no error).',
      '`write(fd, text, n)` writes **exactly n bytes**. fd 1 = stdout, 2 = stderr, 0 = stdin. Needs `#include <unistd.h>`.',
      'Count bytes: every escape (`\\n`, `\\t`, `\\"`, `\\\\`) is **1** byte.',
      'Statements end with `;` and run top to bottom.',
      '`//` and `/* */` are comments: ignored by the compiler.'
    ],
    practice: {
      intro: 'Your first real program, one step at a time. Press ▶ Run after each step. Count your bytes!',
      starter: code(String.raw`
// Practice · Hello, Program
#include <unistd.h>

int main(void)
{
    // write your code here, one step at a time

    return (0);
}
`),
      solution: code(String.raw`
// by Sam
#include <unistd.h>

int main(void)
{
    write(1, "Hello, ShifraBot!\n", 18);
    write(1, "I am learning C\n", 16);
    write(1, "C\tis\tfun\n", 9);
    write(2, "Oops\n", 5);
    return (0);
}
`),
      steps: [
        { short: 'Hello', text: 'Print `Hello, ShifraBot!` on its own line with `write`.', hint: '`write(1, "Hello, ShifraBot!\\n", 18);` — 17 characters + 1 for `\\n`.',
          check: function (r) { return /^Hello, ShifraBot!\n/m.test(r.out) || (/Hello, SHIF/.test(r.out) ? 'Almost — check the byte count: the line must end with \\n, and nothing may be cut.' : 'The Output should have a line that says exactly: Hello, ShifraBot!'); } },
        { short: 'Second line', text: 'Print a second line: `I am learning C`.', hint: 'Count: 15 characters + `\\n` = 16.',
          check: function (r) { return /Hello, ShifraBot!\nI am learning C\n/.test(r.out) || 'After the Hello line, print exactly: I am learning C (and a new line). Count the bytes again.'; } },
        { short: 'Tabs', text: 'Print `C`, `is`, `fun` separated by **tabs**, then a new line.', hint: '`write(1, "C\\tis\\tfun\\n", 9);`',
          check: function (r) { return /C\tis\tfun\n/.test(r.out) || 'Use \\t between the words — the Output should show C<tab>is<tab>fun.'; } },
        { short: 'stderr', text: 'Write `Oops` and a new line to **stderr** (fd 2).', hint: '`write(2, "Oops\\n", 5);`',
          check: function (r, H, X) { var e = r.err != null ? r.err : ''; return /Oops\n/.test(e) || (/Oops/.test(r.out) ? 'That went to stdout (1). Use fd 2.' : 'Write Oops\\n to fd 2.'); } },
        { short: 'Sign it', text: 'Add a comment at the top: `// by` and your name.', hint: 'The first line of the file: `// by Sam`',
          check: function (r) { return /\/\/\s*by\s+\S+/i.test(r.src) || 'Write a comment like: // by Sam'; } }
      ]
    },
    mission: null
  },

  // ================= syntax =================
  {
    id: 'syntax', title: 'The Grammar of C', topic: 'Syntax · tokens', icon: '¶',
    learn: [
      { t: 'Why is C so strict?',
        b: 'You just wrote your first program. Now look at it the way the compiler does. A human reader fixes small mistakes without noticing. A compiler is a program that reads text **exactly**, and it never guesses — because a guess could silently change what your program does.\n\n- **Syntax** = the grammar: which symbols may follow which. `x = 5;` is a sentence; `x 5 = ;` is not.\n- **Semantics** = the meaning: `x = 5;` stores, `x == 5;` compares (and throws the answer away).\n\nOne character can change the meaning completely. That’s why every symbol in C matters, and why the next cards look at them one by one.',
        art: '  x = 5;     store 5 in x\n  x == 5;    is x equal to 5? (answer thrown away)\n  x =+ 5;    x = (+5)   … not x += 5 !\n  x += 5;    x = x + 5' },
      { t: 'Tokens: the words of C',
        b: 'The compiler’s first job is to cut your text into **tokens** — the smallest meaningful pieces. Spaces only separate tokens; they are then thrown away.\n\n| Kind | Examples |\n|---|---|\n| keyword | `int` `return` `if` `while` |\n| identifier (a name) | `main` `write` `total` `ft_putchar` |\n| literal (a value) | `42` `0x2A` `\'A\'` `"hi"` `3.5` |\n| operator | `=` `+` `==` `++` `->` `&&` |\n| punctuator | `;` `,` `(` `)` `{` `}` `[` `]` |\n\nA broken token (a string without its closing `"`) stops the compiler before it even reads the grammar.',
        art: '  int   total   =   price   *   2   ;\n  ───   ─────   ─   ─────   ─   ─   ─\n  kw    name    op  name    op  lit punct     → 7 tokens',
        predict: { q: 'How many tokens are in `write(1,"hi\\n",3);` ?', o: ['1', '5', '9', '14'], a: 2,
          why: '`write` `(` `1` `,` `"hi\\n"` `,` `3` `)` `;` — nine. A whole string is **one** token, and no spaces are needed between tokens.' } },
      { t: 'Keywords: 32 reserved words',
        b: 'C has 32 **keywords**. Each has one fixed meaning, so none can be a name:\n\n| Group | Keywords |\n|---|---|\n| types | `char` `short` `int` `long` `float` `double` `signed` `unsigned` `void` |\n| making types | `struct` `union` `enum` `typedef` |\n| storage | `auto` `register` `static` `extern` `const` `volatile` |\n| flow | `if` `else` `switch` `case` `default` `for` `while` `do` `break` `continue` `goto` `return` |\n| other | `sizeof` |\n\n(`bool`, `true`, `false` come from `<stdbool.h>`.)',
        expect: 'compile',
        code: code(String.raw`
int main(void)
{
    int case = 2;      // 'case' belongs to switch
    return (0);
}
`) },
      { t: 'Identifiers: naming rules',
        b: 'Names (of variables, functions, types) follow three rules:\n\n1. letters, digits and `_` only\n2. not starting with a digit: `lives2` ✓ `2lives` ✗\n3. not a keyword\n\nAnd C is **case-sensitive**: `Score`, `score` and `SCORE` are three different names.\n\nConventions (not rules, but everyone uses them): `snake_case` for variables and functions · `UPPER_CASE` for constants · and in this course: `ft_` for your functions, `s_` for struct names, `t_` for typedefs, `g_` for globals.',
        expect: 'compile',
        code: code(String.raw`
int main(void)
{
    int Score = 10;
    score = Score + 1;     // which score?
    return (0);
}
`) },
      { t: 'Literals: writing values', trace: true,
        b: 'The same number can be written in several ways. They all become **the same bits** in memory:\n\n| Literal | Base | Value |\n|---|---|---|\n| `42` | 10 (decimal) | 42 |\n| `0x2A` | 16 (hex) — starts with `0x` | 42 |\n| `052` | 8 (octal) — starts with `0` ! | 42 |\n| `0b101010` | 2 (binary) | 42 |\n| `\'*\'` | a character — its ASCII code | 42 |\n\nOther literals: `3.5` (double), `3.5f` (float), `"text"` (a string), `\'\\n\'` (one char).\n\nCareful: a leading 0 means octal. `010` is **8**, not 10.\n\nYou can’t print a number with write yet — that’s real work (Unit 17). So look at the values the way the computer stores them: press **🎞 Step through memory**.',
        code: code(String.raw`
int main(void)
{
    int a = 42;
    int b = 0x2A;
    int c = 052;
    int d = 0b101010;
    int e = '*';
    int f = 010;

    return (0);
}
`),
        predict: { q: 'Which value does f (= 010) hold?', o: ['10', '8', '2', '010'], a: 1,
          why: 'A leading 0 makes it octal: 1×8 + 0 = 8. In the memory movie, a … e all show 2A 00 00 00 — the same bytes.' } },
      { t: 'Punctuation and white space',
        b: '| Symbol | Job |\n|---|---|\n| `;` | ends a statement |\n| `,` | separates values: `f(a, b)`, `int a, b;` |\n| `( )` | calls a function · groups a calculation · holds a condition |\n| `{ }` | a **block**: many statements used as one |\n| `[ ]` | an index: `a[2]` · an array size: `int a[3]` |\n| `.` `->` | pick a field of a struct (by value / by pointer) |\n| `#` | a preprocessor line (`#include`, `#define`) |\n\nSpaces, tabs and new lines are free: the program below is perfectly legal C — a first program, squeezed. Formatting is for humans — and many teams check it automatically with a style checker.',
        code: code(String.raw`
#include <unistd.h>
int main(void){write(1,"ugly\n",5);write(1,"but legal\n",10);return(0);}
`) },
      { t: 'Expressions and statements',
        b: 'An **expression** is anything that has a value: `2 + 3`, `x`, `f(4)`, even `x = 5` (its value is 5).\n\nA **statement** is an action. An expression becomes a statement when you add `;`. Other statements are blocks `{ }`, `if`, loops, `return`.\n\nBecause `x = 5` has a value, you can chain and nest it: `a = b = 0;` sets both. Handy — and a classic source of bugs when it sneaks into an `if`.',
        trace: true,
        code: code(String.raw`
int main(void)
{
    int a;
    int b;
    int x;
    int y;

    a = b = 7;          // b = 7 first, then a = (b = 7)
    y = (x = 5) + 1;    // the value of (x = 5) is 5
    return (0);
}
`),
        predict: { q: 'What is y at the end?', o: ['1', '5', '6', 'A compile error'], a: 2,
          why: '`x = 5` stores 5 and has the value 5, so y = 5 + 1 = 6. Check it in the memory movie.' } },
      { t: 'Blocks and scope',
        b: 'A variable lives from its declaration to the end of the **block** `{ }` it was declared in — that’s its **scope**. Outside, the name doesn’t exist.\n\nAn inner block may declare a new variable with the same name: it **shadows** the outer one until the `}`. Legal, but confusing — avoid it.',
        expect: 'compile',
        code: code(String.raw`
int main(void)
{
    int lives = 3;
    {
        int bonus = 2;
        lives = lives + bonus;
    }
    lives = lives + bonus;   // bonus is gone
    return (0);
}
`) }
    ],
    remember: [
      'The compiler reads in phases: **tokens** (lexer) → **grammar** (parser) → **types and names** (checker). A broken token stops everything.',
      'Tokens: keywords · identifiers · literals · operators · punctuators. Spaces only separate them.',
      'Names: letters, digits, `_`; not starting with a digit; not a keyword; **case-sensitive**.',
      'Literals: `42` = `0x2A` = `052` (octal!) = `0b101010` = `\'*\'`.',
      'An expression has a value (`x = 5` has the value 5). A statement ends with `;` or is a block, if, loop, return. A variable lives until the `}` of its block.'
    ],
    practice: {
      intro: '**Syntax surgeon.** This program has 5 bugs. The compiler reports them in the order it reads: tokens first, then grammar, then names. Fix one, Run, read the next red message.',
      starter: code(String.raw`
// Practice · Syntax surgeon
#include <unistd.h>

int main(void)
{
    Int len = 9;
    int case = 2;
    write(1, "lives: 3\n", Len)
    write(1, "bye\n, 4);
    return (0);
}
`),
      solution: code(String.raw`
#include <unistd.h>

int main(void)
{
    int len = 9;
    int level = 2;
    write(1, "lives: 3\n", len);
    write(1, "bye\n", 4);
    return (0);
}
`),
      steps: [
        { short: 'Token', when: 'compile', text: 'The lexer comes first: fix the **string that is never closed**.', hint: 'The last write: `"bye\\n"` needs its closing quote.',
          check: function (r) { return !(r.compileErrors || []).some(function (e) { return /never closed/.test(e.message) && /string/i.test(e.message); }) || 'A string is still missing its closing " — click the red message.'; } },
        { short: 'Type', when: 'compile', text: 'Now the grammar: fix the type name.', hint: 'C is case-sensitive: `int`, not `Int`.',
          check: function (r) { return !(r.compileErrors || []).some(function (e) { return /is not a type/.test(e.message); }) || 'Int is still there.'; } },
        { short: 'Keyword', when: 'compile', text: 'A variable has a keyword as its name. Rename it (to `level`, for example).', hint: '`case` belongs to switch.',
          check: function (r) { return !(r.compileErrors || []).some(function (e) { return /keyword/.test(e.message); }) || 'A keyword is still used as a name.'; } },
        { short: 'Semicolon', when: 'compile', text: 'Add the missing `;`.', hint: 'After the first write.',
          check: function (r) { return !(r.compileErrors || []).some(function (e) { return /Missing ';'/.test(e.message); }) || 'A ; is still missing.'; } },
        { short: 'Name', when: 'compile', text: 'Last: the checker can’t find a name. Fix it so the program compiles.', hint: '`Len` and `len` are different names.',
          check: function (r) { return !r.compileErrors || r.compileErrors[0].message; } },
        { short: 'Run', text: 'Run it: the Output must be `lives: 3` and `bye`, each on its own line.', hint: 'Check the byte counts of the writes.',
          check: function (r) { return r.out === 'lives: 3\nbye\n' || 'The Output is ' + JSON.stringify(r.out) + ', it should be "lives: 3\\nbye\\n".'; } }
      ]
    },
    mission: null
  },

  // ================= robot =================
  {
    id: 'robot', title: 'Meet ShifraBot', topic: 'face · shifrabot.h', icon: '☺',
    learn: [
      { t: 'A computer you can see inside',
        b: 'Normally memory is invisible: a program changes billions of bytes and you see none of them. ShifraBot is different.\n\n- Your C program runs in a **64 KB memory** (65 536 bytes), inside this app.\n- 23 of those bytes, at address **0x1000**, are special: they are ShifraBot’s **face**.\n- After every statement, the app sends those 23 bytes to the robot (or to the virtual robot on screen), and the robot draws them.\n\nSo every byte you write there **appears**. That’s the whole idea of this course: learn C by watching memory change.',
        art: '  your C code ──▶ 64 KB memory ─┬─ 0x1000: face (23 bytes) ──WiFi──▶ ShifraBot draws them\n                                 ├─ your variables\n                                 └─ the stack, the heap …' },
      { t: 'face: one variable, eight parts',
        b: '`face` is a variable that already exists in every program — `shifrabot.h` (included for you automatically) declares it. It is made of 8 parts called **fields**. You pick a field with a dot: `face.mood`.\n\n| Field | Bytes | Values | What you see |\n|---|---|---|---|\n| `message` | 16 | text | the words under the eyes |\n| `mood` | 1 | 0…5 | the expression |\n| `look_x` | 1 | −100…100 | eyes left ↔ right |\n| `look_y` | 1 | −100…100 | eyes up ↕ down |\n| `eye_open` | 1 | 0…100 | closed … wide open |\n| `eye_color` | 1 | 0…7 | colour of the eyes |\n| `brightness` | 1 | 0…255 | screen light |\n| `effect` | 1 | 8 bits | blush, winks, glitch… |\n\nA variable made of named fields is a **struct**. You’ll build your own in Unit 19 — for now, just use the dot.',
        code: code(String.raw`
int main(void)
{
    face.mood = 1;          // happy
    face.eye_color = 1;     // green
    face.look_x = 60;       // look right
    face.eye_open = 70;
    return (0);
}
`),
        predict: { q: 'What does `face.look_x = -60;` do?', o: ['Nothing: look_x can’t be negative', 'ShifraBot looks left', 'ShifraBot looks down', 'A compile error'], a: 1,
          why: 'look_x is a signed byte: negative = left, positive = right, 0 = straight ahead.' } },
      { t: 'shifrabot.h: names for numbers',
        b: 'Is `face.mood = 1;` happy or sleepy? Nobody remembers. So `shifrabot.h` gives the numbers **names**:\n\n| Name | = | Name | = |\n|---|---|---|---|\n| `MOOD_NEUTRAL` | 0 | `COLOR_CYAN` | 0 |\n| `MOOD_HAPPY` | 1 | `COLOR_GREEN` | 1 |\n| `MOOD_ANNOYED` | 2 | `COLOR_PINK` | 2 |\n| `MOOD_SURPRISED` | 3 | `COLOR_ORANGE` | 3 |\n| `MOOD_SLEEP` | 4 | `COLOR_RED` | 4 |\n| `MOOD_HACKER` | 5 | `COLOR_YELLOW` … `COLOR_PURPLE` | 5…7 |\n\nThe compiler swaps each name for its number **before** it translates (Unit 4: the preprocessor). In memory there is only the number. Names are for humans — use them, always.',
        code: code(String.raw`
int main(void)
{
    face.mood = MOOD_SURPRISED;      // exactly the same as: face.mood = 3;
    face.eye_color = COLOR_ORANGE;
    put_nbr(face.mood);              // what's really in the byte?
    put_char('\n');
    return (0);
}
`),
        predict: { q: 'What does put_nbr(face.mood) print?', o: ['MOOD_SURPRISED', '3', 'SURPRISED', '0'], a: 1,
          why: 'The name never reaches memory. The byte holds 3.' } },
      { t: 'The message: 16 bytes of text',
        b: '`face.message` is 16 bytes for text. You can’t write `face.message = "Hi";` (Unit 16 explains why). You copy text into it with `strcpy` from `<string.h>`:\n\n`strcpy(face.message, "Hi!");`\n\nText in C ends with an invisible byte `\\0` (zero). So 16 bytes hold at most **15 letters + the 0**. Write more, and the extra bytes spill into `mood` — the most famous bug in C (Unit 25, you’ll hack ShifraBot with it).',
        code: code(String.raw`
#include <string.h>

int main(void)
{
    strcpy(face.message, "I am ShifraBot!");    // 15 letters: the maximum
    return (0);
}
`) },
      { t: 'Time and touch',
        b: 'More helpers from `shifrabot.h`:\n\n| Helper | Does |\n|---|---|\n| `sleep_ms(500)` | waits 500 ms (the robot shows the face meanwhile) |\n| `blink()` | one blink |\n| `millis()` | ms since the program started |\n| `wait_touch()` | waits until you touch the robot, returns where (`TOUCH_EYE_LEFT`…) |\n| `get_touch()` | the last touch, or 0 — doesn’t wait |\n| `read_battery()` | battery 0…100 |\n| `read_temp()` | temperature in °C |\n| `face_reset()` | the default face again |\n\nWithout `sleep_ms`, a program finishes in microseconds and you’d only see the last face.',
        code: code(String.raw`
int main(void)
{
    face.look_x = -80;   sleep_ms(400);
    face.look_x = 80;    sleep_ms(400);
    face.look_x = 0;
    blink();
    return (0);
}
`) },
      { t: 'Training wheels: put_char, put_str, put_nbr',
        art: 'void put_char(char c) { write(1, &c, 1); }\nvoid put_str(char *s) { int n = 0; while (s[n]) n++; write(1, s, n); }\nvoid put_nbr(int n)   { /* turns n into digits, one write each — Unit 17 */ }',
        b: '`write` needs a byte count, and it can’t print a number at all: `write(1, 42, 2)` is nonsense — 42 isn’t text. Turning 42 into the two characters `\'4\'` `\'2\'` is real work.\n\nSo until you can write them yourself, `shifrabot.h` lends you three helpers. They are ordinary C built on `write` — here is what they do (box below).\n\nYou will rewrite each one: **ft_putchar** (Unit 14), **ft_putstr** (Unit 16), **ft_putnbr** (Unit 17). In the ⚔ Exercises they are not allowed — only `write`.',
        code: code(String.raw`
int main(void)
{
    int battery = read_battery();
    put_str("battery = ");
    put_nbr(battery);
    put_char('%');
    put_char('\n');
    return (0);
}
`) },
      { t: 'See the memory', trace: true,
        b: 'Two ways to look inside:\n\n- The **Memory** tab (next to the robot) shows the face bytes, your variables and their addresses while a program runs.\n- **🎞 Step through memory** (under every example) records the program and lets you move back and forth: each variable is drawn as its bytes, changed bytes flash, and pointers become arrows.\n\nTry it here: press Run, then step. Watch byte +16 (mood) change.',
        code: code(String.raw`
#include <string.h>

int main(void)
{
    int steps = 3;
    face.mood = MOOD_HAPPY;
    strcpy(face.message, "step");
    steps = steps - 1;
    face.eye_color = steps;
    return (0);
}
`) }
    ],
    remember: [
      '`face` (from shifrabot.h) = 23 bytes at **0x1000**. The robot draws whatever is in them, after every statement.',
      'Fields: `message[16]` · `mood` · `look_x` · `look_y` · `eye_open` · `eye_color` · `brightness` · `effect`. Pick one with a dot: `face.mood`.',
      '`MOOD_HAPPY`, `COLOR_GREEN`… are **names for numbers**; memory only holds the number.',
      'Text into the message: `strcpy(face.message, "Hi");` (needs `<string.h>`). Max 15 letters + `\\0`.',
      'Helpers: `sleep_ms`, `blink`, `wait_touch`, `read_battery`… and the training wheels `put_char`, `put_str`, `put_nbr` (built on write).'
    ],
    practice: {
      intro: 'Take control of ShifraBot’s face. Run after each step and watch the robot.',
      starter: code(String.raw`
// Practice · Meet ShifraBot
#include <string.h>

int main(void)
{
    // your code here

    return (0);
}
`),
      solution: code(String.raw`
#include <string.h>

int main(void)
{
    face.mood = MOOD_HAPPY;
    face.eye_color = COLOR_GREEN;
    face.look_x = 50;
    strcpy(face.message, "Hello");
    put_str("mood = ");
    put_nbr(face.mood);
    put_char('\n');
    return (0);
}
`),
      steps: [
        { short: 'Happy', text: 'Make ShifraBot happy — use the name, not the number.', hint: '`face.mood = MOOD_HAPPY;`',
          check: function (r, H) {
            if (H.last(r).mood !== 1) return 'ShifraBot isn’t happy yet.';
            return /MOOD_HAPPY/.test(r.code) || 'It works, but write MOOD_HAPPY instead of 1 — names are for humans.';
          } },
        { short: 'Green eyes', text: 'Give ShifraBot green eyes.', hint: '`face.eye_color = COLOR_GREEN;`',
          check: function (r, H) { return H.last(r).eye_color === 1 || 'The eyes should be green (COLOR_GREEN).'; } },
        { short: 'Look right', text: 'Make ShifraBot look to the right: `look_x` = 50.', hint: '`face.look_x = 50;` — positive is right.',
          check: function (r, H) { return H.last(r).look_x === 50 || 'look_x is ' + H.last(r).look_x + ', it should be 50.'; } },
        { short: 'Message', text: 'Show `Hello` on the face.', hint: '`strcpy(face.message, "Hello");`',
          check: function (r, H) { return H.last(r).message === 'Hello' || 'The message should be Hello.'; } },
        { short: 'Read a byte', text: 'Print `mood = ` and the number that is really in `face.mood`, then a new line.', hint: '`put_str("mood = "); put_nbr(face.mood); put_char(\'\\n\');`',
          check: function (r) { return /mood = 1\n/.test(r.out) || 'The Output should say mood = 1.'; } }
      ]
    },
    mission: null
  },

  // ================= 2 =================
  {
    id: 'build', title: 'From Code to Robot', topic: 'Compiling & errors', icon: '⚙',
    learn: [
      { t: 'The CPU doesn’t speak C',
        b: 'A CPU only understands **machine code**: numbers that mean tiny commands like “add”, “load”, “jump”.\n\nC is **source code**, written for humans. A **compiler** translates it into machine code **before** the program runs.\n\nThat’s why we say a program has two times: **compile time** (translating) and **run time** (running).',
        art: 'face.mood = 1;      ──compiler──▶      0x0A 0x10 0x01 0xC2 …\n  (source code)                           (machine code)' },
      { t: 'Four steps from .c to a running program',
        b: '1. **Preprocessor** — handles lines starting with `#`: `#include` copies in a header file, `#define` replaces names with values.\n2. **Compiler** — checks the grammar and the types, and translates your code to machine code (an *object file*).\n3. **Linker** — joins your code with code from **libraries**. `write` isn’t yours: it lives in the C library, and the linker connects your call to it.\n4. **Loader** — puts the program in memory and starts `main()`.\n\nWhen you press Run, ShifraBot does all of this in your browser in a few milliseconds.',
        art: 'hello.c ─▶ [preprocessor] ─▶ [compiler] ─▶ hello.o ─▶ [linker] ─▶ program ─▶ [loader] ─▶ main()\n                                                      ▲\n                                        C library (write, strcpy, malloc …)',
        code: code(String.raw`
#define SPEED 3

int main() {
    put_str("speed = ");
    put_nbr(SPEED);                     // the preprocessor puts 3 here
    put_char('\n');
    put_str("double = "); put_nbr(SPEED * 2); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What does the compiler actually see on the put_nbr(SPEED) line?', o: ['put_nbr(SPEED);', 'put_nbr(3);', 'Nothing: #define lines are removed', 'put_nbr("SPEED");'], a: 1,
          why: 'The preprocessor runs first and replaces every `SPEED` with `3`. The compiler never sees the name.' } },
      { t: 'Compile errors: broken grammar',
        b: 'If your code breaks C’s grammar or mixes up types, the compiler **refuses to translate it**. Nothing runs — not even the lines before the mistake.\n\nRead the **first** red error first. Click it to jump to the line. Later errors are often caused by the first one.',
        expect: 'compile',
        code: code(String.raw`
#include <unistd.h>

int main() {
    write(1, "one\n", 4)
    write(1, "two\n", 4);
    return 0;
}
`),
        predict: { q: 'What gets printed?', o: ['one', 'one and two', 'Nothing: it doesn’t compile', 'two'], a: 2,
          why: 'The missing `;` is a grammar error. The program is never translated, so nothing runs at all.' } },
      { t: 'Linker errors: a missing piece',
        b: 'Here the grammar is fine. `void dance();` is a **declaration**: a promise that a function called dance exists somewhere. But nobody ever wrote it.\n\nThe linker can’t find the body. Real C compilers say `undefined reference to ‘dance’`. ShifraBot says *declared but never written*.\n\nThe same error appears when you forget to add a library.',
        expect: 'compile',
        code: code(String.raw`
void dance();          // a promise: "dance exists somewhere"

int main() {
    dance();           // ...but where is it?
    return 0;
}
`) },
      { t: 'Do it like a pro: the terminal',
        b: '**▶ Run** does everything in one click. On a real machine you do it yourself, in a **terminal**. Open the **>_ Terminal** tab under the editor:\n\n| You type | What happens |\n|---|---|\n| `ls` | lists the files: your code is `main.c` (or the exercise’s file) |\n| `cc -Wall -Wextra -Werror main.c` | compile — no news is good news: it makes `a.out` |\n| `./a.out` | run the program (`./` = “in this folder”) |\n| `./a.out Sam 42` | run it with words for argv (Unit 23) |\n| `echo $?` | the number main returned: **0 = success** |\n| `cc main.c -o robot` | name the program yourself |\n| `./a.out \| cat -e` | shows a `$` at every line end and `^@` for hidden `\\0` bytes |\n\nThe program is a **snapshot**: change the code and forget to recompile, and `./a.out` still runs the old version. That happens to everyone — ShifraBot tells you when it does.',
        art: '  student@shifrabot:~$ cc -Wall -Wextra -Werror main.c\n  student@shifrabot:~$ ./a.out\n  Hello, ShifraBot!\n  student@shifrabot:~$ echo $?\n  0' },
      { t: 'Headers: promises about the library', warn: true,
        b: 'How does the compiler know that `write` takes 3 values and returns an int? It reads a **declaration** (a *prototype*) in a **header** file:\n\n`ssize_t write(int fd, const void *buf, size_t count);` — that line is inside `<unistd.h>`.\n\n`#include <unistd.h>` copies it into your file. Forget it, and the compiler meets a name it doesn’t know: **implicit declaration**. Old C guessed and continued; modern compilers warn, and with `-Werror` they refuse.\n\n| Header | Declares |\n|---|---|\n| `<unistd.h>` | `write` |\n| `<string.h>` | `strlen`, `strcpy`, `strcmp`, `memset` … |\n| `<stdlib.h>` | `malloc`, `free`, `abs`, `rand` … |\n| `<stdio.h>` | `printf`, `puts` … |\n\nA header holds promises; the **linker** later finds the real code in the library.',
        code: code(String.raw`
int main(void)
{
    write(1, "no header?\n", 11);    // where is write declared?
    return (0);
}
`),
        predict: { q: 'What happens?', o: ['Compile error: write doesn’t exist', 'It runs, with a warning: implicit declaration', 'It prints nothing', 'A linker error'], a: 1,
          why: 'The library still has write, so the program links and runs — but the compiler had to guess its type. That’s why it warns. Add `#include <unistd.h>`.' } },
      { t: 'Warnings: it runs, but…', warn: true,
        b: 'A **warning** (yellow ▲) means: “this is legal C, but it looks like a bug”. The program still runs.\n\nGood programmers treat warnings like errors — serious projects compile every file with `-Wall -Wextra -Werror`, so **any** warning fails the exercise. This one is famous: `=` stores a value, `==` compares.',
        code: code(String.raw`
int main() {
    int x = 2;
    if (x = 5) {                 // = stores!  == compares
        put_str("x is five?!\n");
    }
    put_str("x = "); put_nbr(x); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What does it print?', o: ['x = 2', 'x is five?!  and then  x = 5', 'x is five?!  and then  x = 2', 'Nothing: compile error'], a: 1,
          why: '`x = 5` stores 5 in x, and the value 5 counts as “true”. So the if runs — and x really is 5 now.' } },
      { t: 'Runtime errors: crash while running',
        b: 'The code compiles, starts running… and then something impossible happens: dividing by zero, using a NULL pointer, writing outside memory.\n\nThe program **stops on that line**. Everything before it already happened.',
        expect: 'runtime',
        code: code(String.raw`
int main() {
    int people = 0;
    int cookies = 12;
    put_str("start\n");
    int each = cookies / people;
    put_str("each gets "); put_nbr(each); put_char('\n');
    put_str("end\n");
    return 0;
}
`),
        predict: { q: 'What is printed before the crash?', o: ['Nothing', 'start', 'start and each gets 0', 'start, each gets 0, end'], a: 1,
          why: '`start` runs fine. The next line divides by 0, so the program stops there — `end` never comes.' } },
      { t: 'Logic errors: the sneakiest',
        b: 'No red, no yellow. The program runs perfectly — and does the **wrong thing**, because the instructions are wrong.\n\nOnly you (and tests) can catch them. Check results with small examples you can work out by hand.\n\n| Kind | When | What happens |\n|---|---|---|\n| compile error | translating | nothing runs |\n| linker error | joining | nothing runs |\n| warning | translating | runs, but suspicious |\n| runtime error | running | stops on a line |\n| logic error | running | wrong result, no message |',
        code: code(String.raw`
int main() {
    int a = 7, b = 9;
    put_str("average = "); put_nbr(a + b / 2); put_char('\n');    // should be 8...
    return 0;
}
`),
        predict: { q: 'What does it print?', o: ['average = 8', 'average = 11', 'average = 16', 'An error'], a: 1,
          why: '`/` is done before `+`, so it calculates 7 + (9 / 2) = 7 + 4 = 11. The fix: `(a + b) / 2`.' } }
    ],
    remember: [
      'Build steps: **preprocessor** (`#include`, `#define`) → **compiler** (grammar, types, machine code) → **linker** (joins libraries) → **loader** (starts `main`).',
      '**Compile error**: grammar or type mistake, nothing runs. Fix the first error first.',
      '**Linker error**: a function is declared but its body is missing (“undefined reference”).',
      '**Warning**: it runs, but looks like a bug. **Runtime error**: stops on a line while running.',
      '**Logic error**: runs fine, wrong result. Test with examples you can check by hand.',
      '**Headers** (`#include <unistd.h>` …) hold declarations. Without one: *implicit declaration* warning — an error with `-Werror`.',
      'Terminal: `cc -Wall -Wextra -Werror main.c` → `./a.out` → `echo $?` (0 = success). Recompile after every change.'
    ],
    practice: {
      intro: '**Debug Doctor.** This program has 4 bugs — one of each kind. Fix them in order. Run after every fix and read the Output.',
      starter: code(String.raw`
// Practice 2 · Debug Doctor
// 4 bugs: a compile error, a linker error, a runtime error and a logic error.

void smile();                        // promised here...

int main() {
    int battery = 80
    put_str("battery = "); put_nbr(battery); put_char('\n');

    smile();

    int hours = 0;
    put_str("per hour: "); put_nbr(battery / hours); put_char('\n');

    face.look_x = -80;               // ShifraBot should look RIGHT
    return 0;
}
`),
      solution: code(String.raw`
void smile();
void smile() {
    face.mood = MOOD_HAPPY;
}
int main() {
    int battery = 80;
    put_str("battery = "); put_nbr(battery); put_char('\n');
    smile();
    int hours = 4;
    put_str("per hour: "); put_nbr(battery / hours); put_char('\n');
    face.look_x = 80;
    return 0;
}
`),
      steps: [
        { short: 'Compile error', when: 'compile', text: 'Fix the **compile error**. Run, read the red message, click it to jump to the line.', hint: 'A statement is missing its `;` at the end.',
          check: function (r) { return !(r.compileErrors || []).some(function (e) { return /Missing ';'/.test(e.message); }) || 'There is still a missing ; — click the red message in the Output.'; } },
        { short: 'Linker error', when: 'compile', text: 'Fix the **linker error**: write the body of `smile()` — it should set `face.mood = MOOD_HAPPY;`', hint: 'Under the promise, write: `void smile() { face.mood = MOOD_HAPPY; }`',
          check: function (r) { return !r.compileErrors || 'The code still doesn’t compile: ' + r.compileErrors[0].message; } },
        { short: 'Runtime error', text: 'Fix the **runtime error**: nobody can divide by 0. ShifraBot’s battery lasts 4 hours.', hint: 'Change `int hours = 0;` to `int hours = 4;`',
          check: function (r) { return /per hour: 20\b/.test(r.out) || 'The Output should say per hour: 20.'; } },
        { short: 'Logic error', text: 'Fix the **logic error**: ShifraBot should look **right** (positive `look_x`) and be happy.', hint: 'Negative look_x is left. Change −80 to 80.',
          check: function (r, H) { var f = H.last(r); return (f.look_x > 0 && f.mood === 1) || (f.mood !== 1 ? 'ShifraBot isn’t happy — is smile() called and written?' : 'look_x is ' + f.look_x + ': that’s left.'); } }
      ]
    },
    mission: null
  },

  // ================= reader =================
  {
    id: 'reader', title: 'Read C like the Compiler', topic: 'Tokens · error messages', icon: '⌕',
    learn: [
      { t: 'The lexer is greedy',
        b: 'Before anything else, the compiler cuts your text into tokens. It reads from left to right, and each time it takes the **longest** token it can. This rule is called *maximal munch*.\n\nSo C never asks “what did you mean?”. It just bites as much as it can:\n\n| You write | C reads | Result |\n|---|---|---|\n| `a+++b` | `a ++ + b` | fine: (a++) + b |\n| `a+++++b` | `a ++ ++ + b` | error: `a++` can’t be increased again |\n| `x=y/*p` | `x = y`, then `/*` **starts a comment** | error: the comment never closes |\n| `a - -b` | `a - - b` | fine: a minus (minus b) |\n| `a--b` | `a -- b` | error: `a--` then a name with nothing between |\n\nThe fix is always the same: **add spaces**. Spaces are never tokens, but they end one.',
        art: '  a+++++b\n  ─ ── ── ─ ─\n  a ++ ++ + b      the lexer took ++ twice before it could see the +',
        expect: 'compile',
        code: code(String.raw`
int main(void)
{
    int a = 1;
    int b = 2;
    int c = a+++++b;      // try: a++ + ++b
    put_nbr(c);
    return (0);
}
`),
        predict: { q: 'How does C cut `a+++b` into tokens?', o: ['a + ++b', 'a++ + b', 'a + + + b', 'It is an error'], a: 1,
          why: 'Greedy: from the left, `++` is the longest token after `a`, so it becomes `a++`, then `+`, then `b`.' } },
      { t: 'Greedy, but legal',
        b: '`a+++b` compiles, and it means `(a++) + b`. Run it and look at **both** values: `c` gets the old `a`, and `a` grows by one.\n\nIt works, but nobody can read it. Write `a++ + b`, or even better, two lines.',
        code: code(String.raw`
int main(void)
{
    int a = 5;
    int b = 2;
    int c = a+++b;        // (a++) + b
    put_nbr(c);
    put_char(' ');
    put_nbr(a);
    put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is printed?', o: ['7 6', '8 6', '7 5', '8 5'], a: 0,
          why: '`a++` gives the **old** a (5), then a becomes 6. So c = 5 + 2 = 7, and a is 6.' } },
      { t: 'One symbol, many jobs',
        b: 'C has few symbols, so many of them have more than one job. The **tokens around it** decide which job it has:\n\n| Symbol | Jobs |\n|---|---|\n| `*` | multiply `a * b` · declare a pointer `int *p` · read through a pointer `*p` |\n| `&` | address of `&x` · bitwise AND `a & b` (and `&&` is a different token: logical AND) |\n| `-` | subtract `a - b` · negative `-b` |\n| `( )` | call `f(x)` · group `(a + b) * 2` · cast `(char)n` · the condition of `if` / `while` |\n| `[ ]` | size in a declaration `int t[5]` · index `t[2]` |\n| `,` | separates arguments `f(a, b)` · the comma operator `i++, j--` |\n| `=` and `==` | **store** a value · **ask** if equal |\n\nYou will meet the pointer jobs of `*` and `&` in the Pointers unit. For now, just remember: when a line looks strange, ask which job each symbol has there.',
        art: '  int  *p = &x;      * declares a pointer · & takes an address\n  y = a * *p;        first * multiplies · second * reads through p\n  if (a & 1)         & here is bitwise AND',
        predict: { q: 'In `y = a * *p;` what do the two `*` do?', o: ['Both multiply', 'The first multiplies, the second reads through p', 'Both declare pointers', 'It is an error'], a: 1,
          why: 'After a value (`a`), `*` is multiplication. At the start of an operand (`*p`), it reads the value p points to.' } },
      { t: 'Look-alikes: \'0\', 0, \'\\0\', "0"',
        b: 'Four tokens that look alike, and are completely different:\n\n| Token | Kind | Value | Size |\n|---|---|---|---|\n| `0` | int literal | zero | 4 bytes |\n| `\'0\'` | char literal | 48, the **digit** zero in ASCII | 1 byte |\n| `\'\\0\'` | char literal | 0, the end of a string | 1 byte |\n| `"0"` | string literal | the chars `\'0\'` and `\'\\0\'` | 2 bytes |\n\nAnd one more you will meet with pointers: `NULL` is an address that points nowhere (it is also 0).\n\nThe quote marks are part of the token: single quotes make **one char**, double quotes make a **string** that always ends with `\\0`.',
        code: code(String.raw`
int main(void)
{
    put_nbr(0);           // the number zero
    put_char(' ');
    put_nbr('0');         // the character 0
    put_char(' ');
    put_nbr('\0');        // the end-of-string char
    put_char(' ');
    put_nbr(sizeof("0")); // bytes in the string "0"
    put_char('\n');
    return (0);
}
`),
        predict: { q: 'What does `sizeof("0")` give?', o: ['0', '1', '2', '48'], a: 2,
          why: 'A string literal always ends with `\\0`: `"0"` is the two bytes `\'0\'` and `\'\\0\'`.' } },
      { t: 'Anatomy of an error message',
        b: 'Every C compiler (gcc, clang, ShifraBot) gives you the same pieces of information. Learn to read them in this order:\n\n1. **where**: file, line, column\n2. **kind**: `error` stops the build · `warning` doesn’t, but something is suspicious\n3. **what** it expected, or what it found\n4. **the line**, with `^` under the exact spot\n\nUnder each message, ShifraBot also shows **what gcc says** for the same mistake. Your messages here are friendlier, but on a real computer you will read gcc’s, so it’s worth learning both.\n\nRun this and compare the two.',
        art: '  main.c:6:5: error: expected \';\' before \'return\'\n  └──┬─┘ │ │  └─┬─┘  └─────────────┬────────────┘\n    file │ col kind              what\n       line\n      6 |     return (0);\n        |     ^~~~~~',
        expect: 'compile',
        code: code(String.raw`
int main(void)
{
    int lives = 3
    put_nbr(lives);
    return (0);
}
`) },
      { t: 'The error is often one line late',
        b: 'The compiler only notices a missing `;` when it reads the **next** token. So gcc reports it on the line **after** the real mistake: `expected \';\' before \'put_nbr\'` points at line 4, but the `;` is missing at the end of line 3.\n\nThe same for a missing `}`: gcc only knows at the **end of the file**, and says `expected declaration or statement at end of input`.\n\nRule: when the line shown looks perfect, **look at the line above**.',
        art: '  3 |     int lives = 3          ← the real mistake\n  4 |     put_nbr(lives);        ← gcc: expected \';\' before \'put_nbr\'\n             ^~~~~~~' },
      { t: 'Fix the first error first',
        b: 'One mistake can produce many messages. After a missing `"`, `)` or `}`, the compiler is lost, and everything it reads next looks wrong to it. These later messages are **echoes** of the first one.\n\nSo:\n\n1. read the **first** message only\n2. fix it\n3. compile again\n\nOften all the other messages disappear by themselves. Never start with the last one.',
        expect: 'compile',
        code: code(String.raw`
int main(void)
{
    put_str("hello\n);
    put_str("world\n");
    return (0);
}
`) },
      { t: 'The messages you will meet most',
        b: 'These are the gcc messages beginners meet most often. Each one has a usual cause:\n\n| gcc says | Usually means |\n|---|---|\n| `expected \';\' before \'…\'` | a `;` is missing at the end of the line **above** |\n| `\'x\' undeclared (first use in this function)` | a typo, or the variable is declared later / in another block |\n| `implicit declaration of function \'f\'` | a missing `#include`, a typo, or no prototype above |\n| `undefined reference to \'f\'` | the **linker** can’t find f: a file not compiled, or f never written |\n| `unknown type name \'Int\'` | C is case-sensitive: `int` |\n| `expected expression before \'…\'` | a value is missing, e.g. `x = ;` or `f(1, )` |\n| `too few arguments to function \'f\'` | the call doesn’t match the prototype |\n| `conflicting types for \'f\'` | the prototype and the function don’t match |\n| `control reaches end of non-void function` | a path with no `return` |\n| `suggest parentheses around assignment used as truth value` | `if (x = 5)`: you meant `==` |\n| `format \'%d\' expects argument of type \'int\'…` | the % code doesn’t match the value |\n| `lvalue required as increment operand` | `++` on something that isn’t a variable, like `a++ ++` |\n\nYou don’t learn this table by heart. You meet each line once, and the next time you recognise it.' },
      { t: 'Warnings: legal, but suspicious', warn: true,
        b: 'A **warning** means: this is valid C, but it’s probably not what you meant. The program still compiles and runs, and it does the wrong thing.\n\nHere `char c = 300;` compiles. But a char holds only -128 … 127, so c becomes 44. gcc says `overflow in conversion from \'int\' to \'char\' changes value from \'300\' to \'44\'`.\n\nOn a real computer, always compile with:\n\n`cc -Wall -Wextra -Werror main.c`\n\n- `-Wall` turns on the useful warnings\n- `-Wextra` adds more\n- `-Werror` turns every warning into an error, so you **can’t** ignore them',
        code: code(String.raw`
int main(void)
{
    char c = 300;
    put_nbr(c);
    put_char('\n');
    return (0);
}
`) }
    ],
    remember: [
      'The lexer is **greedy**: it takes the longest token it can. `a+++b` is `a++ + b`; `x=y/*p` starts a comment. Spaces end a token.',
      'One symbol, many jobs: `*` multiplies, declares a pointer, or reads through one. The tokens around it decide.',
      '`0` the number · `\'0\'` the digit char (48) · `\'\\0\'` the end of a string (0) · `"0"` a string of 2 bytes.',
      'An error message: **file:line:col**, kind (error / warning), what was expected, and `^` under the spot. A missing `;` shows up on the **next** line.',
      'Fix the **first** error first; the others are often echoes. Compile with `-Wall -Wextra -Werror`.'
    ],
    practice: {
      intro: '**Error detective.** This program has 4 bugs, and the compiler finds 3 of them. Read only the **first** red message, fix it, Run, read the next one. Look at what gcc would say under each message too.',
      starter: code(String.raw`
// Practice · Error detective
int main(void)
{
    int apples = 4;
    int pears = 3;
    int total = apples+++++pears;
    put_str("total: ")
    put_nbr(totl);
    put_char('\n');
    put_char(7);
    put_char('\n');
    return (0);
}
`),
      solution: code(String.raw`
int main(void)
{
    int apples = 4;
    int pears = 3;
    int total = apples + pears;
    put_str("total: ");
    put_nbr(total);
    put_char('\n');
    put_char('7');
    put_char('\n');
    return (0);
}
`),
      steps: [
        { short: 'Semicolon', when: 'compile', text: 'The parser comes first: a `;` is missing. gcc would say `expected \';\' before \'put_nbr\'`, one line too late.', hint: 'At the end of the `put_str("total: ")` line.',
          check: function (r) { return !(r.compileErrors || []).some(function (e) { return /Missing ';'/.test(e.message); }) || 'A ; is still missing.'; } },
        { short: 'Greedy', when: 'compile', text: '`apples+++++pears` is cut as `apples ++ ++ + pears`. Make total simply apples plus pears.', hint: 'Spaces end tokens: `apples + pears`.',
          check: function (r) { return !(r.compileErrors || []).some(function (e) { return /You can only increase/.test(e.message); }) || 'The greedy +++++ is still there.'; } },
        { short: 'Name', when: 'compile', text: 'A name is not declared. gcc would say `\'totl\' undeclared (first use in this function)`. Fix it so the program compiles.', hint: 'Compare the spelling with the declaration.',
          check: function (r) { return !r.compileErrors || r.compileErrors[0].message; } },
        { short: 'Look-alike', text: 'It compiles, so the compiler is happy. But the last line should show the digit **7**, and it shows nothing. The Output must be `total: 7` and `7`.', hint: '`7` is the char with value 7 (a beep, invisible). The digit is `\'7\'`.',
          check: function (r) { return r.out === 'total: 7\n7\n' || 'The Output is ' + JSON.stringify(r.out) + ', it should be "total: 7\\n7\\n".'; } }
      ]
    },
    mission: null
  },

  // ================= 3 =================
  {
    id: 'vars', title: 'Variables', topic: 'Variables', icon: '▣',
    learn: [
      { t: 'A variable is a named box in memory',
        b: 'Memory is a long row of numbered bytes. The number of a byte is its **address**.\n\nA **variable** gives a name to some bytes, so you never need the address. `int score = 10;` means: *make a box for an int, call it score, put 10 in it*.\n\nRun it, then press **🎞 Step through memory**: you’ll see the 4 bytes of score and their address.',
        art: 'type  name   value\n int  score = 10 ;',
        trace: true,
        code: code(String.raw`
int main() {
    int score = 10;
    put_str("score = "); put_nbr(score); put_char('\n');
    score = 300;
    return 0;
}
`) },
      { t: 'Declare, assign, read',
        b: '- **Declare** once: `int lives = 3;` (type + name + first value)\n- **Assign** as often as you like: `lives = 2;` — the old value is gone\n- **Read** by using the name: `lives - 1`\n\n`=` means **store into**. `lives = lives - 1;` reads lives, subtracts 1, and stores the result back.',
        code: code(String.raw`
int main() {
    int lives = 3;        // declare + first value
    lives = 2;            // assign: the 3 is gone
    lives = lives - 1;    // read, compute, store back
    put_str("lives = "); put_nbr(lives); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['lives = 3', 'lives = 2', 'lives = 1', 'lives = 0'], a: 2,
          why: '3 → replaced by 2 → 2 − 1 = 1.' } },
      { t: 'Naming rules',
        b: '- Letters, digits and `_` only. No spaces.\n- Can’t start with a digit: `2fast` ✗\n- **Case-sensitive**: `Score` and `score` are two different variables.\n- Not a keyword: `int`, `if`, `return` ✗\n- Choose names that explain: `eye_size` beats `x`.',
        code: code(String.raw`
int main() {
    int eye_size = 80;     // a good, clear name
    int Eye_size = 20;     // a DIFFERENT variable (capital E)
    put_nbr(eye_size); put_char(' '); put_nbr(Eye_size); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['80 20', '20 20', '80 80', 'Compile error: the name is used twice'], a: 0,
          why: 'C sees `eye_size` and `Eye_size` as two different names, so they are two separate boxes.' } },
      { t: 'face is a variable too',
        b: '`face` is a variable that ShifraBot created for you. Its fields — `face.mood`, `face.eye_open`, `face.eye_color`… — are small variables inside it.\n\nYou can copy any variable into them. The robot simply draws whatever numbers are inside.',
        code: code(String.raw`
#include <string.h>

int main() {
    int my_mood = MOOD_HAPPY;
    face.mood = my_mood;            // copy a variable into the robot
    face.eye_color = COLOR_PINK;
    strcpy(face.message, "Variables!");
    return 0;
}
`) },
      { t: 'Always give a first value',
        trace: true,
        b: 'A local variable without a first value holds **whatever was in that memory before** — leftovers from earlier code. Programmers call it *garbage*.\n\nHere `fill()` leaves 4242 in a spot on the stack. Then `show()` gets the same spot for its `x`… without a value.\n\nRule: **always initialize**: `int x = 0;`',
        code: code(String.raw`
void fill() {
    int secret = 4242;
}
void show() {
    int x;                    // no first value!
    put_str("x = "); put_nbr(x); put_char('\n');
}
int main() {
    fill();
    show();
    return 0;
}
`),
        predict: { q: 'What does show() print?', o: ['x = 0', 'x = 4242', 'Compile error', 'Nothing'], a: 1,
          why: 'x got the same memory spot that secret used a moment ago, and nobody cleaned it. Garbage!' } }
    ],
    remember: [
      'A variable = a named box in memory: `type name = value;`',
      '`=` **stores**. `x = x + 1;` reads, computes, stores back.',
      'Names: letters, digits, `_`; no digit first; case-sensitive; no keywords.',
      'Always give a first value. Without it you get leftover “garbage”.',
      '`face.mood`, `face.eye_open` … are variables. The robot draws what’s inside.'
    ],
    practice: {
      intro: 'Use a variable to control ShifraBot’s eyes.',
      starter: code(String.raw`
// Practice 3 · Variables
int main() {
    // Step 1: declare an int called energy with the value 40

    // Step 2: add 25 to energy (without typing 65!)

    // Step 3: open ShifraBot's eyes 'energy' percent:  face.eye_open = energy;

    // Step 4: print it:  put_str("energy = "); put_nbr(energy); put_char('\n');
    return 0;
}
`),
      solution: code(String.raw`
int main() {
    int energy = 40;
    energy = energy + 25;
    face.eye_open = energy;
    put_str("energy = "); put_nbr(energy); put_char('\n');
    return 0;
}
`),
      steps: [
        { short: 'Declare', text: 'Declare an `int` called `energy` with the value 40.', hint: '`int energy = 40;`',
          check: function (r) { return /\bint\s+energy\s*=\s*40\s*;/.test(r.code) || 'Write: int energy = 40;'; } },
        { short: 'Add', text: 'Add 25 to `energy` — let C calculate, don’t type 65.', hint: '`energy = energy + 25;`',
          check: function (r) {
            if (/\b65\b/.test(r.code)) return 'Don’t type 65 yourself.';
            return /\benergy\s*(\+=\s*25|=\s*energy\s*\+\s*25|=\s*25\s*\+\s*energy)\b/.test(r.code) || 'Add 25 to energy: energy = energy + 25;';
          } },
        { short: 'Eyes', text: 'Open ShifraBot’s eyes `energy` percent: `face.eye_open = energy;`', hint: 'After the addition, copy energy into face.eye_open.',
          check: function (r, H) { var v = H.last(r).eye_open; return v === 65 || 'eye_open is ' + v + ', it should be 65 (the value of energy).'; } },
        { short: 'Print', text: 'Print the value: `put_str("energy = "); put_nbr(energy); put_char(\'\\n\');`', hint: 'put_nbr turns the number in energy into digits.',
          check: function (r) { return /energy = 65\b/.test(r.out) || 'The Output should say energy = 65.'; } }
      ]
    },
    mission: 'wake'
  },

  // ================= 4 =================
  {
    id: 'types', title: 'Data Types', topic: 'Data types', icon: '▦',
    learn: [
      { t: 'Every value has a type',
        b: 'The **type** decides three things: how many bytes the box takes, which values fit, and how the bits are read.\n\n| Type | Bytes on ShifraBot | Holds |\n|---|---|---|\n| `char` | 1 | one character (a small number) |\n| `int` | 4 | whole numbers ±2 billion |\n| `float` | 4 | decimals (~7 digits) |\n| `double` | 8 | decimals (~15 digits) |\n| `bool` | 1 | true or false |\n\n`sizeof(type)` tells you the size in bytes.',
        code: code(String.raw`
int main() {
    put_str("char   "); put_nbr((int)sizeof(char)); put_str(" byte\n");
    put_str("int    "); put_nbr((int)sizeof(int)); put_str(" bytes\n");
    put_str("float  "); put_nbr((int)sizeof(float)); put_str(" bytes\n");
    put_str("double "); put_nbr((int)sizeof(double)); put_str(" bytes\n");
    return 0;
}
`),
        predict: { q: 'How many bytes is an int on ShifraBot (ESP32)?', o: ['1', '2', '4', '8'], a: 2,
          why: '4 bytes = 32 bits. (On some tiny chips it’s 2 — that’s why `sizeof` exists.)' } },
      { t: 'char: letters are numbers', viz: 'ascii',
        b: 'Memory only holds numbers. A `char` is a small number, and the **ASCII** table says which letter it means: `\'A\'` is 65, `\'B\'` is 66, `\'a\'` is 97, `\'0\'` is 48.\n\nSingle quotes `\'A\'` = one character. Double quotes `"A"` = text (a string).\n\n`put_char(c)` prints the letter, `put_nbr(c)` prints the number — same byte, two ways to read it.',
        code: code(String.raw`
int main() {
    char c = 'A';
    put_char(c); put_str(" = "); put_nbr(c); put_char('\n');
    c = c + 1;
    put_char(c); put_str(" = "); put_nbr(c); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is the second line?', o: ['B = 66', 'A1 = 66', 'A = 66', 'Compile error: can’t add to a letter'], a: 0,
          why: 'A letter is just a number. 65 + 1 = 66, and 66 is B.' } },
      { t: 'Printing a char with write', trace: true,
        b: '`write` doesn’t take a value — it takes **where the bytes are** and **how many**. A string literal like `"Hi"` already is an address. A `char` variable isn’t: you ask for its address with `&`.\n\n- `c` → the value inside the box (65)\n- `&c` → the address of the box (look in the memory movie: something like 0xFFF4)\n\nSo `write(1, &c, 1)` means: write 1 byte, starting at the address of c. This one line is the whole **ft_putchar** — the first function almost every C course asks you to write. (Unit 20 explains `&` fully.)',
        code: code(String.raw`
#include <unistd.h>

int main(void)
{
    char c = 'A';
    write(1, &c, 1);       // 1 byte from the address of c
    c = c + 32;            // 65 + 32 = 97
    write(1, &c, 1);
    write(1, "\n", 1);
    return (0);
}
`),
        predict: { q: 'What is printed?', o: ['A97', 'Aa', 'AA', '65 97'], a: 1,
          why: 'write prints the byte as it is. 97 is the code of \'a\' — upper and lower case are exactly 32 apart.' } },
      { t: 'Whole numbers and decimals',
        trace: true, warn: true,
        b: '`int` has **no decimals**: `7 / 2` is 3 (the .5 is thrown away, not rounded).\n\n`float` and `double` keep decimals — but only if one of the numbers is a decimal: `7.0 / 2` = 3.5.\n\n`put_nbr` prints whole numbers only — printing decimals is real work (printf does it in Unit 18). Until then, read them in the 🎞 memory movie, or show them ×10 on the robot.',
        code: code(String.raw`
int main() {
    int   a = 7 / 2;
    float b = 7.0 / 2;
    float c = 7 / 2;        // careful!
    put_str("a = "); put_nbr(a); put_char('\n');
    face.look_x = b * 10;   // 35: shows b without its dot
    face.look_y = c * 10;   // ?
    return 0;
}
`),
        predict: { q: 'What value does c hold?', o: ['3.5', '3.0', '4.0', '0.0'], a: 1,
          why: '`7 / 2` is int ÷ int = 3, calculated **before** it’s stored in the float. So c = 3.0 (and look_y = 30).' } },
      { t: 'signed and unsigned',
        b: '**signed** types hold negatives: `int8_t` = −128 … 127.\n**unsigned** types hold only 0 and up, but go twice as high: `uint8_t` = 0 … 255.\n\nWhen a value doesn’t fit, C **wraps around** like a car’s odometer — silently.',
        art: '  uint8_t:  0 … 254, 255 ─▶ 0, 1, 2 …\n  int8_t: −128 … 126, 127 ─▶ −128, −127 …',
        code: code(String.raw`
int main() {
    uint8_t u = 255;
    int8_t  s = 127;
    u = u + 1;
    s = s + 1;
    put_str("u = "); put_nbr(u); put_str(", s = "); put_nbr(s); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['u = 256, s = 128', 'u = 0, s = -128', 'u = 255, s = 127', 'A runtime error'], a: 1,
          why: 'Both are 1 byte. 256 doesn’t fit in uint8_t → 0. 128 doesn’t fit in int8_t → −128. The blue notes in the Output tell you.' } },
      { t: 'Special types',
        b: '- `uint8_t`, `int8_t`, `uint16_t`, `int32_t`… **exact size** in bits. Robots, files and networks need exact sizes. ShifraBot’s face uses only 1-byte types.\n- `bool` — `true` (1) or `false` (0).\n- `size_t` — a size in bytes (what `sizeof` gives).\n- `void` — “nothing”: a function that returns nothing.\n- `const` — a value that can never change.\n- `typedef` — a new name for a type. `Face` is one!',
        code: code(String.raw`
int main() {
    const int MAX = 100;       // can never change
    bool awake = true;
    size_t n = sizeof(Face);
    put_str("awake = "); put_nbr(awake); put_char('\n');
    put_str("a Face is "); put_nbr((int)n); put_str(" bytes\n");
    put_str("MAX = "); put_nbr(MAX); put_char('\n');
    return 0;
}
`) },
      { t: 'Face: a type made of types',
        b: 'ShifraBot’s face is built from small types, each chosen on purpose:\n\n| Field | Type | Why |\n|---|---|---|\n| `message` | `char[16]` | 16 letters |\n| `mood` | `uint8_t` | 0…5, never negative |\n| `look_x`, `look_y` | `int8_t` | negative = left / up |\n| `eye_open` | `uint8_t` | 0…100 |\n| `eye_color` | `uint8_t` | 0…7 |\n| `brightness` | `uint8_t` | 0…255 |\n| `effect` | `uint8_t` | 8 on/off bits |\n\n16 + 7 = **23 bytes**.',
        predict: { q: 'Which field can hold −50?', o: ['mood', 'look_x', 'eye_open', 'brightness'], a: 1,
          why: 'Only look_x and look_y are signed (int8_t). The others are uint8_t: 0 and up.' } }
    ],
    remember: [
      'Sizes on ShifraBot: `char` 1 · `int` 4 · `float` 4 · `double` 8 · `bool` 1. Check with `sizeof`.',
      'A `char` is a number: `\'A\'` = 65. `put_char` prints the letter, `put_nbr` the number. `write(1, &c, 1)` writes the byte of c.',
      'int ÷ int has no decimals: `7 / 2` = 3. Use `7.0 / 2` for 3.5.',
      '`int8_t` −128…127 · `uint8_t` 0…255. Values that don’t fit **wrap around** silently.',
      '`uint8_t`/`int32_t` exact sizes · `bool` · `size_t` · `void` · `const` · `typedef`.'
    ],
    practice: {
      intro: 'Explore types with ShifraBot.',
      starter: code(String.raw`
// Practice 4 · Data types
int main() {
    // Step 1: print the size of Face:
    //         put_str("Face = "); put_nbr((int)sizeof(Face)); put_str(" bytes\n");

    // Step 2: char letter = 'S';  print it as a letter AND as a number:
    //         put_char(letter); put_str(" = "); put_nbr(letter); put_char('\n');

    // Step 3: a float called half = 7.0 / 2;  show it ×10 on the robot:  face.look_x = half * 10;

    // Step 4: show the letter on ShifraBot:
    //         face.message[0] = letter;  face.message[1] = 0;
    return 0;
}
`),
      solution: code(String.raw`
int main() {
    put_str("Face = "); put_nbr((int)sizeof(Face)); put_str(" bytes\n");
    char letter = 'S';
    put_char(letter); put_str(" = "); put_nbr(letter); put_char('\n');
    float half = 7.0 / 2;
    face.look_x = half * 10;
    face.message[0] = letter;
    face.message[1] = 0;
    return 0;
}
`),
      steps: [
        { short: 'sizeof', text: 'Print the size of `Face` with `sizeof`.', hint: 'Remove the `//` in front of the line of step 1.',
          check: function (r) { return /Face = 23 bytes/.test(r.out) || 'The Output should say Face = 23 bytes.'; } },
        { short: 'char', text: 'Make `char letter = \'S\';` and print it as a letter and as a number.', hint: '`put_char(letter); put_str(" = "); put_nbr(letter); put_char(\'\\n\');`',
          check: function (r) { return /S = 83\b/.test(r.out) || 'The Output should say S = 83.'; } },
        { short: 'float', text: 'Make a `float` called `half` with `7.0 / 2` and show it ×10 on the robot: `face.look_x = half * 10;` (ShifraBot should look right, 35).', hint: '`float half = 7.0 / 2;` — with `7 / 2` you would get 30, not 35.',
          check: function (r, H) {
            if (!/\bfloat\s+half\b/.test(r.code)) return 'Declare a float called half.';
            return H.last(r).look_x === 35 || 'look_x is ' + H.last(r).look_x + ', it should be 35 (3.5 × 10).';
          } },
        { short: 'On the face', text: 'Show the letter on ShifraBot: `face.message[0] = letter;` and end the text with `face.message[1] = 0;`', hint: 'The 0 after the letter is the end-of-text mark.',
          check: function (r, H) { return H.last(r).message === 'S' || 'ShifraBot’s message should be just S.'; } }
      ]
    },
    mission: 'boxes'
  },

  // ================= bases =================
  {
    id: 'bases', title: 'Number Bases', topic: 'binary · octal · hex · ASCII', icon: '0x',
    learn: [
      { t: 'What a base is',
        b: 'We count in **base 10** because we have ten fingers. Ten digits (0 … 9), and each place is worth **10 times** the place on its right:\n\n`345` = 3×100 + 4×10 + 5×1\n\nA computer counts in **base 2**: a wire is off or on, so it has only two digits, 0 and 1. Each place is worth **2 times** the place on its right.\n\nThe value doesn’t change with the base. Only the way you **write** it changes. 42 apples are 42 apples, written `42`, `101010`, `2A` or `52`.',
        art: '  base 10:   3     4     5          base 2:   1    0    1    0    1    0\n           ×100  ×10   ×1                    ×32  ×16  ×8   ×4   ×2   ×1\n           300 + 40  + 5 = 345               32 +  0 + 8  + 0 + 2  + 0 = 42' },
      { t: 'Binary: base 2',
        b: 'One binary digit is a **bit**. Eight bits are a **byte**. The places of a byte are worth:\n\n| 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |\n|---|---|---|---|---|---|---|---|\n\nTo read a binary number, **add** the places that have a 1:\n\n`0b00101010` = 32 + 8 + 2 = **42**\n\nIn C, write binary with `0b` in front. (It’s a common extension: gcc and clang accept it, and C23 made it standard.)\n\nCounting: `0` `1` `10` `11` `100` `101` `110` `111` `1000` … is 0, 1, 2, 3, 4, 5, 6, 7, 8.',
        code: code(String.raw`
int main(void)
{
    put_nbr(0b1);         put_char(' ');
    put_nbr(0b10);        put_char(' ');
    put_nbr(0b101010);    put_char(' ');
    put_nbr(0b11111111);  put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is `0b1101`?', o: ['11', '13', '1101', '15'], a: 1,
          why: '8 + 4 + 0 + 1 = 13.' } },
      { t: 'Converting by hand',
        b: '**Base 10 → base 2**: divide by 2 again and again. Write down each **remainder**. Then read the remainders **from bottom to top**.\n\n**Base 2 → base 10**: add the places that have a 1.\n\nThe same trick works for every base: divide by 16 for hex, by 8 for octal. In the unit *Numbers & Text* you’ll write it in C with `%` and `/`.',
        art: '  42 ÷ 2 = 21  rest 0   ▲\n  21 ÷ 2 = 10  rest 1   │\n  10 ÷ 2 =  5  rest 0   │  read upwards:\n   5 ÷ 2 =  2  rest 1   │  101010\n   2 ÷ 2 =  1  rest 0   │\n   1 ÷ 2 =  0  rest 1   │',
        predict: { q: 'What is 10 in binary?', o: ['1010', '0101', '1100', '10'], a: 0,
          why: '10 = 8 + 2 → places 8 and 2 are 1: `1010`. Or divide: 10, 5, 2, 1 → rests 0 1 0 1, read upwards 1010.' } },
      { t: 'Hexadecimal: one digit = 4 bits', trace: true,
        b: 'Binary is long. **Hexadecimal** (base 16) is the short way to write it. It has 16 digits: `0`…`9`, then `A`=10 `B`=11 `C`=12 `D`=13 `E`=14 `F`=15.\n\nThe magic: **one hex digit is exactly 4 bits**. So one byte is always two hex digits, and you can convert by groups of 4:\n\n| hex | bits | | hex | bits |\n|---|---|---|---|---|\n| 0 | 0000 | | 8 | 1000 |\n| 1 | 0001 | | 9 | 1001 |\n| 2 | 0010 | | A | 1010 |\n| 3 | 0011 | | B | 1011 |\n| 4 | 0100 | | C | 1100 |\n| 5 | 0101 | | D | 1101 |\n| 6 | 0110 | | E | 1110 |\n| 7 | 0111 | | F | 1111 |\n\n`0x2A` = `0010 1010` = 42. `0xFF` = `1111 1111` = 255, the biggest byte.\n\nThat’s why the memory movie shows every byte in hex.',
        code: code(String.raw`
int main(void)
{
    unsigned char full = 0xFF;
    unsigned char answer = 0x2A;
    int big = 0x1000;     // the address of ShifraBot's face
    put_nbr(full);   put_char(' ');
    put_nbr(answer); put_char(' ');
    put_nbr(big);    put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is `0x1F`?', o: ['16', '31', '115', '1F'], a: 1,
          why: '1×16 + 15 = 31. Or in bits: `0001 1111` = 16 + 8 + 4 + 2 + 1.' } },
      { t: 'Octal: the leading-zero trap',
        b: '**Octal** is base 8 (digits 0 … 7). One octal digit is 3 bits. Today it’s used mostly for file permissions on Linux (`chmod 755`).\n\nThe trap: in C, a number that **starts with 0** is octal. So `010` is **8**, not ten. And `09` is an error, because 9 isn’t an octal digit.\n\nNever pad a number with zeros to make it look nice.',
        code: code(String.raw`
int main(void)
{
    put_nbr(10);    put_char(' ');
    put_nbr(010);   put_char(' ');
    put_nbr(0755);  put_char('\n');
    return (0);
}
`),
        predict: { q: 'What does `put_nbr(010);` print?', o: ['10', '8', '2', '010'], a: 1,
          why: 'A leading 0 means octal: 1×8 + 0 = 8.' } },
      { t: 'Bytes in memory, in hex', trace: true,
        b: 'An `int` is 4 bytes. Look at `0x12345678` in the memory movie: the bytes are stored as `78 56 34 12`, the **lowest** byte first.\n\nThis order is called **little-endian**. The ESP32 in ShifraBot, and most PCs, work this way. It only matters when you look at single bytes, but now you won’t be surprised when you do.\n\nWith hex it’s easy to see: each pair of hex digits is one byte.',
        code: code(String.raw`
int main(void)
{
    int x = 0x12345678;    // look at its 4 bytes in the memory movie
    put_nbr(x);
    put_char('\n');
    return (0);
}
`),
        predict: { q: 'In memory, which byte of `0x12345678` comes first?', o: ['12', '78', '34', '56'], a: 1,
          why: 'Little-endian: the lowest byte (`78`) is at the lowest address.' } },
      { t: 'Negative numbers: two\'s complement', trace: true,
        b: 'There’s no minus sign in memory, only bits. C uses **two’s complement**: to get -n, flip all the bits of n and add 1.\n\n`1` = `0000 0001` → flip → `1111 1110` → +1 → `1111 1111` = **-1**\n\nSo in one byte, -1 is `0xFF`, and -2 is `0xFE`. The **leftmost bit** tells the sign: 1 means negative (in a signed type).\n\nThe same byte `0xFF` is 255 in an `unsigned char` and -1 in a `char`. The bits don’t change, only the type decides how to read them.',
        code: code(String.raw`
int main(void)
{
    char c = -1;
    unsigned char u = c;     // the same byte, read as unsigned
    put_nbr(c);  put_char(' ');
    put_nbr(u);  put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is -2 in one byte?', o: ['0x02', '0x82', '0xFE', '0xFD'], a: 2,
          why: '2 = `0000 0010` → flip → `1111 1101` → +1 → `1111 1110` = 0xFE.' } },
      { t: 'ASCII in hex',
        b: 'Letters are numbers, and their hex values have a pattern:\n\n| char | dec | hex | bits |\n|---|---|---|---|\n| `\'0\'` | 48 | 0x30 | 0011 0000 |\n| `\'A\'` | 65 | 0x41 | 0100 0001 |\n| `\'a\'` | 97 | 0x61 | 0110 0001 |\n\n- the digits start at `0x30`: `\'7\'` is `0x37`\n- upper and lower case differ by `0x20` = 32, which is **one bit** (bit 5)\n\nSo `c + 0x20` turns `A` into `a`, and `c - 0x20` goes back.',
        code: code(String.raw`
int main(void)
{
    put_char(0x41);           // 'A'
    put_char('A' + 0x20);     // 'a'
    put_char('z' - 0x20);     // 'Z'
    put_char(0x30 + 7);       // '7'
    put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is `\'a\' - \'A\'`?', o: ['1', '26', '32', '0x41'], a: 2,
          why: '`0x61 - 0x41` = `0x20` = 32: upper and lower case differ by one bit.' } }
    ],
    remember: [
      'The base changes how a number is **written**, never its value: 42 = `0b101010` = `052` = `0x2A`.',
      'Binary: add the places with a 1 (128 64 32 16 8 4 2 1). To convert, divide by the base and read the remainders upwards.',
      'Hex: one digit = **4 bits**, one byte = 2 hex digits. `0xFF` = 255. Memory is shown in hex.',
      'A leading `0` means **octal**: `010` is 8, `09` is an error.',
      'Two’s complement: -n = flip the bits of n, add 1. `0xFF` is -1 in a char and 255 in an unsigned char. The ESP32 is little-endian: lowest byte first.'
    ],
    practice: {
      intro: '**Speak hex.** Write each value in the base asked. The output stays the same: that’s the point.',
      starter: code(String.raw`
// Practice · Speak hex
int main(void)
{
    int month = 09;
    put_nbr(month);
    put_char('\n');
    put_nbr(255);          // write 255 in hex
    put_char('\n');
    put_nbr(42);           // write 42 in binary
    put_char('\n');
    put_char('A');         // print a lowercase a, using 0x20
    put_char('\n');
    return (0);
}
`),
      solution: code(String.raw`
int main(void)
{
    int month = 9;
    put_nbr(month);
    put_char('\n');
    put_nbr(0xFF);
    put_char('\n');
    put_nbr(0b101010);
    put_char('\n');
    put_char('A' + 0x20);
    put_char('\n');
    return (0);
}
`),
      steps: [
        { short: 'Octal', when: 'compile', text: '`09` doesn’t compile: a leading 0 means octal, and 9 isn’t an octal digit. Write the month as a normal number.', hint: 'Just `9`.',
          check: function (r) { return !(r.compileErrors || []).some(function (e) { return /octal/.test(e.message); }) || 'There is still a number with a leading 0.'; } },
        { short: 'Hex', text: 'Write 255 as a **hex** literal. The Output must not change.', hint: '255 = `1111 1111` = `0xFF`.',
          check: function (r) { return /put_nbr\s*\(\s*0x[fF][fF]\s*\)/.test(r.code) && r.out.split('\n')[1] === '255' || 'Use put_nbr(0xFF), and the second line must still be 255.'; } },
        { short: 'Binary', text: 'Write 42 as a **binary** literal.', hint: '42 = 32 + 8 + 2 = `0b101010`.',
          check: function (r) { return /put_nbr\s*\(\s*0b0*101010\s*\)/.test(r.code) && r.out.split('\n')[2] === '42' || 'Use put_nbr(0b101010), and the third line must still be 42.'; } },
        { short: 'Case bit', text: 'Print a lowercase **a** by adding `0x20` to `\'A\'`.', hint: '`put_char(\'A\' + 0x20);`',
          check: function (r) { return /0x20/.test(r.code) && r.out.split('\n')[3] === 'a' || 'The fourth line must be a, made with 0x20.'; } },
        { short: 'All', text: 'Run it: the Output must be `9`, `255`, `42`, `a`, each on its own line.', hint: 'Check each line.',
          check: function (r) { return r.out === '9\n255\n42\na\n' || 'The Output is ' + JSON.stringify(r.out) + '.'; } }
      ]
    },
    mission: null
  },

  // ================= 5 =================
  {
    id: 'ops', title: 'Operators', topic: 'Operators', icon: '±',
    learn: [
      { t: 'Arithmetic: + − * / %', warn: true,
        b: '`+` add · `-` subtract · `*` multiply · `/` divide · `%` **remainder**.\n\n`17 % 5` is 2, because 17 = 3 × 5 + **2**. Remainders are useful: `n % 2` is 0 for even numbers, 1 for odd ones.',
        code: code(String.raw`
int main() {
    put_str("17 + 5 = "); put_nbr(17 + 5); put_char('\n');
    put_str("17 / 5 = "); put_nbr(17 / 5); put_char('\n');
    put_str("17 % 5 = "); put_nbr(17 % 5); put_char('\n');
    put_str("8 is even? "); put_nbr(8 % 2 == 0); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is 17 % 5?', o: ['3', '2', '3.4', '0'], a: 1, why: '17 ÷ 5 = 3, and 3 × 5 = 15. What’s left: 17 − 15 = 2.' } },
      { t: 'Which comes first?',
        b: '`*` `/` `%` are done **before** `+` `-` — like in maths class.\n\nUse parentheses `( )` to choose the order, or just to make it clear. Clear code beats clever code.',
        code: code(String.raw`
int main() {
    put_nbr(2 + 3 * 4); put_char('\n');
    put_nbr((2 + 3) * 4); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is `2 + 3 * 4`?', o: ['20', '14', '24', '9'], a: 1, why: '3 × 4 = 12 first, then 2 + 12 = 14.' } },
      { t: 'Shortcuts: compound assignment',
        b: 'Changing a variable using its own value is so common that C has a short form for every operator:\n\n| Short | Means |\n|---|---|\n| `x += 5` | `x = x + 5` |\n| `x -= 5` | `x = x - 5` |\n| `x *= 5` | `x = x * 5` |\n| `x /= 5` | `x = x / 5` |\n| `x %= 5` | `x = x % 5` |\n| `x <<= 1` `x >>= 1` | shift (Unit 24) |\n| `x &= m` `x \|= m` `x ^= m` | bit operations (Unit 24) |\n\nThe operator is written **before** the `=`. Swap them and you get something else: `x =+ 5` is `x = (+5)`, `x =- 5` is `x = -5`. Both compile!',
        code: code(String.raw`
int main(void)
{
    int x = 10;

    x += 5;
    x -= 1;
    x *= 2;
    x %= 5;
    put_str("x = "); put_nbr(x); put_char('\n');
    x =- 3;                 // careful: not x -= 3
    put_str("x = "); put_nbr(x); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is the first x?', o: ['28', '3', '8', '0'], a: 1, why: '10 + 5 = 15 → 14 → 28 → 28 % 5 = 3. Then `x =- 3` simply stores −3.' } },
      { t: '++ and --: before or after?', trace: true,
        b: '`x++` and `++x` both add 1 to x. The difference is the **value of the expression** — what the rest of the line gets:\n\n| Write | Order | Value given |\n|---|---|---|\n| `++x` (prefix) | first add 1, then use x | the **new** value |\n| `x++` (postfix) | first use x, then add 1 | the **old** value |\n\nRead it left to right, like the code: in `++x` the `++` comes **before** the name, so the change happens **before** the value is used. In `x++` the name comes first: the value is used, **then** `++` happens. Same for `--`.\n\nStep through the memory movie and watch `b` and `c` get different values.',
        art: '  int a = 5;\n  int b = a++;     b = 5  (old a),  then a = 6\n  int c = ++a;     a = 7  first,    then c = 7',
        code: code(String.raw`
int main(void)
{
    int a = 5;
    int b = a++;      // use, then add
    int c = ++a;      // add, then use

    put_nbr(a); put_char(' ');
    put_nbr(b); put_char(' ');
    put_nbr(c); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is printed?', o: ['7 5 7', '7 6 7', '6 5 6', '7 6 6'], a: 0,
          why: 'b gets the old a (5), a becomes 6. Then ++a makes it 7 first, so c = 7.' } },
      { t: 'When does it matter?',
        b: 'Only when the value is **used** in the same expression.\n\n- Alone on a line — `i++;` and `++i;` do exactly the same thing. In `for (i = 0; i < 3; i++)` too.\n- Inside an expression — it matters a lot: `tab[i++] = 7;` writes at the old i, then moves on. A classic for filling arrays and copying strings.\n\nClean code usually keeps `i++;` on its own line — clever one-liners are hard to read.',
        trace: true,
        code: code(String.raw`
int main(void)
{
    int tab[3];
    int i = 0;

    tab[i++] = 7;      // tab[0] = 7, then i = 1
    tab[i++] = 8;      // tab[1] = 8, then i = 2
    tab[i] = 9;        // tab[2] = 9
    put_nbr(tab[0]); put_nbr(tab[1]); put_nbr(tab[2]);
    put_char(' '); put_nbr(i); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is printed?', o: ['789 2', '789 3', '890 2', '7 2'], a: 0,
          why: 'Each `tab[i++]` writes at i, then moves i. After two of them i is 2.' } },
      { t: 'Never twice in one statement', warn: true,
        b: 'What is `i = i++;`? Or `x = i++ + i;`? **Nobody knows.** C doesn’t say in which order the parts of one expression run, so changing a variable and using it again in the same statement is **undefined behaviour**: gcc, clang and ShifraBot may each give a different answer — and a compiler may even do something stranger.\n\nThe rule: if a statement changes a variable (`++`, `--`, `=`, `+=`…), it must not touch that variable anywhere else — except on the right side of its own `=` (`x = x + 1` is fine). ShifraBot warns like gcc: *operation may be undefined*.',
        code: code(String.raw`
int main(void)
{
    int i = 1;
    int x = i++ + i;    // 1 + 1? 1 + 2? undefined!

    put_nbr(x); put_char('\n');
    return (0);
}
`) },
      { t: 'All the operators, by priority',
        b: 'When there are no parentheses, **precedence** decides what is done first, and **associativity** decides the direction for operators of the same level:\n\n| Level | Operators | Direction |\n|---|---|---|\n| 1 | `()` `[]` `.` `->` `x++` `x--` | → |\n| 2 | `++x` `--x` `+x` `-x` `!` `~` `*p` `&x` `(type)` `sizeof` | ← |\n| 3 | `*` `/` `%` | → |\n| 4 | `+` `-` | → |\n| 5 | `<<` `>>` | → |\n| 6 | `<` `<=` `>` `>=` | → |\n| 7 | `==` `!=` | → |\n| 8 | `&` | → |\n| 9 | `^` | → |\n| 10 | `\|` | → |\n| 11 | `&&` | → |\n| 12 | `\|\|` | → |\n| 13 | `? :` | ← |\n| 14 | `=` `+=` `-=` … | ← |\n| 15 | `,` | → |\n\n`10 - 4 - 3` is `(10 - 4) - 3` = 3 (left to right). `a = b = 0` is `a = (b = 0)` (right to left). Nobody remembers the whole table: when in doubt, use parentheses.',
        code: code(String.raw`
int main(void)
{
    put_nbr(10 - 4 - 3);      put_char('\n');
    put_nbr(2 + 3 * 4 % 5);   put_char('\n');
    put_nbr(1 + 2 == 3);      put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is `2 + 3 * 4 % 5`?', o: ['4', '2', '0', '14'], a: 0, why: '`*` and `%` are on the same level, left to right: 3 × 4 = 12, 12 % 5 = 2, then 2 + 2 = 4.' } },
      { t: 'Comparisons give 0 or 1',
        b: '`==` equal · `!=` not equal · `<` `>` `<=` `>=`\n\nIn C a comparison is a **number**: 1 means true, 0 means false. And any number that isn’t 0 counts as true.\n\nNever mix them up: `=` stores, `==` compares.',
        code: code(String.raw`
int main() {
    put_str("5 > 3  is "); put_nbr(5 > 3); put_char('\n');
    put_str("5 == 3 is "); put_nbr(5 == 3); put_char('\n');
    put_str("4 != 4 is "); put_nbr(4 != 4); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is `4 != 4`?', o: ['1', '0', '4', 'true'], a: 1, why: '“4 is not equal to 4” is false, and false is 0.' } },
      { t: 'Logic: && || !',
        b: '- `a && b` — **AND**: true only if both are true\n- `a || b` — **OR**: true if at least one is true\n- `!a` — **NOT**: flips true and false\n\nThey let one condition check several things: `battery > 20 && awake`.',
        code: code(String.raw`
int main() {
    int battery = 50, awake = 1;
    put_str("can play: "); put_nbr(battery > 20 && awake); put_char('\n');
    put_str("needs help: "); put_nbr(battery < 10 || !awake); put_char('\n');
    put_str("(1 && 0) || 1 = "); put_nbr((1 && 0) || 1); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is `(1 && 0) || 1`?', o: ['0', '1', '2', 'Error'], a: 1, why: '`1 && 0` is 0. Then `0 || 1` is 1.' } },
      { t: 'Short-circuit: && and || stop early',
        b: '`&&` stops as soon as the left side is false (the answer is already 0). `||` stops as soon as the left side is true. The right side is then **never run**.\n\nThat’s a feature: `if (b != 0 && a / b > 2)` never divides by zero. And it’s also why `&&` and `||` are **sequence points**: everything on the left is finished before the right starts.',
        code: code(String.raw`
int main(void)
{
    int a = 10;
    int b = 0;

    if (b != 0 && a / b > 2)       // a / b is never calculated
        put_str("big\n");
    put_str("no crash\n");
    return (0);
}
`) },
      { t: 'The ternary operator ? :',
        b: '`condition ? a : b` is an **expression**: its value is a if the condition is true, otherwise b. A tiny if/else that gives a value:\n\n`int max = (x > y) ? x : y;`\n\nUseful for small choices; for anything longer, a real if is clearer (and many style guides forbid nested ternaries).',
        code: code(String.raw`
int main(void)
{
    int battery = 15;

    face.mood = (battery < 20) ? MOOD_SLEEP : MOOD_HAPPY;
    put_nbr(battery > 50 ? 1 : 0); put_char('\n');
    return (0);
}
`) }
    ],
    remember: [
      '`+ - * /` and `%` (remainder). `n % 2 == 0` means n is even.',
      '`* / %` before `+ -`. Use `( )` to be clear.',
      '`x += 5` is `x = x + 5` (operator **before** `=`). `++x` adds first then gives the new value; `x++` gives the old value then adds.',
      'Never change a variable and use it again in the same statement (`i = i++`): undefined behaviour.',
      'Precedence: unary → `* / %` → `+ -` → shifts → comparisons → `&&` → `||` → `?:` → `=`. When in doubt: parentheses.',
      'Comparisons `== != < > <= >=` give 1 (true) or 0 (false). Any non-zero number is true.',
      '`&&` AND · `||` OR · `!` NOT.'
    ],
    practice: {
      intro: 'Make ShifraBot a calculator.',
      starter: code(String.raw`
// Practice 5 · Operators
int main() {
    int a = 17, b = 5;
    // Step 1: print a + b, a - b and a * b on one line, separated by spaces

    // Step 2: put_str("div "); put_nbr(a / b); put_str(" rem "); put_nbr(a % b); put_char('\n');

    // Step 3: is a even?  put_str("even "); put_nbr(...); put_char('\n');

    // Step 4: ShifraBot looks right (80) only if a > b AND b > 0, otherwise 0:
    //         face.look_x = (a > b && b > 0) * 80;

    // Step 5: int n = 5;  int m = n++ * 2;   then print n, a space, m
    return 0;
}
`),
      solution: code(String.raw`
int main() {
    int a = 17, b = 5;
    put_nbr(a + b); put_char(' '); put_nbr(a - b); put_char(' '); put_nbr(a * b); put_char('\n');
    put_str("div "); put_nbr(a / b); put_str(" rem "); put_nbr(a % b); put_char('\n');
    put_str("even "); put_nbr(a % 2 == 0); put_char('\n');
    face.look_x = (a > b && b > 0) * 80;
    int n = 5;
    int m = n++ * 2;
    put_nbr(n); put_char(' '); put_nbr(m); put_char('\n');
    return 0;
}
`),
      steps: [
        { short: '+ - *', text: 'Print `a + b`, `a - b` and `a * b` on one line, separated by spaces.', hint: '`put_nbr(a + b); put_char(\' \'); …` and `put_char(\'\\n\')` at the end.',
          check: function (r) { return /\b22 12 85\b/.test(r.out) || 'The Output should show 22 12 85.'; } },
        { short: '/ %', text: 'Print the division and the remainder: `div 3 rem 2`.', hint: 'Remove the `//` of step 2.',
          check: function (r) { return /div 3 rem 2/.test(r.out) || 'The Output should show div 3 rem 2.'; } },
        { short: 'Even?', text: 'Print whether `a` is even, using `%`.', hint: '`put_str("even "); put_nbr(a % 2 == 0); put_char(\'\\n\');`',
          check: function (r) { return (/even 0\b/.test(r.out) && /%\s*2/.test(r.code)) || 'The Output should show even 0, calculated with a % 2.'; } },
        { short: '&&', text: 'Make ShifraBot look right (80) only if `a > b` **and** `b > 0`.', hint: 'A comparison is 1 or 0, so `(a > b && b > 0) * 80` is 80 or 0.',
          check: function (r, H) { return (H.last(r).look_x === 80 && /&&/.test(r.code)) || 'look_x should be 80, calculated with &&.'; } },
        { short: 'n++', text: '`int n = 5; int m = n++ * 2;` — then print n, a space and m. Predict first!', hint: 'm gets the **old** n (5 × 2), and n becomes 6 afterwards.',
          check: function (r) { return (/(^|\n)6 10\n/.test(r.out) && /n\+\+/.test(r.code)) || 'The Output should end with a line 6 10 — from n++ * 2.'; } }
      ]
    },
    mission: null
  },

  // ================= casts =================
  {
    id: 'casts', title: 'Conversions & Casts', topic: 'Type conversions', icon: '⇄',
    learn: [
      { t: 'When types meet, C converts',
        b: 'Every value has a type. When values of different types meet, C **converts** one of them — silently, by fixed rules. Three places:\n\n1. **Assignment** — the value is converted to the type of the variable: `uint8_t b = 300;`\n2. **Arithmetic** — both sides get a common type before `+ - * / <` …: `7 / 2.0`\n3. **Function calls** — each value is converted to the parameter’s type: `put_nbr(3.9)`\n\nMost bugs with numbers in C come from conversions nobody noticed. This unit makes them visible.' },
      { t: 'Assignment: squeezing into a smaller box', warn: true, trace: true,
        b: 'A value stored in a smaller type keeps only what fits:\n\n- **integer → smaller integer**: only the lowest bytes survive. `300` is `0x012C`; a `uint8_t` keeps `0x2C` = 44. (Mathematically: 300 mod 256.)\n- **negative → unsigned**: `-1` is all 1-bits, so a `uint8_t` reads 255.\n- **float → integer**: the decimals are **cut off**, towards 0. `3.99` → 3, `-3.99` → −3. Not rounded!\n\nShifraBot prints a blue note when a value changes like this. Real compilers usually stay quiet.',
        code: code(String.raw`
#include <stdint.h>

int main(void)
{
    uint8_t a = 300;
    uint8_t b = -1;
    int     c = 3.99;
    int     d = -3.99;

    put_nbr(a); put_char(' '); put_nbr(b); put_char(' ');
    put_nbr(c); put_char(' '); put_nbr(d); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is printed?', o: ['44 255 3 -3', '300 -1 4 -4', '255 0 3 -4', '44 255 4 -4'], a: 0,
          why: '300 keeps its low byte (44), −1 becomes 255, and floats are cut towards zero: 3 and −3.' } },
      { t: 'Arithmetic: everything small becomes int', trace: true,
        b: 'Before calculating, C **promotes** every type smaller than `int` (`char`, `short`, `uint8_t`, `bool`…) to `int`. So the maths itself never overflows a char:\n\n`char a = 100, b = 100;` → `a + b` is the int **200**.\n\nThe overflow only happens when you store the result back into a small box: `char c = a + b;` → 200 doesn’t fit in a signed char (−128…127) → −56.',
        code: code(String.raw`
int main(void)
{
    char a = 100;
    char b = 100;
    int  sum = a + b;
    char c = a + b;

    put_nbr(sum); put_char(' '); put_nbr(c); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is c?', o: ['200', '-56', '127', '0'], a: 1, why: 'a + b is computed as int (200). Stored in a char, it wraps: 200 − 256 = −56.' } },
      { t: 'Mixing types: the “bigger” type wins',
        b: 'When two different types meet in `+ - * / %` or a comparison, the **usual arithmetic conversions** pick one common type:\n\n1. If one side is `double` (or `float`) → the other becomes that floating type.\n2. Otherwise both are integers (after promotion); if one is **unsigned**, the other becomes unsigned too.\n\nRule 2 is the famous trap: `-1 < 1u` is **false**! −1 converted to unsigned is 4 294 967 295. Never compare signed and unsigned values.',
        code: code(String.raw`
int main(void)
{
    int      a = 7;
    unsigned u = 1;

    put_nbr(a / 2);       put_char(' ');   // int / int
    put_nbr(a / 2.0 * 2); put_char(' ');   // double: 3.5 * 2 = 7.0 → 7
    put_nbr(-1 < u);      put_char('\n');  // the trap
    return (0);
}
`),
        predict: { q: 'What does `-1 < u` give (u is unsigned 1)?', o: ['1', '0', 'A compile error', '-1'], a: 1,
          why: '−1 is converted to unsigned (4 294 967 295), which is not smaller than 1.' } },
      { t: 'Explicit casts: (type)value',
        b: 'A **cast** asks for a conversion yourself: write the type in parentheses before a value.\n\n`(float)a / b` — a becomes float **before** the division, so the division is a float division.\n\nCareful where you put it. A cast binds tighter than `* /`, so:\n\n- `(float)a / b` → `((float)a) / b` → 3.5\n- `(float)(a / b)` → the int division happens first → 3.0\n\nUse casts to say “I know, and I mean it”: `(int)x`, `(char)n`, `(unsigned char)c`, and later with pointers: `(uint8_t *)&face`.',
        trace: true,
        code: code(String.raw`
int main(void)
{
    int   a = 7;
    int   b = 2;
    float good = (float)a / b;
    float bad  = (float)(a / b);

    face.look_x = good * 10;     // 35
    face.look_y = bad * 10;      // 30
    return (0);
}
`),
        predict: { q: 'What is `(float)(7 / 2)`?', o: ['3.5', '3.0', '4.0', '7.0'], a: 1, why: 'Inside the parentheses 7 / 2 is an int division (3). The cast comes too late.' } },
      { t: 'char ↔ digit, char ↔ int',
        b: 'Characters are small ints, so conversions between them are just arithmetic:\n\n| From | To | How |\n|---|---|---|\n| digit 7 | char `\'7\'` | `7 + \'0\'` |\n| char `\'7\'` | digit 7 | `\'7\' - \'0\'` |\n| `\'a\'` | `\'A\'` | `c - 32` (or `c - \'a\' + \'A\'`) |\n| a char | its code | just use it: `put_nbr(\'A\')` → 65 |\n\nThis is how text becomes numbers (`ft_atoi`) and numbers become text (`ft_putnbr`).',
        code: code(String.raw`
int main(void)
{
    char *text = "1234";
    int  n = 0;
    int  i = 0;

    while (text[i])
    {
        n = n * 10 + (text[i] - '0');
        i++;
    }
    put_nbr(n + 1); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is printed?', o: ['12341', '1235', '1234', '5'], a: 1, why: 'The loop turns the characters into the number 1234. Plus 1 is 1235 — real maths, not text.' } },
      { t: 'What a cast can’t do',
        b: '- It doesn’t **round**: `(int)2.9` is 2. To round a positive x: `(int)(x + 0.5)`.\n- It doesn’t **check**: `(uint8_t)1000` silently gives 232.\n- It can’t **undo** an overflow that already happened: `(float)(a / b)` — too late.\n- It doesn’t change the variable: `(float)a` makes a new float value; `a` stays an int.\n\nA cast tells the compiler “trust me”. Make sure you deserve it.',
        code: code(String.raw`
int main(void)
{
    float x = 2.9;

    put_nbr((int)x);         put_char(' ');
    put_nbr((int)(x + 0.5)); put_char(' ');
    put_nbr((uint8_t)1000);  put_char('\n');
    return (0);
}
`) }
    ],
    remember: [
      'C converts silently in **assignments**, **arithmetic** and **function calls**.',
      'Into a smaller integer: only the low bytes survive (300 → 44 in uint8_t). Float → int: decimals **cut** towards 0.',
      'Types smaller than int are **promoted** to int before any maths.',
      'Mixed types: double wins; signed + unsigned → unsigned (`-1 < 1u` is false!).',
      'Cast: `(type)value`. `(float)a / b` ≠ `(float)(a / b)`. Digits: `c - \'0\'` and `d + \'0\'`.'
    ],
    practice: {
      intro: 'Find and fix conversion bugs — then use conversions on purpose.',
      starter: code(String.raw`
// Practice · Conversions & casts
#include <stdint.h>

int main(void)
{
    int   total = 7 + 8;
    float avg = total / 2;           // Step 1: should be 7.5 — fix it with a cast
    face.eye_open = avg * 10;        //         (eye_open must become 75)

    // Step 2: print the character '7' using the int 7 and ft-style maths:  put_char(7 + '0');

    // Step 3: char *s = "42";  turn it into the int 42 with  - '0'  and print 42 + 1

    // Step 4: int big = 300;  uint8_t b = big;  print b — predict first!
    return (0);
}
`),
      solution: code(String.raw`
#include <stdint.h>

int main(void)
{
    int   total = 7 + 8;
    float avg = (float)total / 2;
    face.eye_open = avg * 10;
    put_char(7 + '0');
    put_char('\n');
    char *s = "42";
    int n = (s[0] - '0') * 10 + (s[1] - '0');
    put_nbr(n + 1);
    put_char('\n');
    int big = 300;
    uint8_t b = big;
    put_nbr(b);
    put_char('\n');
    return (0);
}
`),
      steps: [
        { short: 'Average', text: 'The average of 7 and 8 is 7.5, but `avg` gets 7.0. Fix it with a **cast**, so `eye_open` becomes 75.', hint: '`float avg = (float)total / 2;` (or divide by 2.0).',
          check: function (r, H) { return H.last(r).eye_open === 75 || 'eye_open is ' + H.last(r).eye_open + ', it should be 75.'; } },
        { short: 'Digit → char', text: 'Print the character `7` from the **int** 7, then a new line.', hint: '`put_char(7 + \'0\');`',
          check: function (r) { return (/^7\n/m.test(r.out) && /\+\s*'0'|'0'\s*\+/.test(r.src)) || 'Print 7 with put_char(7 + \'0\').'; } },
        { short: 'Text → int', text: '`char *s = "42";` — build the **int** 42 from its two characters, and print `42 + 1`.', hint: '`int n = (s[0] - \'0\') * 10 + (s[1] - \'0\');`',
          check: function (r) { return (/(^|\n)43\n/.test(r.out) && /-\s*'0'/.test(r.src)) || 'The Output should show 43, calculated from the characters with - \'0\'.'; } },
        { short: 'Wrap', text: '`int big = 300; uint8_t b = big;` — print b. Predict before you run!', hint: '300 − 256.',
          check: function (r) { return /(^|\n)44\n/.test(r.out) || 'The Output should show 44.'; } }
      ]
    },
    mission: null
  },

  // ================= 6 =================
  {
    id: 'decide', title: 'Decisions', topic: 'if / else · switch', icon: '⑂',
    learn: [
      { t: 'if: only when it’s true',
        b: '`if (condition) { … }` runs the block **only if** the condition is true (not 0). Otherwise it jumps over it.\n\nThen change `temp` to 35 and run again.',
        code: code(String.raw`
int main() {
    int temp = 15;
    if (temp > 30) {
        face.mood = MOOD_ANNOYED;
        put_str("too hot!\n");
    }
    put_str("done\n");
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['too hot!  and  done', 'done', 'too hot!', 'Nothing'], a: 1,
          why: '15 > 30 is false, so the block is skipped. `done` is outside the if, so it always runs.' } },
      { t: 'else: the other path',
        b: '`else` runs when the condition is false. With if / else, **exactly one** of the two blocks runs. Never both, never none.',
        code: code(String.raw`
#include <string.h>

int main() {
    int temp = 18;
    if (temp > 30) {
        strcpy(face.message, "Too hot!");
    } else {
        strcpy(face.message, "Nice!");
        face.mood = MOOD_HAPPY;
    }
    return 0;
}
`) },
      { t: 'else if: a chain of questions',
        b: 'C asks the questions **in order** and takes the **first** true one. Everything after it is skipped.\n\nSo the order matters: put the most special case first.',
        code: code(String.raw`
int main() {
    int temp = 20;
    if (temp > 30) {
        put_str("hot\n");
    } else if (temp > 15) {
        put_str("warm\n");
    } else if (temp > 0) {
        put_str("cold\n");
    } else {
        put_str("frozen\n");
    }
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['hot', 'warm', 'warm and cold', 'cold'], a: 1,
          why: '20 > 30 false → 20 > 15 true → print warm, and skip the rest. `temp > 0` is also true, but it’s never asked.' } },
      { t: 'Combining and nesting',
        b: 'Use `&&` and `||` to check several things at once. You can also put an if inside another if (**nesting**).\n\nIndent the inner block so your eyes can see the structure.',
        code: code(String.raw`
#include <string.h>

int main() {
    int battery = 15, charging = 1;
    if (battery < 20 && !charging) {
        face.mood = MOOD_SLEEP;
    } else if (battery < 20) {
        if (charging) {
            strcpy(face.message, "Charging...");
        }
    }
    return 0;
}
`) },
      { t: 'switch: pick from exact values',
        b: '`switch` jumps to the `case` that matches the value exactly. `break` leaves the switch. `default` catches everything else.\n\n**Watch out:** without `break`, C keeps running into the next case (*fall-through*).',
        code: code(String.raw`
int main() {
    int mood = MOOD_ANNOYED;
    switch (mood) {
        case MOOD_HAPPY:
            put_str("happy\n");
            break;
        case MOOD_ANNOYED:
            put_str("annoyed\n");
        case MOOD_SLEEP:
            put_str("sleep\n");
            break;
        default:
            put_str("something else\n");
    }
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['annoyed', 'annoyed  and  sleep', 'annoyed, sleep, something else', 'something else'], a: 1,
          why: 'case MOOD_ANNOYED has no `break`, so C falls through into case MOOD_SLEEP, prints sleep, and stops at its break.' } }
    ],
    remember: [
      '`if (cond) { … }` runs only if cond is true (not 0).',
      'if / else: exactly one block runs. else if: the **first** true condition wins.',
      'Combine with `&&` `||` `!`. Indent nested ifs.',
      '`switch (x) { case 1: …; break; default: … }` — don’t forget `break`!'
    ],
    practice: {
      intro: 'Give ShifraBot a thermometer. `read_temp()` reads the **Temperature** slider.',
      sensors: { temp: { label: 'Temperature', min: -10, max: 45, value: 22, unit: '°C', fn: 'read_temp()' } },
      starter: code(String.raw`
// Practice 6 · Decisions
int main() {
    int temp = read_temp();      // drag the Temperature slider, then Run
    put_str("temp = "); put_nbr(temp); put_char('\n');

    // Step 1: if temp > 30  ->  MOOD_ANNOYED and the message "Too hot!"

    // Step 2: else if temp < 10  ->  MOOD_SLEEP and "Brrr..."

    // Step 3: else  ->  MOOD_HAPPY and "Nice!"

    // Step 4: a switch on face.mood that prints "annoyed", "sleep" or "happy"
    return 0;
}
`),
      solution: code(String.raw`
#include <string.h>

int main() {
    int temp = read_temp();
    put_str("temp = "); put_nbr(temp); put_char('\n');
    if (temp > 30) {
        face.mood = MOOD_ANNOYED;
        strcpy(face.message, "Too hot!");
    } else if (temp < 10) {
        face.mood = MOOD_SLEEP;
        strcpy(face.message, "Brrr...");
    } else {
        face.mood = MOOD_HAPPY;
        strcpy(face.message, "Nice!");
    }
    switch (face.mood) {
        case MOOD_ANNOYED: put_str("annoyed\n"); break;
        case MOOD_SLEEP: put_str("sleep\n"); break;
        case MOOD_HAPPY: put_str("happy\n"); break;
    }
    return 0;
}
`),
      steps: [
        { short: 'Hot', text: 'If `temp > 30`: annoyed, with the message `Too hot!`. I’ll test it at 35 °C and 25 °C.', hint: '`if (temp > 30) { face.mood = MOOD_ANNOYED; strcpy(face.message, "Too hot!"); }`',
          check: function (r) {
            var hot = X.lastOf(X.run(r, { temp: 35 })), ok = X.lastOf(X.run(r, { temp: 25 }));
            if (hot.mood !== 2 || hot.message !== 'Too hot!') return 'At 35 °C: mood should be annoyed and the message "Too hot!".';
            return ok.mood !== 2 || 'At 25 °C ShifraBot shouldn’t be annoyed.';
          } },
        { short: 'Cold', text: 'Else if `temp < 10`: sleep, with `Brrr...`. Tested at 5 °C.', hint: 'After the closing `}` of the if: `else if (temp < 10) { … }`',
          check: function (r) { var f = X.lastOf(X.run(r, { temp: 5 })); return (f.mood === 4 && f.message === 'Brrr...') || 'At 5 °C: mood should be sleep and the message "Brrr...".'; } },
        { short: 'Nice', text: 'Else: happy, with `Nice!`. Tested at 20 °C, and also at exactly 10 and 30.', hint: 'The last block has no condition: `else { … }`',
          check: function (r) {
            var bad = [20, 10, 30].filter(function (t) { var f = X.lastOf(X.run(r, { temp: t })); return f.mood !== 1 || f.message !== 'Nice!'; });
            return !bad.length || 'At ' + bad[0] + ' °C ShifraBot should be happy and say "Nice!".';
          } },
        { short: 'switch', text: 'Add a `switch (face.mood)` that prints `annoyed`, `sleep` or `happy`.', hint: '`case MOOD_ANNOYED: put_str("annoyed\\n"); break;` — and the same for the other two.',
          check: function (r) {
            if (!/\bswitch\s*\(/.test(r.code)) return 'Use a switch.';
            var w = [[35, 'annoyed'], [5, 'sleep'], [20, 'happy']].filter(function (c) { var o = X.run(r, { temp: c[0] }).out; return !new RegExp('^' + c[1] + '$', 'm').test(o) || /^(annoyed|sleep|happy)$/m.test(o.replace(new RegExp('^' + c[1] + '$', 'm'), '')); });
            return !w.length || 'At ' + w[0][0] + ' °C the Output should print only: ' + w[0][1] + ' (check your breaks).';
          } }
      ]
    },
    mission: 'battery'
  },

  // ================= 7 =================
  {
    id: 'for', title: 'Loops: for', topic: 'Loops: for', icon: '↻',
    learn: [
      { t: 'Why loops?',
        b: 'Computers are great at doing the same thing again and again. Instead of copying a line 100 times, you write it once and **loop** it.\n\nThe five put_nbr lines below do the same as a 3-line loop. Which would you rather write for 1000?',
        code: code(String.raw`
int main() {
    put_str("blink\n");
    put_str("blink\n");
    put_str("blink\n");
    put_str("blink\n");
    put_str("blink\n");
    for (int i = 0; i < 5; i++) {
        put_str("loop blink\n");
    }
    return 0;
}
`) },
      { t: 'The three parts of for',
        b: '`for (start; condition; step) { body }`\n1. **start** runs once: `int i = 0`\n2. **condition** is checked **before** each turn: `i < 5`\n3. **body** runs\n4. **step** runs after each turn: `i++` — then back to 2\n\nPress **Step (F10)** in the editor to watch every part light up.',
        code: code(String.raw`
int main() {
    for (int i = 0; i < 5; i++) {
        put_str("i = "); put_nbr(i); put_char('\n');
    }
    return 0;
}
`),
        predict: { q: 'What is the last line printed?', o: ['i = 5', 'i = 4', 'i = 6', 'i = 0'], a: 1,
          why: 'When i becomes 5, `i < 5` is false and the loop stops before printing. So the last one is 4.' } },
      { t: 'Counting any way you like',
        b: 'Start anywhere, stop anywhere, step by any amount — even backwards.\n\n`for (int n = 10; n > 0; n -= 3)` counts 10, 7, 4, 1.',
        code: code(String.raw`
int main() {
    for (int n = 10; n > 0; n -= 3) {
        put_nbr(n); put_char(' ');
    }
    put_char('\n');
    for (int x = 0; x <= 100; x += 25) {
        put_nbr(x); put_char(' ');
    }
    put_char('\n');
    return 0;
}
`),
        predict: { q: 'How many numbers does the first loop print?', o: ['3', '4', '10', '0'], a: 1, why: '10, 7, 4, 1 — then n would be −2, and −2 > 0 is false.' } },
      { t: 'Off by one',
        b: 'The most common loop bug: one turn too many, or one too few.\n\n`i < 5` → 0,1,2,3,4 (five turns)\n`i <= 5` → 0,1,2,3,4,5 (six turns)\n\nAsk yourself: *what is the first value, what is the last value?*',
        code: code(String.raw`
int main() {
    int count = 0;
    for (int i = 1; i <= 10; i++) {
        count++;
    }
    put_str("count = "); put_nbr(count); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is count?', o: ['9', '10', '11', '1'], a: 1, why: 'i goes 1, 2, … 10: ten turns.' } },
      { t: 'Loops move the robot',
        b: 'With `sleep_ms` inside the loop you can **see** every turn. Without it, the loop finishes in microseconds and you only see the end.',
        code: code(String.raw`
#include <string.h>

int main() {
    for (int i = 0; i < 3; i++) {
        face.eye_open = 0;
        sleep_ms(200);
        face.eye_open = 100;
        sleep_ms(300);
    }
    strcpy(face.message, "3 blinks!");
    return 0;
}
`) }
    ],
    remember: [
      '`for (int i = 0; i < N; i++) { … }` runs N times: i = 0 … N−1.',
      'start once → check condition → body → step → check again …',
      'Count any way: `i += 2`, `n--`, `x -= 3`.',
      'Off-by-one: `<` vs `<=`. Check the first and the last value.',
      'Put `sleep_ms` in the loop to see the robot move.'
    ],
    practice: {
      intro: 'Animate ShifraBot with loops.',
      starter: code(String.raw`
// Practice 7 · for loops
int main() {
    // Step 1: print 1 2 3 4 5 with a for loop:  put_nbr(i); put_char(' ');

    // Step 2: blink 3 times: eye_open 0, sleep_ms(200), eye_open 100, sleep_ms(200)

    // Step 3: count down 3, 2, 1 on the face — a digit is a char: '0' + n
    //         face.message[0] = '0' + n;  face.message[1] = '\0';  sleep_ms(500);

    // Step 4: open the eyes slowly: eye_open = 0, 20, 40, 60, 80, 100 (sleep_ms(100) each)
    return 0;
}
`),
      solution: code(String.raw`
int main() {
    for (int i = 1; i <= 5; i++) { put_nbr(i); put_char(' '); }
    put_char('\n');
    for (int i = 0; i < 3; i++) {
        face.eye_open = 0; sleep_ms(200);
        face.eye_open = 100; sleep_ms(200);
    }
    for (int n = 3; n >= 1; n--) {
        face.message[0] = '0' + n;
        face.message[1] = '\0';
        sleep_ms(500);
    }
    for (int e = 0; e <= 100; e += 20) {
        face.eye_open = e;
        sleep_ms(100);
    }
    return 0;
}
`),
      steps: [
        { short: '1 to 5', text: 'Print `1 2 3 4 5` with a for loop.', hint: '`for (int i = 1; i <= 5; i++) { put_nbr(i); put_char(\' \'); }`',
          check: function (r) {
            if (!/\bfor\s*\(/.test(r.code)) return 'Use a for loop.';
            return /(^|\D)1 2 3 4 5( |$)(?!6)/m.test(r.out) || 'The Output should show 1 2 3 4 5 (and not 6).';
          } },
        { short: '3 blinks', text: 'Blink exactly 3 times: `eye_open` 0, wait, 100, wait.', hint: 'A loop with `i < 3` and four lines inside.',
          check: function (r) {
            var n = 0; r.frames.forEach(function (x, i) { if (i && x.f.eye_open === 100 && r.frames[i - 1].f.eye_open === 0) n++; });
            return n === 3 || 'I counted ' + n + ' blink' + (n === 1 ? '' : 's') + ', not 3.';
          } },
        { short: '3 2 1', text: 'Count down 3, 2, 1 on ShifraBot’s face, half a second each.', hint: '`for (int n = 3; n >= 1; n--) { face.message[0] = \'0\' + n; face.message[1] = \'\\0\'; sleep_ms(500); }` — \'0\' + 3 is \'3\'.',
          check: function (r, H) { return H.seq(r, ['3', '2', '1'].map(function (m) { return function (f) { return f.message === m; }; })).ok || 'The message should show 3, then 2, then 1.'; } },
        { short: 'Open slowly', text: 'Open the eyes slowly: 0, 20, 40, 60, 80, 100.', hint: '`for (int e = 0; e <= 100; e += 20) { face.eye_open = e; sleep_ms(100); }`',
          check: function (r, H) {
            var ok = H.seq(r, [0, 20, 40, 60, 80, 100].map(function (v) { return function (f) { return f.eye_open === v; }; })).ok;
            return (ok && H.last(r).eye_open === 100) || 'eye_open should go 0, 20, 40, 60, 80, 100.';
          } }
      ]
    },
    mission: 'radar'
  },

  // ================= 8 =================
  {
    id: 'while', title: 'Loops: while', topic: 'Loops: while', icon: '∞',
    learn: [
      { t: 'while: repeat as long as…',
        b: '`while (condition) { … }` checks the condition, runs the body, checks again… until the condition is false.\n\nA for loop is really a while loop with the counter built in.',
        code: code(String.raw`
int main() {
    int fuel = 3;
    while (fuel > 0) {
        put_str("vroom (fuel "); put_nbr(fuel); put_str(")\n");
        fuel--;
    }
    put_str("empty\n");
    return 0;
}
`) },
      { t: 'When you don’t know how many turns',
        b: 'Use `for` when you know the count. Use `while` when you only know **when to stop**.\n\nHow many times can you halve 100 before it’s 1 or less? You don’t need to know — the loop finds out.',
        code: code(String.raw`
int main() {
    int n = 100, steps = 0;
    while (n > 1) {
        n = n / 2;
        steps++;
    }
    put_str("steps = "); put_nbr(steps); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is steps?', o: ['5', '6', '7', '50'], a: 1, why: '100 → 50 → 25 → 12 → 6 → 3 → 1: six halvings.' } },
      { t: 'do … while: at least once',
        b: '`do { … } while (condition);` runs the body **first**, then checks. So it always runs at least once — even if the condition is false from the start.',
        code: code(String.raw`
int main() {
    int tries = 10;
    do {
        put_str("try "); put_nbr(tries); put_char('\n');
        tries++;
    } while (tries < 3);
    return 0;
}
`),
        predict: { q: 'How many lines are printed?', o: ['0', '1', '3', '10'], a: 1, why: 'The body runs once, then `10 < 3` is false and the loop ends.' } },
      { t: 'break and continue',
        b: '- `break` — leave the loop **now**\n- `continue` — skip the rest of this turn, go to the next one',
        code: code(String.raw`
int main() {
    for (int i = 1; i <= 10; i++) {
        if (i % 2 == 0) continue;    // skip even numbers
        if (i > 7) break;            // stop completely
        put_nbr(i); put_char(' ');
    }
    put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['1 3 5 7', '1 3 5 7 9', '2 4 6', '1 2 3 4 5 6 7'], a: 0, why: 'Even numbers are skipped. At i = 9, `i > 7` → break, so 9 is never printed.' } },
      { t: 'Loops that never end',
        b: '`while (1)` never stops by itself. That’s a bug in a calculator… but exactly right for a robot: wait for something, react, repeat. It’s called an **event loop**.\n\nShifraBot’s safety net: a loop that runs 3 seconds without `sleep_ms` or `wait_touch` gets paused.\n\nThe event loop below needs real touches — copy it into the editor to try it.',
        art: 'while (1) {\n    int t = wait_touch();     // wait for an event\n    if (t == TOUCH_EYE_LEFT) …   // react\n}                             // repeat forever' }
    ],
    remember: [
      '`while (cond) { … }` repeats while cond is true. Check first, then run.',
      'for = you know how many turns. while = you know when to stop.',
      '`do { … } while (cond);` always runs at least once.',
      '`break` leaves the loop. `continue` jumps to the next turn.',
      '`while (1)` + `wait_touch()` = an event loop, the heart of every robot.'
    ],
    practice: {
      intro: 'Simulate ShifraBot’s battery running down.',
      starter: code(String.raw`
// Practice 8 · while loops
int main() {
    int battery = 100;
    int turns = 0;

    // Step 1: while battery > 0: battery -= 10;  face.eye_open = battery;  sleep_ms(100);

    // Step 2: count the turns (turns++) and after the loop: put_str("turns = "); put_nbr(turns); put_char('\n');

    // Step 3: inside the loop: if battery reaches 30, write "LOW" on the face and break
    return 0;
}
`),
      solution: code(String.raw`
#include <string.h>

int main() {
    int battery = 100;
    int turns = 0;
    while (battery > 0) {
        battery -= 10;
        face.eye_open = battery;
        turns++;
        sleep_ms(100);
        if (battery == 30) {
            strcpy(face.message, "LOW");
            break;
        }
    }
    put_str("turns = "); put_nbr(turns); put_char('\n');
    return 0;
}
`),
      steps: [
        { short: 'Drain', text: 'While `battery > 0`: subtract 10, set `eye_open` to it, sleep 100 ms. The eyes should close step by step to 0.', hint: '`while (battery > 0) { battery -= 10; face.eye_open = battery; sleep_ms(100); }`',
          check: function (r, H) {
            if (!/\bwhile\s*\(/.test(r.code)) return 'Use a while loop.';
            return H.seq(r, [90, 80, 70, 60, 50].map(function (v) { return function (f) { return f.eye_open === v; }; })).ok || 'eye_open should go 90, 80, 70, … down to 0.';
          } },
        { short: 'Count', text: 'Count the turns and print `turns = …` after the loop (10, if the battery drains to 0).', hint: '`turns++;` inside the loop, the put_str/put_nbr after the closing `}`.',
          check: function (r) {
            var n = 0; r.frames.forEach(function (x, i) { if (i && x.f.eye_open === r.frames[i - 1].f.eye_open - 10) n++; });
            var m = /turns = (\d+)/.exec(r.out);
            return (m && +m[1] === n) || 'The Output should say turns = ' + n + ' (the number of times the loop ran).';
          } },
        { short: 'break', text: 'When the battery reaches 30: show `LOW` on the face and `break` out of the loop.', hint: '`if (battery == 30) { strcpy(face.message, "LOW"); break; }` — inside the loop, after the subtraction.',
          check: function (r, H) {
            var f = H.last(r);
            if (!/\bbreak\b/.test(r.code)) return 'Use break.';
            return (f.message === 'LOW' && f.eye_open === 30) || 'The loop should stop with eye_open 30 and the message LOW.';
          } }
      ]
    },
    mission: 'tickle'
  },

  // ================= 9 =================
  {
    id: 'func', title: 'Functions', topic: 'Functions', icon: 'ƒ',
    learn: [
      { t: 'Give a name to a job',
        b: 'A **function** is a named group of statements. Write it once, **call** it by name as often as you want.\n\nYour main becomes easy to read — like a story: `smile(); wait(); smile();`\n\n`void` means the function gives nothing back.',
        code: code(String.raw`
#include <string.h>

void smile() {
    face.mood = MOOD_HAPPY;
    strcpy(face.message, ":)");
}

void rest() {
    face.mood = MOOD_NEUTRAL;
    strcpy(face.message, "");
}

int main() {
    smile();
    sleep_ms(800);
    rest();
    sleep_ms(800);
    smile();
    return 0;
}
`) },
      { t: 'Parameters: input for a function',
        b: 'Values in the parentheses are **parameters**. When you call `look(-80)`, the parameter `x` starts as −80.\n\nThe same function can do many slightly different jobs.',
        code: code(String.raw`
void look(int x) {
    face.look_x = x;
    sleep_ms(400);
}

int main() {
    look(-80);
    look(80);
    look(0);
    return 0;
}
`) },
      { t: 'return: an answer back',
        b: 'A function can **return** a value. Its type is written before the name: `int square(int n)` takes an int and gives back an int.\n\n`return` ends the function immediately.',
        code: code(String.raw`
int square(int n) {
    return n * n;
}

int main() {
    put_nbr(square(3)); put_char('\n');
    put_nbr(square(square(2))); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is `square(square(2))`?', o: ['4', '8', '16', '2'], a: 2, why: 'Inside first: square(2) = 4. Then square(4) = 16.' } },
      { t: 'Local variables live inside', trace: true,
        b: 'A variable declared inside a function is **local**: it exists only while that call runs, and other functions can’t see it.\n\nA variable declared outside all functions is **global**: everyone can use it. Use globals rarely.\n\nParameters are copies: changing `n` inside doesn’t change the caller’s variable.',
        code: code(String.raw`
int calls = 0;                 // global

void grow(int n) {
    n = n + 100;               // changes only the copy
    calls++;
}

int main() {
    int size = 5;
    grow(size);
    grow(size);
    put_str("size = "); put_nbr(size); put_str(", calls = "); put_nbr(calls); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['size = 205, calls = 2', 'size = 5, calls = 2', 'size = 5, calls = 0', 'size = 105, calls = 1'], a: 1,
          why: '`grow` gets a copy of size, so size stays 5. `calls` is global, so both calls count.' } },
      { t: 'The call stack', trace: true,
        b: 'Every call gets its own **frame** on the **stack**: a piece of memory for its parameters and local variables. When the function returns, the frame is thrown away.\n\nA function can even call itself (**recursion**) — each call gets a new frame. Run this in the editor with Step (F10) and watch the Stack in the Memory tab.',
        code: code(String.raw`
void countdown(int n) {
    if (n == 0) {
        put_str("liftoff!\n");
        return;
    }
    put_nbr(n); put_char('\n');
    countdown(n - 1);
}

int main() {
    countdown(3);
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['3 2 1 liftoff!', 'liftoff! 1 2 3', '3 liftoff!', 'It never stops'], a: 0, why: 'countdown(3) prints 3 and calls countdown(2), … until n is 0.' } },
      { t: 'Your first ft_ function: ft_putchar', trace: true,
        b: 'Time to retire a training wheel. `put_char` is just a function around `write` — write it yourself:\n\n- `void` — it gives nothing back\n- `char c` — one parameter: a **copy** of the character you pass, living in the function’s own stack frame\n- `&c` — the address of that copy, so write can read its byte\n\nIn this course every function you write starts with `ft_`, so it never clashes with a library name (`putchar` already exists). From now on, use **your** `ft_putchar`.',
        code: code(String.raw`
#include <unistd.h>

void ft_putchar(char c)
{
    write(1, &c, 1);
}

int main(void)
{
    ft_putchar('4');
    ft_putchar('2');
    ft_putchar('\n');
    return (0);
}
`),
        predict: { q: 'How many times does write run?', o: ['1', '2', '3', '0'], a: 2, why: 'Each call of ft_putchar runs its body once: three calls, three writes of 1 byte.' } },
      { t: 'Declarations and libraries',
        b: 'A **prototype** like `int square(int n);` is a promise: “this function exists, here is its type”. The body can be written later, or in another file.\n\nHeader files like `stdio.h` are lists of prototypes. The bodies are in the C library — and the **linker** connects them (remember Unit 4).\n\nIn ShifraBot, `sleep_ms`, `strcpy` and the others are library functions too.' }
    ],
    remember: [
      '`type name(params) { … }` defines a function. Call it with `name(values);`',
      '`void` = returns nothing. `return value;` gives an answer back and ends the function.',
      'Parameters are **copies** of the values you pass.',
      'Local variables live only during the call. Globals live the whole program.',
      'Each call gets a frame on the **stack**. A prototype `int f(int);` is a promise.'
    ],
    practice: {
      intro: 'Build ShifraBot’s toolbox of functions.',
      starter: code(String.raw`
// Practice 9 · Functions

// Step 1: write  void happy()  that sets face.mood = MOOD_HAPPY

// Step 2: write  void look(int x)  that sets face.look_x = x

// Step 3: write  int clamp(int v)  that returns v limited to -100 .. 100

int main() {
    // call your functions here
    return 0;
}
`),
      solution: code(String.raw`
void happy() {
    face.mood = MOOD_HAPPY;
}
void look(int x) {
    face.look_x = x;
}
int clamp(int v) {
    if (v > 100) return 100;
    if (v < -100) return -100;
    return v;
}
int main() {
    happy();
    look(60);
    put_nbr(clamp(150)); put_char(' '); put_nbr(clamp(-300)); put_char(' '); put_nbr(clamp(42)); put_char('\n');
    look(clamp(150));
    return 0;
}
`),
      steps: [
        { short: 'happy()', text: 'Write `void happy()` that makes ShifraBot happy, and call it from main.', hint: '`void happy() { face.mood = MOOD_HAPPY; }` above main, and `happy();` inside main.',
          check: function (r, H) {
            if (!/\bvoid\s+happy\s*\(\s*(void)?\s*\)\s*\{/.test(r.code)) return 'Write the function: void happy() { … }';
            return H.last(r).mood === 1 || 'ShifraBot isn’t happy — did you call happy(); in main?';
          } },
        { short: 'look(x)', text: 'Write `void look(int x)` that sets `look_x`, and call `look(60);`', hint: '`void look(int x) { face.look_x = x; }`',
          check: function (r, H) {
            if (!/\bvoid\s+look\s*\(\s*int\s+\w+\s*\)/.test(r.code)) return 'Write: void look(int x) { … }';
            return H.find(r, function (f) { return f.look_x === 60; }) >= 0 || 'Call look(60);';
          } },
        { short: 'clamp()', text: 'Write `int clamp(int v)` that returns 100 if v > 100, −100 if v < −100, else v. Print `clamp(150)`, `clamp(-300)`, `clamp(42)` on one line.', hint: 'Three returns: `if (v > 100) return 100;` … and at the end `return v;`',
          check: function (r) {
            if (!/\bint\s+clamp\s*\(\s*int\s+\w+\s*\)/.test(r.code)) return 'Write: int clamp(int v) { … }';
            return /(^|\D)100 -100 42\b/.test(r.out) || 'The Output should show 100 -100 42.';
          } },
        { short: 'Together', text: 'Use them together: `look(clamp(150));` — a function result as another function’s input.', hint: 'One line in main.',
          check: function (r, H) { return (/\blook\s*\(\s*clamp\s*\(/.test(r.code) && H.last(r).look_x === 100) || 'Call look(clamp(150)); — look_x should end at 100.'; } }
      ]
    },
    mission: null
  },

  // ================= 10 =================
  {
    id: 'arrays', title: 'Arrays', topic: 'Arrays', icon: '▤',
    learn: [
      { t: 'Many values, one name',
        b: 'An **array** is a row of boxes of the same type, **side by side** in memory.\n\n`int steps[4] = {10, 20, 30, 40};` makes 4 ints = 16 bytes in a row. Open the Memory tab after running to see them.',
        art: 'steps:  [ 10 ][ 20 ][ 30 ][ 40 ]\nindex:     0     1     2     3',
        code: code(String.raw`
int steps[4] = {10, 20, 30, 40};

int main() {
    put_str("first "); put_nbr(steps[0]); put_str(", last "); put_nbr(steps[3]); put_char('\n');
    steps[1] = 99;
    put_str("now steps[1] = "); put_nbr(steps[1]); put_char('\n');
    return 0;
}
`) },
      { t: 'Counting starts at 0',
        b: '`a[i]` means: start at `a`, skip `i` boxes. The first box skips nothing, so it’s `a[0]`.\n\nAn array of N elements has indexes **0 to N−1**.',
        code: code(String.raw`
int main() {
    int a[4] = {10, 20, 30, 40};
    put_nbr(a[2]); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is `a[2]`?', o: ['20', '30', '40', '2'], a: 1, why: 'a[0] = 10, a[1] = 20, a[2] = 30.' } },
      { t: 'See it: an index is an address', viz: 'array',
        b: 'The computer never stores “a[2]”. It calculates an **address**: start of the array + index × size of one element.\n\nPress − and + to move the index. Go past 4 and see where you land. Then play the loop.' },
      { t: 'Arrays + loops = power', trace: true,
        b: 'A loop variable makes a perfect index. One loop can visit every element, however many there are.',
        code: code(String.raw`
int main() {
    int scores[5] = {3, 7, 2, 8, 5};
    int sum = 0;
    for (int i = 0; i < 5; i++) {
        sum += scores[i];
    }
    put_str("sum = "); put_nbr(sum); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is sum?', o: ['5', '25', '8', '24'], a: 1, why: '3 + 7 + 2 + 8 + 5 = 25.' } },
      { t: 'Out of bounds: C won’t stop you', trace: true,
        b: 'C **does not check** indexes. `a[3]` on a 3-element array simply reads the bytes after the array — whatever lives there.\n\nHere `b` sits right after `a` in memory, so `a[3]` is really `b[0]`. In bigger programs this causes the strangest bugs (and security holes — Unit 25).',
        code: code(String.raw`
int a[3] = {1, 2, 3};
int b[3] = {77, 88, 99};

int main() {
    put_str("a[3] = "); put_nbr(a[3]); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What does `a[3]` print?', o: ['0', '3', '77', 'A compile error'], a: 2, why: 'a[3] is one box past the end of a, which is where b[0] lives.' } },
      { t: 'Passing an array to a function',
        b: 'An array is never copied into a function. C passes **the address of its first element** instead — that’s why the parameter is written `int *tab` (a pointer, Unit 20). Inside, you still use `tab[i]`.\n\nThe function receives only an address, so it **can’t know the length**. You must pass the size as a second parameter — every exercise prototype does: `void ft_rev_int_tab(int *tab, int size)`.\n\nAnd because tab is the real array (not a copy), changes made inside are seen by the caller.',
        trace: true,
        code: code(String.raw`
void double_all(int *tab, int size)
{
    int i = 0;
    while (i < size)
    {
        tab[i] = tab[i] * 2;
        i++;
    }
}

int main(void)
{
    int nums[4] = {1, 2, 3, 4};

    double_all(nums, 4);
    put_nbr(nums[0]); put_nbr(nums[3]); put_char('\n');
    put_nbr((int)sizeof(nums)); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is the first line?', o: ['14', '28', '12', '24'], a: 1, why: 'The function changed the caller’s array: nums[0] is 2 and nums[3] is 8 → "28".' } },
      { t: 'How long is an array?',
        b: '`sizeof(array)` is its size in **bytes**. Divide by the size of one element to get the count:\n\n`sizeof(a) / sizeof(a[0])`\n\nThis way you never type the length twice.',
        code: code(String.raw`
int main() {
    int a[] = {5, 6, 7, 8, 9, 10};     // C counts them for you
    int n = sizeof(a) / sizeof(a[0]);
    put_str("bytes = "); put_nbr((int)sizeof(a)); put_str(", count = "); put_nbr(n); put_char('\n');
    return 0;
}
`) }
    ],
    remember: [
      '`int a[4] = {…};` — 4 boxes side by side in memory.',
      'Indexes go from **0 to N−1**. `a[i]` = skip i boxes.',
      'Loop over arrays: `for (int i = 0; i < N; i++) … a[i] …`',
      'C doesn’t check indexes: `a[N]` reads the neighbour’s memory.',
      'Count = `sizeof(a) / sizeof(a[0])`.'
    ],
    practice: {
      intro: 'Make ShifraBot look around with an array of positions.',
      starter: code(String.raw`
// Practice 10 · Arrays
int main() {
    // Step 1: int looks[5] = {-80, -40, 0, 40, 80};
    //         put_nbr(looks[0]); put_char(' '); put_nbr(looks[4]); put_char('\n');

    // Step 2: loop over looks: face.look_x = looks[i]; sleep_ms(300);

    // Step 3: put_str("count = "); put_nbr((int)(sizeof(looks) / sizeof(looks[0]))); put_char('\n');

    // Step 4: add all values with a loop and print  sum = ...
    return 0;
}
`),
      solution: code(String.raw`
int main() {
    int looks[5] = {-80, -40, 0, 40, 80};
    put_nbr(looks[0]); put_char(' '); put_nbr(looks[4]); put_char('\n');
    for (int i = 0; i < 5; i++) {
        face.look_x = looks[i];
        sleep_ms(300);
    }
    put_str("count = "); put_nbr((int)(sizeof(looks) / sizeof(looks[0]))); put_char('\n');
    int sum = 0;
    for (int i = 0; i < 5; i++) sum += looks[i];
    put_str("sum = "); put_nbr(sum); put_char('\n');
    return 0;
}
`),
      steps: [
        { short: 'Make it', text: 'Make `int looks[5] = {-80, -40, 0, 40, 80};` and print the first and the last element.', hint: 'The last of 5 is `looks[4]`.',
          check: function (r) { return /-80 80\b/.test(r.out) || 'The Output should show -80 80.'; } },
        { short: 'Look around', text: 'Loop over `looks`: set `face.look_x = looks[i];` and sleep 300 ms each.', hint: '`for (int i = 0; i < 5; i++) { … }`',
          check: function (r, H) {
            if (!/\blooks\s*\[\s*[A-Za-z_]\w*\s*\]/.test(r.code)) return 'Read the array with a variable index: looks[i].';
            return H.seq(r, [-80, -40, 0, 40, 80].map(function (v) { return function (f) { return f.look_x === v; }; })).ok || 'look_x should go −80, −40, 0, 40, 80.';
          } },
        { short: 'Count', text: 'Print the number of elements with `sizeof`.', hint: 'Remove the `//` from the step 3 line.',
          check: function (r) { return (/count = 5\b/.test(r.out) && /sizeof/.test(r.code)) || 'The Output should say count = 5, using sizeof.'; } },
        { short: 'Sum', text: 'Add up all the values with a loop and print `sum = …`', hint: '`int sum = 0;` then `sum += looks[i];` in a loop.',
          check: function (r) { return (/sum = 0\b/.test(r.out) && /\+=|=\s*sum\s*\+/.test(r.code)) || 'The Output should say sum = 0 (the numbers cancel out!).'; } }
      ]
    },
    mission: 'dance'
  },

  // ================= 11 =================
  {
    id: 'strings', title: 'Strings', topic: 'Strings', icon: '❝',
    learn: [
      { t: 'Text is an array of char',
        b: 'C has no special “text” type. A **string** is an array of `char`, one letter per byte… plus one extra byte at the end: `\\0` (the number 0). It marks where the text stops.\n\n`char name[] = "ShifraBot";` takes **10** bytes.',
        art: '[S][h][i][f][r][a][B][o][t][\\0]\n 0  1  2  3  4  5  6  7  8  9',
        code: code(String.raw`
int main() {
    char name[] = "ShifraBot";
    put_str(name); put_str(" has "); put_nbr((int)sizeof(name)); put_str(" bytes\n");
    put_str("letter 0 is "); put_char(name[0]); put_char('\n');
    return 0;
}
`),
        predict: { q: 'What is `sizeof(name)`?', o: ['9', '10', '16', '1'], a: 1, why: '9 letters + 1 byte for the `\\0` at the end.' } },
      { t: 'The \\0 decides where text ends',
        b: '`put_str`, `strlen`, `strcpy`… all read letters until they find a `\\0`. Put a 0 in the middle, and the text is suddenly shorter.',
        code: code(String.raw`
#include <string.h>

int main() {
    char word[] = "ShifraBot";
    word[3] = 0;                 // a \0 in the middle
    put_str(word); put_char('\n');
    strcpy(face.message, word);
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['ShifraBot', 'Shi', 'Sh', 'ShiraBot'], a: 1, why: 'put_str stops at the first 0, which is now at index 3.' } },
      { t: 'See it: \\0 and the neighbours', viz: 'string',
        b: 'Every text function walks through the bytes until it finds a `\\0`. Move the `\\0` and the text changes. Copy a text that is too long, and `strcpy` keeps writing — into whatever lives next.\n\nThis is the seed of the **buffer overflow** (Unit 25).' },
      { t: 'No = for strings',
        b: 'Arrays can’t be assigned with `=`. Use the string functions:\n- `strcpy(dst, src)` — copy\n- `strcmp(a, b)` — compare: 0 means equal\n- `strlen(s)` — how many letters (without `\\0`)\n- `strcat(dst, src)` — add to the end\n\n`face.message = "Hi";` is a compile error. Try it in the editor!',
        code: code(String.raw`
#include <string.h>

int main() {
    char pet[16];
    strcpy(pet, "robot");
    put_str(pet); put_str(" has "); put_nbr((int)strlen(pet)); put_str(" letters\n");
    strcat(pet, "ic");
    put_str("now: "); put_str(pet); put_char('\n');
    put_str("same as robotic? "); put_nbr(strcmp(pet, "robotic") == 0); put_char('\n');
    return 0;
}
`) },
      { t: 'Digits are characters too', trace: true,
        b: 'The digits `\'0\'` … `\'9\'` have the ASCII codes 48 … 57, in order. So:\n\n- digit → char: `\'0\' + 7` is `\'7\'`\n- char → digit: `\'7\' - \'0\'` is 7\n\nWith `/ 10` and `% 10` you can split a number into its digits and write them into a string yourself — no library needed. That’s the heart of `ft_putnbr` (Unit 17).',
        code: code(String.raw`
#include <string.h>

int main(void)
{
    int battery = 87;

    strcpy(face.message, "Battery ");          // 8 letters: index 0..7
    face.message[8] = '0' + battery / 10;      // '8'
    face.message[9] = '0' + battery % 10;      // '7'
    face.message[10] = '%';
    face.message[11] = '\0';
    put_char('['); put_str(face.message); put_str("]\n");
    return (0);
}
`),
        predict: { q: 'Which text appears on ShifraBot?', o: ['Battery 87%', 'Battery 8%', 'Battery 15%', 'Battery 87'], a: 0, why: '87 / 10 = 8 and 87 % 10 = 7. Adding \'0\' turns each digit into its character.' } },
      { t: 'Letters are numbers (again)', viz: 'ascii', trace: true,
        b: 'Because chars are numbers, you can calculate with them. Lowercase letters are exactly 32 more than uppercase ones: `\'a\'` = 97, `\'A\'` = 65. In bits, they differ only in **bit 5** — flip it in the diagram.\n\nLoop until the `\\0`, and change each letter. Step through it and watch each byte change.',
        code: code(String.raw`
int main() {
    char s[] = "hello shifrabot";
    for (int i = 0; s[i] != 0; i++) {
        if (s[i] >= 'a' && s[i] <= 'z') {
            s[i] = s[i] - 32;
        }
    }
    put_str(s); put_char('\n');
    return 0;
}
`) },
      { t: 'No == for strings: strcmp',
        b: '`a == b` doesn’t compare the **text**. For two arrays, it asks if they are the **same array** in memory. Two different arrays are never the same place, even with the same letters.\n\nTo compare text, use `strcmp(a, b)` from `<string.h>`. It compares char by char and returns:\n\n| Result | Means |\n|---|---|\n| `0` | same text |\n| `< 0` | a comes first (like in a dictionary) |\n| `> 0` | b comes first |\n\nCareful: 0 means **equal**. So the test is `if (strcmp(a, b) == 0)`, not `if (strcmp(a, b))`.',
        code: code(String.raw`
#include <string.h>

int main(void)
{
    char a[] = "cat";
    char b[] = "cat";

    if (a == b)
        put_str("== says: same\n");
    else
        put_str("== says: different\n");
    if (strcmp(a, b) == 0)
        put_str("strcmp says: same\n");
    return (0);
}
`),
        predict: { q: 'What does `strcmp("ab", "ab")` return?', o: ['1 (true)', '0', '-1', '2'], a: 1,
          why: 'strcmp returns 0 for equal text. That’s why you test `== 0`.' } },
      { t: 'string.h: the toolbox',
        b: '`#include <string.h>` gives you ready-made string functions. Each one trusts you: **none** of them checks the size of your array.\n\n| Function | Does | Watch out |\n|---|---|---|\n| `strlen(s)` | counts chars before `\\0` | s must end with `\\0` |\n| `strcpy(d, s)` | copies s into d | d must have room for s **and** `\\0` |\n| `strncpy(d, s, n)` | copies at most n chars | may leave d **without** `\\0` |\n| `strcat(d, s)` | adds s at the end of d | d needs room for both |\n| `strcmp(a, b)` | compares | 0 means equal |\n| `strncmp(a, b, n)` | compares the first n chars | |\n| `memset(p, v, n)` | fills n bytes with v | counts bytes, not elements |\n| `memcpy(d, s, n)` | copies n bytes | the areas must not overlap |\n\nIn the exercises you will rewrite most of them yourself, as `ft_strlen`, `ft_strcpy`, … That’s the best way to know their traps.',
        code: code(String.raw`
#include <string.h>

int main(void)
{
    char name[16] = "SHI";

    strcat(name, "FRA");
    put_str(name);
    put_char(' ');
    put_nbr(strlen(name));
    put_char('\n');
    return (0);
}
`) }
    ],
    remember: [
      'A string = `char` array + `\\0` at the end. `"ShifraBot"` takes 7 bytes.',
      'Text functions stop at the first `\\0`.',
      'No `=` for arrays: `strcpy`, `strcat`, `strlen`, `strcmp` (0 = equal).',
      'Digits ↔ chars: `\'0\' + 7` is `\'7\'`, `\'7\' - \'0\'` is 7. `n / 10` and `n % 10` split a number into digits.',
      'Letters are numbers: `\'a\' - 32` = `\'A\'`.'
    ],
    practice: {
      intro: 'Make a name tag on ShifraBot’s face.',
      starter: code(String.raw`
// Practice 11 · Strings
int main() {
    char name[] = "Robo";

    // Step 1: put_str("len = "); put_nbr((int)strlen(name)); put_char('\n');

    // Step 2: copy name into face.message with strcpy

    // Step 3: add "!!" to the end of face.message with strcat

    // Step 4: SHOUT: loop over face.message and turn a..z into A..Z (letter - 32)

    // Step 5: build "Score: 42" in face.message: strcpy "Score: ", then the two digits of 42 and a '\0'
    return 0;
}
`),
      solution: code(String.raw`
#include <string.h>

int main() {
    char name[] = "Robo";
    put_str("len = "); put_nbr((int)strlen(name)); put_char('\n');
    strcpy(face.message, name);
    strcat(face.message, "!!");
    sleep_ms(500);
    for (int i = 0; face.message[i] != 0; i++) {
        if (face.message[i] >= 'a' && face.message[i] <= 'z') face.message[i] = face.message[i] - 32;
    }
    sleep_ms(500);
    int score = 42;
    strcpy(face.message, "Score: ");
    face.message[7] = '0' + score / 10;
    face.message[8] = '0' + score % 10;
    face.message[9] = '\0';
    return 0;
}
`),
      steps: [
        { short: 'strlen', text: 'Print the length of `name` with `strlen`.', hint: 'Remove the `//` of step 1.',
          check: function (r) { return /len = 4\b/.test(r.out) || 'The Output should say len = 4.'; } },
        { short: 'strcpy', text: 'Copy `name` onto ShifraBot’s face with `strcpy`.', hint: '`strcpy(face.message, name);`',
          check: function (r) { return X.msgs(r).indexOf('Robo') >= 0 || 'The face should show Robo.'; } },
        { short: 'strcat', text: 'Add `!!` to the end with `strcat`.', hint: '`strcat(face.message, "!!");`',
          check: function (r) { return X.msgs(r).indexOf('Robo!!') >= 0 || 'The face should show Robo!!'; } },
        { short: 'SHOUT', text: 'Turn every lowercase letter of `face.message` into uppercase with a loop: `ROBO!!`', hint: 'Loop `for (int i = 0; face.message[i] != 0; i++)` and subtract 32 from letters between \'a\' and \'z\'.',
          check: function (r) { return (X.msgs(r).indexOf('ROBO!!') >= 0 && /\b(for|while)\b/.test(r.code)) || 'The face should show ROBO!! — made by a loop.'; } },
        { short: 'Digits', text: 'Finally show `Score: 42`: `strcpy` the words, then write the two digits of `int score = 42;` yourself with `/ 10`, `% 10` and `\'0\'`.', hint: '`face.message[7] = \'0\' + score / 10;` · `face.message[8] = \'0\' + score % 10;` · `face.message[9] = \'\\0\';`',
          check: function (r, H) {
            if (H.last(r).message !== 'Score: 42') return 'The face should end with Score: 42.';
            return (/%\s*10/.test(r.code) && /\/\s*10/.test(r.code)) || 'Calculate the digits with / 10 and % 10 instead of typing "42".';
          } }
      ]
    },
    mission: null
  },

  // ================= putnbr =================
  {
    id: 'putnbr', title: 'Numbers ↔ Text', topic: 'ft_putnbr · ft_atoi', icon: '#',
    learn: [
      { t: 'A number is not its digits', trace: true,
        b: 'The int 42 and the text "42" are completely different bytes:\n\n| | Bytes in memory |\n|---|---|\n| `int n = 42;` | `2A 00 00 00` — one binary number |\n| `char s[] = "42";` | `34 32 00` — the codes of \'4\' and \'2\', then `\\0` |\n\nThe screen only shows characters. So printing a number means **converting** it into its digit characters, one by one. That’s the job of `put_nbr` — and now you will write it: **ft_putnbr**, a classic C exercise.',
        code: code(String.raw`
int main(void)
{
    int  n = 42;
    char s[] = "42";

    put_nbr(n);  put_char(' ');
    put_str(s);  put_char('\n');
    return (0);
}
`) },
      { t: 'Peeling digits with % 10 and / 10',
        b: '- `n % 10` is the **last** digit: 4271 % 10 = 1\n- `n / 10` **removes** the last digit: 4271 / 10 = 427\n\nRepeat until n is 0 and you get every digit — but **backwards**: 1, 7, 2, 4.\n\nAnd each digit becomes a character with `+ \'0\'`.',
        code: code(String.raw`
#include <unistd.h>

void ft_putchar(char c)
{
    write(1, &c, 1);
}

int main(void)
{
    int n = 4271;

    while (n > 0)
    {
        ft_putchar(n % 10 + '0');
        n = n / 10;
    }
    ft_putchar('\n');
    return (0);
}
`),
        predict: { q: 'What is printed?', o: ['4271', '1724', '1274', '4'], a: 1, why: 'The last digit comes out first: 1, then 7, 2, 4.' } },
      { t: 'Recursion puts the digits in order', trace: true,
        b: 'To print 4271, first print **427**, then the last digit 1. And to print 427, first print 42, then 7… A function that calls itself:\n\n- if n has more than one digit (`n >= 10`): print `n / 10` first — the same job, smaller\n- then print the last digit `n % 10`\n\nEvery call waits on the stack until the call inside it is done; then the digits come out in the right order. Step through the memory movie and watch the stack grow and shrink.',
        code: code(String.raw`
#include <unistd.h>

void ft_putchar(char c)
{
    write(1, &c, 1);
}

void ft_putnbr(int n)
{
    if (n >= 10)
        ft_putnbr(n / 10);
    ft_putchar(n % 10 + '0');
}

int main(void)
{
    ft_putnbr(4271);
    ft_putchar('\n');
    return (0);
}
`),
        predict: { q: 'How many ft_putnbr frames are on the stack at the deepest point?', o: ['1', '2', '4', '10'], a: 2, why: '4271 → 427 → 42 → 4: four calls, one per digit.' } },
      { t: 'Negative numbers',
        b: 'For a negative n: print `-`, then print `-n` (now positive).\n\nOne line more — and one trap, on the next card.',
        code: code(String.raw`
#include <unistd.h>

void ft_putchar(char c)
{
    write(1, &c, 1);
}

void ft_putnbr(int n)
{
    if (n < 0)
    {
        ft_putchar('-');
        n = -n;
    }
    if (n >= 10)
        ft_putnbr(n / 10);
    ft_putchar(n % 10 + '0');
}

int main(void)
{
    ft_putnbr(-42);
    ft_putchar('\n');
    ft_putnbr(0);
    ft_putchar('\n');
    return (0);
}
`) },
      { t: 'The trap: INT_MIN',
        b: 'An int holds −2 147 483 648 … **2 147 483 647**. The negative side has one number more!\n\nSo for n = −2 147 483 648, `-n` doesn’t fit: it wraps back to −2 147 483 648. The function then works with a negative “positive” number, and `n % 10 + \'0\'` produces garbage.\n\nTwo classic fixes:\n1. handle it alone: `if (n == -2147483648) { write(1, "-2147483648", 11); return ; }`\n2. work in a bigger or unsigned type: `unsigned int u = -(unsigned int)n;`\n\nEvery serious grader **always** tests INT_MIN. Run this and see the bug.',
        code: code(String.raw`
#include <unistd.h>

void ft_putchar(char c)
{
    write(1, &c, 1);
}

void ft_putnbr(int n)
{
    if (n < 0)
    {
        ft_putchar('-');
        n = -n;              // -(-2147483648) doesn't fit!
    }
    if (n >= 10)
        ft_putnbr(n / 10);
    ft_putchar(n % 10 + '0');
}

int main(void)
{
    ft_putnbr(-2147483648);
    ft_putchar('\n');
    return (0);
}
`),
        predict: { q: 'Does it print -2147483648?', o: ['Yes', 'No: it prints garbage after the minus', 'It crashes', 'It prints 2147483648'], a: 1,
          why: '-n is still negative, so n >= 10 is false and n % 10 is −8: \'0\' − 8 is \'(\'. You get "-(".' } },
      { t: 'And back: text → number (ft_atoi)', trace: true,
        b: 'The opposite direction: `"  -42abc"` → −42. The classic exercise version of **atoi** follows these rules:\n\n1. skip white space (spaces, `\\t`, `\\n`, `\\v`, `\\f`, `\\r`)\n2. read any number of `+` and `-`: an **odd** number of `-` makes it negative\n3. read digits: `result = result * 10 + (c - \'0\')`\n4. stop at the first non-digit\n\nEach step is a small while loop.',
        code: code(String.raw`
int ft_atoi(char *str)
{
    int i = 0;
    int sign = 1;
    int result = 0;

    while (str[i] == ' ' || (str[i] >= 9 && str[i] <= 13))
        i++;
    while (str[i] == '+' || str[i] == '-')
    {
        if (str[i] == '-')
            sign = -sign;
        i++;
    }
    while (str[i] >= '0' && str[i] <= '9')
    {
        result = result * 10 + (str[i] - '0');
        i++;
    }
    return (result * sign);
}

int main(void)
{
    put_nbr(ft_atoi("  ---+--+1234ab567"));
    put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is printed?', o: ['1234', '-1234', '1234567', '0'], a: 1, why: 'Five minus signs (odd) → negative. The digits stop at \'a\'.' } },
      { t: 'Any base: the same % and /',
        b: 'ft_putnbr works in base 10 with `% 10` and `/ 10`. Replace 10 by any base, and give the digits as a string:\n\n| base | digits |\n|---|---|\n| 2 | `"01"` |\n| 8 | `"01234567"` |\n| 10 | `"0123456789"` |\n| 16 | `"0123456789ABCDEF"` |\n\n`digits[n % base]` picks the right digit char. This is the heart of the exercise **ft_putnbr_base**.',
        code: code(String.raw`
void put_base(unsigned int n, char *digits, unsigned int base)
{
    if (n >= base)
        put_base(n / base, digits, base);
    put_char(digits[n % base]);
}

int main(void)
{
    put_base(42, "01", 2);                 put_char('\n');
    put_base(42, "01234567", 8);           put_char('\n');
    put_base(42, "0123456789ABCDEF", 16);  put_char('\n');
    put_base(255, "0123456789ABCDEF", 16); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What does `put_base(31, "0123456789ABCDEF", 16)` print?', o: ['31', '1F', 'F1', '1E'], a: 1,
          why: '31 / 16 = 1 rest 15. The recursion prints `digits[1]` = 1 first, then `digits[15]` = F.' } }
    ],
    remember: [
      'The int 42 is one binary number (`2A 00 00 00`); the text "42" is two characters (`34 32`).',
      '`n % 10` = last digit, `n / 10` = drop it. Digit → char: `+ \'0\'`.',
      'ft_putnbr: if negative print `-` and negate; if `n >= 10` print `n / 10` first (recursion); then the last digit.',
      '**INT_MIN** (−2147483648) can’t be negated in an int — handle it separately or use unsigned.',
      'ft_atoi: skip spaces → signs (odd `-` = negative) → `result = result * 10 + (c - \'0\')`.'
    ],
    practice: {
      intro: 'Write your own **ft_putnbr**, step by step. main already calls it with 7, 42, 4271, −42 and INT_MIN. No put_nbr allowed!',
      starter: code(String.raw`
// Practice · ft_putnbr
#include <unistd.h>

void ft_putchar(char c)
{
    write(1, &c, 1);
}

void ft_putnbr(int n)
{
    // Step 1: one digit:        ft_putchar(n + '0');
    // Step 2: many digits:      if (n >= 10) ft_putnbr(n / 10);  then the last digit
    // Step 3: negative numbers: if (n < 0) { '-' then n = -n; }
    // Step 4: INT_MIN
}

int main(void)
{
    ft_putnbr(7);           ft_putchar('\n');
    ft_putnbr(42);          ft_putchar('\n');
    ft_putnbr(4271);        ft_putchar('\n');
    ft_putnbr(-42);         ft_putchar('\n');
    ft_putnbr(-2147483648); ft_putchar('\n');
    return (0);
}
`),
      solution: code(String.raw`
#include <unistd.h>

void ft_putchar(char c)
{
    write(1, &c, 1);
}

void ft_putnbr(int n)
{
    if (n == -2147483648)
    {
        write(1, "-2147483648", 11);
        return ;
    }
    if (n < 0)
    {
        ft_putchar('-');
        n = -n;
    }
    if (n >= 10)
        ft_putnbr(n / 10);
    ft_putchar(n % 10 + '0');
}

int main(void)
{
    ft_putnbr(7);           ft_putchar('\n');
    ft_putnbr(42);          ft_putchar('\n');
    ft_putnbr(4271);        ft_putchar('\n');
    ft_putnbr(-42);         ft_putchar('\n');
    ft_putnbr(-2147483648); ft_putchar('\n');
    return (0);
}
`),
      steps: [
        { short: 'One digit', text: 'Make `ft_putnbr(7)` print 7 (first line).', hint: '`ft_putchar(n % 10 + \'0\');` works for one digit.',
          check: function (r) {
            if (/\bput_nbr\s*\(|printf/.test(r.code)) return 'Do it with ft_putchar only — no put_nbr, no printf.';
            return /^7\n/.test(r.out) || 'The first line should be 7.';
          } },
        { short: 'Many digits', text: 'Now 42 and 4271 must print correctly too.', hint: '`if (n >= 10) ft_putnbr(n / 10);` before printing the last digit.',
          check: function (r) { return /^7\n42\n4271\n/.test(r.out) || 'Lines 2 and 3 should be 42 and 4271.'; } },
        { short: 'Negative', text: 'Handle negative numbers: −42.', hint: 'If n < 0: print \'-\' and make n positive with `n = -n;`',
          check: function (r) { return /^7\n42\n4271\n-42\n/.test(r.out) || 'Line 4 should be -42.'; } },
        { short: 'INT_MIN', text: 'The last line must be −2147483648.', hint: 'Handle it before anything else: `if (n == -2147483648) { write(1, "-2147483648", 11); return ; }`',
          check: function (r) { return r.out === '7\n42\n4271\n-42\n-2147483648\n' || 'The last line should be -2147483648.'; } }
      ]
    },
    mission: null
  },

  // ================= printf =================
  {
    id: 'printf', title: 'printf, Finally', topic: 'Formatted output', icon: '%',
    learn: [
      { t: 'printf = conversions + write',
        b: 'You now know what printing really takes: count bytes, convert numbers to digits, call `write`. `printf` (from `<stdio.h>`) does all of it from one **format string**:\n\n`printf("x = %d\\n", x);` is the same as `ft_putstr("x = "); ft_putnbr(x); ft_putchar(\'\\n\');`\n\nThe text is copied as it is; every `%` code is a **placeholder** that takes the next value and converts it. Inside, printf builds the characters in a buffer and finally calls `write(1, …)`. A classic project is to rebuild it yourself: **ft_printf**.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    int x = 42;

    put_str("x = "); put_nbr(x); put_char('\n');   // the long way
    printf("x = %d\n", x);                         // the same bytes
    printf("%d + %d = %d\n", 2, 3, 2 + 3);
    return (0);
}
`),
        predict: { q: 'What does the third line print?', o: ['%d + %d = %d', '2 + 3 = 2 + 3', '2 + 3 = 5', '5'], a: 2,
          why: 'Each % code takes the next value: 2, then 3, then the result of 2 + 3.' } },
      { t: 'Conversion codes',
        b: '| Code | Prints | Value type |\n|---|---|---|\n| `%d` `%i` | signed decimal | int |\n| `%u` | unsigned decimal | unsigned int |\n| `%c` | one character | int (a char) |\n| `%s` | text up to the `\\0` | char * |\n| `%x` `%X` | hexadecimal | unsigned int |\n| `%o` | octal | unsigned int |\n| `%p` | an address | any pointer |\n| `%f` | decimal number | double (floats are promoted) |\n| `%e` `%g` | scientific / shortest | double |\n| `%%` | a % sign | — |\n\nThe code must match the type. printf can’t check it at run time — it just reads bytes the way you said.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    char  *name = "ShifraBot";
    float pi = 3.14159;

    printf("%c %s\n", 'A', name);
    printf("%d %u %x %X %o\n", 255, 255, 255, 255, 255);
    printf("%f %e\n", pi, 12345.678);
    printf("battery %d%%\n", 87);
    return (0);
}
`),
        predict: { q: 'What does `%x` print for 255?', o: ['255', 'ff', 'FF', '0xff'], a: 1, why: 'Lower-case hex without a prefix: ff. `%X` gives FF, `%#x` gives 0xff.' } },
      { t: 'Width, precision and flags',
        b: 'Between `%` and the letter you can add: `%[flags][width][.precision]letter`\n\n| Example | Result | Meaning |\n|---|---|---|\n| `%5d` | `[   42]` | at least 5 wide, right-aligned |\n| `%-5d` | `[42   ]` | left-aligned |\n| `%05d` | `[00042]` | pad with zeros |\n| `%+d` | `[+42]` | always show the sign |\n| `%.2f` | `[3.14]` | 2 decimals |\n| `%.3s` | `[SHI]` | at most 3 characters |\n| `%#x` | `[0x2a]` | with the 0x prefix |\n| `%02X` | `[0A]` | 2 hex digits — perfect for bytes |\n\nThis is how you print neat tables.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    printf("[%5d][%-5d][%05d][%+d]\n", 42, 42, 42, 42);
    printf("[%.2f][%.3s][%#x][%02X]\n", 3.14159, "ShifraBot", 42, 10);
    for (int i = 0; i < 3; i++)
        printf("%-8s|%4d\n", i == 0 ? "mood" : i == 1 ? "look_x" : "eye_open", face.mood + i * 40);
    return (0);
}
`),
        predict: { q: 'What does `%05d` print for 42?', o: ['42', '00042', '   42', '42000'], a: 1, why: 'Width 5, padded with zeros.' } },
      { t: 'printf trusts you',
        b: 'printf is a **variadic** function: it takes any number of values, and it learns their types **only** from your format string. If they don’t match, it reads the wrong bytes:\n\n- `%d` with a float → nonsense number\n- `%s` with an int → it treats the number as an address → crash\n- more `%` codes than values → it reads whatever is next on the stack\n\nCompilers warn about mismatches (`-Wformat`), and so does ShifraBot. With `-Werror`, it’s an error.',
        expect: 'runtime',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    int   n = 7;
    float f = 2.5;

    printf("%s\n", n);          // n is not an address!
    printf("%d %d\n", f);
    return (0);
}
`) },
      { t: 'Return value, and buffering',
        b: '- printf **returns** the number of characters it printed (useful in ft_printf: you must return it too).\n- Real printf doesn’t call `write` for every character. It collects output in a **buffer** and writes it all at once — when a `\\n` arrives (on a terminal), when the buffer is full, or when the program ends. That’s much faster.\n\nThe consequence: mixing `printf` and `write` in a real program can print things **out of order** — write goes out immediately, printf’s text may still be waiting in the buffer. (ShifraBot doesn’t buffer, so here the order always looks right.) Pick one per program.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    int n = printf("Hello, %s!\n", "42");

    printf("that was %d characters\n", n);
    return (0);
}
`),
        predict: { q: 'What is n?', o: ['9', '10', '11', '1'], a: 2, why: 'H-e-l-l-o-,-space-4-2-! is 10 characters, plus the `\\n`: 11.' } },
      { t: 'sprintf and snprintf: printing into memory',
        b: '- `sprintf(buf, "…", …)` writes the text into a char array instead of the screen. It **doesn’t know** the size of buf — too long, and it overflows (Unit 25).\n- `snprintf(buf, size, "…", …)` writes **at most size − 1** characters, then a `\\0`. Always.\n\nThat makes snprintf the safe way to put numbers into ShifraBot’s 16-byte message.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    int battery = 87;

    snprintf(face.message, 16, "Battery %d%%", battery);
    printf("[%s]\n", face.message);
    snprintf(face.message, 6, "%s", "far too long");
    printf("[%s]\n", face.message);
    return (0);
}
`),
        predict: { q: 'What does the second line show?', o: ['[far too long]', '[far t]', '[far to]', '[]'], a: 1, why: 'Size 6 → at most 5 characters + `\\0`: "far t".' } }
    ],
    remember: [
      'printf = format string + conversions + write. Header: `<stdio.h>`.',
      'Codes: `%d %u %c %s %x %X %o %p %f %%`. The code must match the value’s type.',
      'Format: `%[flags][width][.precision]` — `%5d`, `%-5d`, `%05d`, `%.2f`, `%.3s`, `%02X`.',
      'printf returns the number of characters printed. Real printf is buffered: don’t mix it with write.',
      '`snprintf(buf, size, …)` never writes past size (and always ends with `\\0`); `sprintf` can overflow.'
    ],
    practice: {
      intro: 'Print a neat report of ShifraBot’s face with printf.',
      starter: code(String.raw`
// Practice · printf
#include <stdio.h>
#include <string.h>

int main(void)
{
    face.mood = MOOD_HAPPY;
    face.look_x = -40;
    face.eye_open = 85;
    strcpy(face.message, "Report");

    // Step 1: printf the line   mood = 1
    // Step 2: printf the line   look_x = -40   with %+d  →  look_x = -40 (and +40 for positive)
    // Step 3: printf the byte   eye_open = 0x55   with %#04x  (or 0x%02X → 0x55)
    // Step 4: printf  [Report    ]   — the message, left-aligned in 10 characters
    // Step 5: snprintf "Eyes 85%" into face.message
    return (0);
}
`),
      solution: code(String.raw`
#include <stdio.h>
#include <string.h>

int main(void)
{
    face.mood = MOOD_HAPPY;
    face.look_x = -40;
    face.eye_open = 85;
    strcpy(face.message, "Report");
    printf("mood = %d\n", face.mood);
    printf("look_x = %+d\n", face.look_x);
    printf("eye_open = 0x%02X\n", face.eye_open);
    printf("[%-10s]\n", face.message);
    snprintf(face.message, 16, "Eyes %d%%", face.eye_open);
    return (0);
}
`),
      steps: [
        { short: '%d', text: 'Print `mood = 1` with printf and `%d`.', hint: '`printf("mood = %d\\n", face.mood);`',
          check: function (r) { return (/mood = 1\n/.test(r.out) && /printf/.test(r.code)) || 'The Output should have the line mood = 1, printed with printf.'; } },
        { short: '%+d', text: 'Print `look_x = -40` with `%+d`.', hint: '`printf("look_x = %+d\\n", face.look_x);`',
          check: function (r) { return (/look_x = -40\n/.test(r.out) && /%\+d/.test(r.src)) || 'Print look_x = -40 using %+d.'; } },
        { short: 'Hex', text: 'Print `eye_open = 0x55` (85 in hex, 2 digits).', hint: '`printf("eye_open = 0x%02X\\n", face.eye_open);`',
          check: function (r) { return /eye_open = 0x55\n/.test(r.out) || 'The Output should show eye_open = 0x55.'; } },
        { short: 'Width', text: 'Print `[Report    ]`: the message left-aligned in 10 characters.', hint: '`printf("[%-10s]\\n", face.message);`',
          check: function (r) { return /\[Report    \]\n/.test(r.out) || 'The Output should show [Report    ] (4 spaces).'; } },
        { short: 'snprintf', text: 'Finally put `Eyes 85%` on the face with `snprintf` (use the value of eye_open).', hint: '`snprintf(face.message, 16, "Eyes %d%%", face.eye_open);`',
          check: function (r, H) { return (H.last(r).message === 'Eyes 85%' && /snprintf/.test(r.code)) || 'The message should be Eyes 85%, built with snprintf.'; } }
      ]
    },
    mission: null
  },

  // ================= 12 =================
  {
    id: 'structs', title: 'Structs', topic: 'Structs', icon: '⧉',
    learn: [
      { t: 'Grouping things that belong together',
        b: 'A point has an x and a y. A pet has a name, an age and a mood. A **struct** packs different variables into one: its **fields**.\n\nUse a dot to reach a field: `p.x`.',
        code: code(String.raw`
#include <stdio.h>

struct Point {
    int x;
    int y;
};

int main() {
    struct Point p = {60, -30};
    printf("x = %d, y = %d\n", p.x, p.y);
    p.x = -60;
    face.look_x = p.x;
    face.look_y = p.y;
    return 0;
}
`) },
      { t: 'typedef: a shorter name',
        b: '`typedef struct { … } Point;` gives the struct a type name, so you write `Point p;` instead of `struct Point p;`.\n\nThat’s exactly how `Face` is made!',
        code: code(String.raw`
#include <stdio.h>
#include <string.h>

typedef struct {
    char name[8];
    int age;
    uint8_t mood;
} Pet;

int main() {
    Pet p = {"Bolt", 3, MOOD_HAPPY};
    printf("%s is %d\n", p.name, p.age);
    face.mood = p.mood;
    strcpy(face.message, p.name);
    return 0;
}
`) },
      { t: 'A struct in memory', viz: 'struct',
        b: 'The fields sit one after another. But the CPU likes an `int` to start at an address divisible by 4, so the compiler may add invisible **padding** bytes.\n\nThat’s why `{char c; int n;}` is 8 bytes, not 5. ShifraBot’s Face has only 1-byte fields, so no padding: exactly 23 bytes.',
        art: 'char c | pad pad pad | int n (4 bytes)\n   0      1   2   3      4  5  6  7',
        code: code(String.raw`
#include <stdio.h>

typedef struct {
    char c;
    int n;
} Mix;

int main() {
    printf("Mix  = %d bytes\n", (int)sizeof(Mix));
    printf("Face = %d bytes\n", (int)sizeof(Face));
    return 0;
}
`),
        predict: { q: 'What is sizeof(Mix)?', o: ['5', '8', '2', '4'], a: 1, why: '1 byte for c, 3 bytes padding so n starts at 4, then 4 bytes for n: 8.' } },
      { t: 'Copying and passing structs', trace: true,
        b: '`=` copies **all** fields at once. Passing a struct to a function also copies it — the function works on its own copy.\n\nArrays of structs are common: a list of points, a list of moves, a list of pets.',
        code: code(String.raw`
typedef struct { int x; int y; } Point;

int main() {
    Point path[3] = { {-70, 0}, {0, -50}, {70, 0} };
    for (int i = 0; i < 3; i++) {
        Point p = path[i];          // a copy
        face.look_x = p.x;
        face.look_y = p.y;
        sleep_ms(400);
    }
    return 0;
}
`) }
    ],
    remember: [
      '`struct` groups fields: `typedef struct { int x; int y; } Point;`',
      'Reach a field with a dot: `p.x`. Initialize with `{60, -30}`.',
      'Fields sit in order in memory; the compiler may add **padding**. Check with `sizeof`.',
      '`=` copies the whole struct. Passing a struct to a function passes a copy.',
      '`Face` is a typedef struct of 23 bytes with no padding.'
    ],
    practice: {
      intro: 'Teach ShifraBot to look at points.',
      starter: code(String.raw`
// Practice 12 · Structs

// Step 1: define   typedef struct { int x; int y; } Point;

int main() {
    // Step 1: Point p = {60, -30};  printf("%d %d\n", p.x, p.y);

    // Step 2: make ShifraBot look at p (look_x and look_y)

    // Step 3: an array of 3 Points; look at each one, sleep_ms(400)

    // Step 4: printf("Point = %d bytes\n", (int)sizeof(Point));
    return 0;
}
`),
      solution: code(String.raw`
#include <stdio.h>

typedef struct { int x; int y; } Point;
int main() {
    Point p = {60, -30};
    printf("%d %d\n", p.x, p.y);
    face.look_x = p.x;
    face.look_y = p.y;
    sleep_ms(400);
    Point path[3] = { {-70, 0}, {0, -50}, {70, 20} };
    for (int i = 0; i < 3; i++) {
        face.look_x = path[i].x;
        face.look_y = path[i].y;
        sleep_ms(400);
    }
    printf("Point = %d bytes\n", (int)sizeof(Point));
    return 0;
}
`),
      steps: [
        { short: 'Point', text: 'Define the `Point` type and make `Point p = {60, -30};` — print its fields.', hint: '`typedef struct { int x; int y; } Point;` above main.',
          check: function (r) { return (/\bPoint\s+\w+\s*=/.test(r.code) && /(^|\D)60 -30\b/.test(r.out)) || 'Make a Point p = {60, -30} and print 60 -30.'; } },
        { short: 'Look at p', text: 'Make ShifraBot look at `p`: `face.look_x = p.x;` and the same for y.', hint: 'Two lines.',
          check: function (r, H) { return H.find(r, function (f) { return f.look_x === 60 && f.look_y === -30; }) >= 0 || 'ShifraBot should look at (60, −30).'; } },
        { short: 'A path', text: 'Make an array of 3 Points and look at each one in a loop.', hint: '`Point path[3] = { {-70, 0}, {0, -50}, {70, 20} };` then `face.look_x = path[i].x;`',
          check: function (r) {
            if (!/\bPoint\s+\w+\s*\[\s*\d*\s*\]/.test(r.code)) return 'Make an array of Points.';
            var looks = {}; r.frames.forEach(function (x) { looks[x.f.look_x + ',' + x.f.look_y] = 1; });
            return (Object.keys(looks).length >= 4 && /\b(for|while)\b/.test(r.code)) || 'Look at 3 different points with a loop.';
          } },
        { short: 'sizeof', text: 'Print `sizeof(Point)`.', hint: 'Remove the `//` of step 4.',
          check: function (r) { return /Point = 8 bytes/.test(r.out) || 'The Output should say Point = 8 bytes.'; } }
      ]
    },
    mission: 'backup'
  },

  // ================= 13 =================
  {
    id: 'pointers', title: 'Pointers', topic: 'Pointers', icon: '➚',
    learn: [
      { t: 'Every variable has an address',
        b: '`&x` gives the **address** of x: where its bytes are in memory. `%p` prints an address.\n\nShifraBot’s face is always at `0x1000`. Your variables get other addresses.',
        code: code(String.raw`
#include <stdio.h>

int main() {
    int x = 42;
    printf("x is %d\n", x);
    printf("x lives at %p\n", &x);
    printf("face lives at %p\n", &face);
    printf("face.mood lives at %p\n", &face.mood);
    return 0;
}
`) },
      { t: 'A pointer holds an address', viz: 'pointer', trace: true,
        b: '`int *p = &x;` — p is a variable that holds the address of an int.\n\n- `p` — the address\n- `*p` — **the value at** that address (read or write)\n\nWriting `*p = 99;` changes x, even though the line never names x.',
        art: '  p [ 0xFFF0 ] ──▶ x [ 42 ]',
        code: code(String.raw`
#include <stdio.h>

int main() {
    int x = 42;
    int *p = &x;
    *p = 99;
    printf("x = %d\n", x);
    return 0;
}
`),
        predict: { q: 'What is printed?', o: ['x = 42', 'x = 99', 'x = 0xFFF0', 'A compile error'], a: 1, why: 'p points at x. `*p = 99` writes 99 into the box p points to: x.' } },
      { t: 'Why pointers? Change the caller’s variable', trace: true,
        b: 'Functions get **copies** of their parameters (Unit 14). To let a function change your variable, give it the **address**.\n\n`add_ten(&score)` — the function follows the pointer to the real score.',
        code: code(String.raw`
#include <stdio.h>

void add_ten_copy(int n)  { n = n + 10; }
void add_ten(int *n)      { *n = *n + 10; }

int main() {
    int score = 5;
    add_ten_copy(score);
    printf("after copy:    %d\n", score);
    add_ten(&score);
    printf("after pointer: %d\n", score);
    return 0;
}
`),
        predict: { q: 'What are the two numbers?', o: ['15 and 25', '5 and 15', '15 and 15', '5 and 5'], a: 1, why: 'The copy version changes only its own copy. The pointer version changes the real score.' } },
      { t: 'Pointers and arrays', trace: true,
        b: 'An array’s name is the address of its first element. And `p[i]` means `*(p + i)`: start at p, skip i elements.\n\nThe skip is in **elements**, not bytes: for an `int *`, `p + 1` is 4 bytes further.',
        code: code(String.raw`
#include <stdio.h>

int main() {
    int a[3] = {10, 20, 30};
    int *p = a;                // same as &a[0]
    printf("%d %d %d\n", *p, *(p + 1), p[2]);
    printf("%p %p\n", p, p + 1);
    return 0;
}
`) },
      { t: 'Pointers to structs: ->',
        b: '`Face *f = &face;` points to ShifraBot’s face. To reach a field through a pointer, use the arrow: `f->mood` (same as `(*f).mood`).\n\nAny byte can be reached with a `uint8_t *`: byte 16 of face is mood.',
        code: code(String.raw`
#include <stdio.h>

void surprise(Face *f) {
    f->mood = MOOD_SURPRISED;
    f->eye_color = COLOR_ORANGE;
}

int main() {
    surprise(&face);
    uint8_t *b = (uint8_t *)&face;
    printf("byte 16 = %d\n", b[16]);
    return 0;
}
`) },
      { t: 'NULL: pointing nowhere',
        b: '`NULL` (address 0) means “points to nothing”. Reading or writing through NULL is a classic crash.\n\nCheck before you use a pointer that might be NULL: `if (p != NULL) …`',
        expect: 'runtime',
        code: code(String.raw`
#include <stdio.h>

int main() {
    int *p = NULL;
    printf("before\n");
    *p = 5;
    printf("after\n");
    return 0;
}
`) }
    ],
    remember: [
      '`&x` = address of x. `%p` prints addresses.',
      '`int *p = &x;` — p holds an address. `*p` is the value there (read or write).',
      'Pass `&var` so a function can change your variable: `void f(int *n) { *n = …; }`',
      'Array name = address of element 0. `p[i]` = `*(p + i)`, counted in elements.',
      '`f->field` for struct pointers. NULL = nowhere: never use it.'
    ],
    practice: {
      intro: 'Reach ShifraBot through addresses.',
      starter: code(String.raw`
// Practice 13 · Pointers

// Step 2: write  void boost(int *e)  that adds 10 to the value e points to

int main() {
    int energy = 50;
    // Step 1: int *p = &energy;   *p = 90;   printf("energy = %d\n", energy);

    // Step 2: boost(&energy);   printf("energy = %d\n", energy);

    // Step 3: Face *f = &face;   f->mood = MOOD_SURPRISED;   f->eye_color = COLOR_ORANGE;

    // Step 4: uint8_t *b = (uint8_t *)&face;   printf("byte16 = %d\n", b[16]);
    return 0;
}
`),
      solution: code(String.raw`
#include <stdio.h>

void boost(int *e) {
    *e = *e + 10;
}
int main() {
    int energy = 50;
    int *p = &energy;
    *p = 90;
    printf("energy = %d\n", energy);
    boost(&energy);
    printf("energy = %d\n", energy);
    Face *f = &face;
    f->mood = MOOD_SURPRISED;
    f->eye_color = COLOR_ORANGE;
    uint8_t *b = (uint8_t *)&face;
    printf("byte16 = %d\n", b[16]);
    return 0;
}
`),
      steps: [
        { short: '*p', text: 'Make `p` point to `energy`, write 90 **through p**, and print energy.', hint: '`int *p = &energy; *p = 90;`',
          check: function (r) { return (/energy = 90\b/.test(r.out) && /\*\s*\w+\s*=\s*90/.test(r.code)) || 'Write 90 through the pointer (*p = 90) and print energy = 90.'; } },
        { short: 'boost()', text: 'Write `void boost(int *e)` that adds 10 through the pointer. Call `boost(&energy);` and print again.', hint: '`void boost(int *e) { *e = *e + 10; }`',
          check: function (r) { return (/energy = 100\b/.test(r.out) && /\bboost\s*\(\s*&\s*energy\s*\)/.test(r.code)) || 'After boost(&energy) the Output should say energy = 100.'; } },
        { short: 'f->', text: 'With `Face *f = &face;` make ShifraBot surprised with orange eyes, using `->`.', hint: '`f->mood = MOOD_SURPRISED; f->eye_color = COLOR_ORANGE;`',
          check: function (r, H) { var f = H.last(r); return (f.mood === 3 && f.eye_color === 3 && /->/.test(r.code)) || 'Use f-> to set mood SURPRISED and eye_color ORANGE.'; } },
        { short: 'Bytes', text: 'Read byte 16 of face through a `uint8_t *` and print it.', hint: 'Remove the `//` of step 4.',
          check: function (r) { return /byte16 = 3\b/.test(r.out) || 'The Output should say byte16 = 3 (the mood).'; } }
      ]
    },
    mission: 'surgeon'
  },

  // ================= idioms =================
  {
    id: 'idioms', title: 'C Shortcuts', topic: 'Idioms · long and short', icon: '↯',
    learn: [
      { t: 'Truth shortcuts',
        b: 'In C, **0 is false and everything else is true**. So programmers leave out the comparison with 0:\n\n| Short | Long | Read it as |\n|---|---|---|\n| `if (n)` | `if (n != 0)` | if n is not zero |\n| `if (!n)` | `if (n == 0)` | if n is zero |\n| `if (p)` | `if (p != NULL)` | if p points somewhere |\n| `if (!p)` | `if (p == NULL)` | if p points nowhere |\n| `while (s[i])` | `while (s[i] != \'\\0\')` | until the end of the string |\n| `while (*s)` | `while (*s != \'\\0\')` | the same, with a pointer |\n\nBoth columns compile to the **same** code. Short is what you’ll read in real C; long is easier while you learn. Choose one style and keep it.',
        code: code(String.raw`
#include <stdio.h>

int len_long(char *s)
{
    int i = 0;
    while (s[i] != '\0')
        i++;
    return (i);
}

int len_short(char *s)
{
    int i = 0;
    while (s[i])
        i++;
    return (i);
}

int main(void)
{
    printf("%d %d\n", len_long("ShifraBot"), len_short("ShifraBot"));
    return (0);
}
`),
        predict: { q: 'When does `if (!count)` run its block?', o: ['When count is 1', 'When count is 0', 'When count is negative', 'Never'], a: 1,
          why: '`!count` is true when count is 0. It is `if (count == 0)`.' } },
      { t: 'An assignment has a value',
        b: '`x = 5` stores 5, and the whole expression **has the value** 5. That’s why these work:\n\n- `a = b = 0;` → `b = 0` first, then `a = (b = 0)`\n- `while ((c = s[i]) != \'\\0\')` → store `s[i]` in c, then compare c with `\\0`\n\nThe parentheses matter. Without them, `!=` comes **first**:\n\n`c = s[i] != \'\\0\'` means `c = (s[i] != \'\\0\')`, so c gets 1 or 0, not the char.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    char s[] = "ok";
    int c;
    int i = 0;
    int a, b;

    a = b = 7;
    printf("%d %d\n", a, b);
    while ((c = s[i]) != '\0')
    {
        printf("%c", c);
        i++;
    }
    printf("\n");
    return (0);
}
`),
        predict: { q: 'After `c = \'k\' != \'\\0\';` what is c?', o: ['\'k\'', '0', '1', '\'\\0\''], a: 2,
          why: '`!=` comes before `=`: c gets the result of the comparison, which is true, so 1.' } },
      { t: '*p++ and its cousins', trace: true,
        b: 'Four short forms that look alike. The rule: a `++` **after** the name binds tighter than `*`, and a `++` **in front** acts first.\n\n| Code | Means | Changes |\n|---|---|---|\n| `*p++` | `*(p++)`: read `*p`, then move p | the **pointer** |\n| `(*p)++` | read `*p`, then add 1 to it | the **value** |\n| `*++p` | move p first, then read | the **pointer** |\n| `++*p` | add 1 to `*p` first, then read it | the **value** |\n\nWatch the array and `p` in the memory movie.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    int t[3] = {10, 20, 30};
    int *p = t;
    int a = *p++;     // a = 10, p -> t[1]
    int b = (*p)++;   // b = 20, t[1] = 21
    int c = *++p;     // p -> t[2], c = 30
    int d = ++*p;     // t[2] = 31, d = 31

    printf("%d %d %d %d | %d %d %d\n", a, b, c, d, t[0], t[1], t[2]);
    return (0);
}
`),
        predict: { q: 'p points to `{5, 9}`. What does `int x = *p++;` give x?', o: ['5', '6', '9', '10'], a: 0,
          why: '`*p++` reads `*p` (5) and **then** moves p to 9. The value 5 itself doesn’t change.' } },
      { t: 'The famous copy loop', trace: true,
        b: 'This one line copies a whole string, `\\0` included:\n\n`while ((*d++ = *s++))`\n\nUnfold it, step by step:\n\n1. `*s++`: read the char s points to, then move s\n2. `*d++ = …`: store it where d points, then move d\n3. the assignment has a **value**: the char just copied\n4. `while (…)`: keep going while that char is not 0, so it stops **right after** copying `\\0`\n\nThe double parentheses tell the compiler (and the reader): yes, I mean `=`, not `==`. The loop body is empty: all the work is in the condition.',
        code: code(String.raw`
#include <stdio.h>

char *copy_long(char *dest, char *src)
{
    int i = 0;
    while (src[i] != '\0')
    {
        dest[i] = src[i];
        i++;
    }
    dest[i] = '\0';
    return (dest);
}

char *copy_short(char *dest, char *src)
{
    char *d = dest;
    while ((*d++ = *src++))
        ;
    return (dest);
}

int main(void)
{
    char a[8];
    char b[8];
    printf("%s %s\n", copy_long(a, "hey"), copy_short(b, "you"));
    return (0);
}
`) },
      { t: 'Without braces',
        b: 'If a block has **one** statement, the braces can go:\n\n`if (n < 0)`\n`    n = -n;`\n\nTwo traps come with it:\n\n- **The lonely `;`**: `if (x > 5);` ends the if right there. The next line then always runs, whatever x is. ShifraBot warns you; gcc says `suggest braces around empty body` (with `-Wextra`).\n- **The dangling else**: an `else` belongs to the **nearest** `if` before it, whatever the indentation says.\n\nThat’s why many style guides say: **always** use braces. Run this, with x = 2.',
        warn: true,
        code: code(String.raw`
int main(void)
{
    int x = 2;
    if (x > 5);
        put_str("big\n");
    return (0);
}
`),
        predict: { q: 'x is 2. Is "big" printed?', o: ['No, 2 is not > 5', 'Yes: the if ends at the ;', 'It doesn’t compile', 'Only once in two runs'], a: 1,
          why: 'The `;` right after `if (x > 5)` is an empty statement: the if controls nothing, and `put_str` always runs.' } },
      { t: 'Loop shortcuts',
        b: '| Short | Long |\n|---|---|\n| `for (;;)` | `while (1)`: forever, until a `break` or `return` |\n| `while (n--)` | test n, **then** subtract: runs n times |\n| `for (i = 0, j = len - 1; i < j; i++, j--)` | two counters in one for, with the **comma operator** |\n| `while (s[i]) i++;` | count until the end of s |\n\nThe comma operator runs the left side, then the right side. In a `for`, it lets you move two indexes at once. Here, to reverse a string.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    char s[] = "ShifraBot";
    int i, j;
    int n = 3;

    for (i = 0, j = 8; i < j; i++, j--)
    {
        char tmp = s[i];
        s[i] = s[j];
        s[j] = tmp;
    }
    printf("%s\n", s);
    while (n--)
        printf("%d ", n);
    printf("\n");
    return (0);
}
`),
        predict: { q: 'n = 3. What does `while (n--) printf("%d ", n);` print?', o: ['3 2 1', '2 1 0', '3 2 1 0', '2 1'], a: 1,
          why: '`n--` tests the old n, then subtracts. Tests 3, 2, 1 (true) and prints the new values 2, 1, 0. Then tests 0: stop.' } },
      { t: 'Same thing, other spelling',
        b: 'Some pairs are **exactly** the same to the compiler:\n\n| This | is the same as |\n|---|---|\n| `t[i]` | `*(t + i)` |\n| `&t[0]` | `t` |\n| `&t[i]` | `t + i` |\n| `p->mood` | `(*p).mood` |\n| `x += 1` | `x = x + 1` |\n| `t[2]` | `2[t]` (it works, because `*(t + 2)` = `*(2 + t)`, but never write it!) |\n\nKnowing these pairs lets you read any style of C.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    int t[3] = {10, 20, 30};

    printf("%d %d\n", t[1], *(t + 1));
    printf("%d %d\n", &t[2] == t + 2, 2[t]);
    return (0);
}
`) },
      { t: 'Two ways to hold text', expect: 'runtime',
        b: '| `char s[] = "hi";` | `char *p = "hi";` |\n|---|---|\n| an **array**: 3 bytes of your own | a **pointer** to a string literal |\n| `sizeof(s)` is 3 | `sizeof(p)` is the size of a pointer (4 on ShifraBot) |\n| `s[0] = \'H\';` works | `p[0] = \'H\';` is **undefined**: literals are read-only |\n| `s` can’t point elsewhere | `p = "bye";` works |\n\nWhen you want to change the text, use an array. Run this: the array changes fine, the literal stops the program.',
        code: code(String.raw`
#include <stdio.h>

int main(void)
{
    char s[] = "hi";
    char *p = "hi";

    s[0] = 'H';
    printf("%s %d %d\n", s, (int)sizeof(s), (int)sizeof(p));
    p[0] = 'H';
    return (0);
}
`) }
    ],
    remember: [
      '0 is false, everything else is true: `if (n)`, `if (!p)`, `while (s[i])` are the short forms of `!= 0`, `== NULL`, `!= \'\\0\'`.',
      'An assignment has a value: `a = b = 0`, `while ((c = s[i]) != \'\\0\')`. The parentheses matter.',
      '`*p++` moves the pointer · `(*p)++` changes the value · `*++p` moves first · `++*p` changes first.',
      '`while ((*d++ = *s++));` copies a string with its `\\0`. Empty body, all the work in the condition.',
      '`t[i]` = `*(t + i)`, `p->x` = `(*p).x`. Watch for `if (x);` and the dangling else: when in doubt, use braces. Change text in `char s[]`, never through `char *p = "…"`.'
    ],
    practice: {
      intro: '**Long and short.** Rewrite each function in the style asked. The Output must stay `15 Hello ShifraBot 3`.',
      starter: code(String.raw`
// Practice · Long and short
#include <stdio.h>

int ft_strlen(char *s)
{
    int i = 0;
    while (s[i] != '\0')
        i++;
    return (i);
}

char *ft_strcpy(char *dest, char *src)
{
    int i = 0;
    while (src[i] != '\0')
    {
        dest[i] = src[i];
        i++;
    }
    dest[i] = '\0';
    return (dest);
}

int count_upper(char *s)
{
    int n = 0;
    int i;
    for (i = 0; s[i]; i++)
        n += (s[i] >= 'A' && s[i] <= 'Z') ? 1 : 0;
    return (n);
}

int main(void)
{
    char buf[32];
    char *p = NULL;

    ft_strcpy(buf, "Hello ShifraBot");
    if (p == NULL)
        printf("%d %s %d\n", ft_strlen(buf), buf, count_upper(buf));
    return (0);
}
`),
      solution: code(String.raw`
#include <stdio.h>

int ft_strlen(char *s)
{
    int i = 0;
    while (s[i])
        i++;
    return (i);
}

char *ft_strcpy(char *dest, char *src)
{
    char *d = dest;
    while ((*d++ = *src++))
        ;
    return (dest);
}

int count_upper(char *s)
{
    int n = 0;
    int i;
    for (i = 0; s[i]; i++)
    {
        if (s[i] >= 'A' && s[i] <= 'Z')
            n++;
    }
    return (n);
}

int main(void)
{
    char buf[32];
    char *p = NULL;

    ft_strcpy(buf, "Hello ShifraBot");
    if (!p)
        printf("%d %s %d\n", ft_strlen(buf), buf, count_upper(buf));
    return (0);
}
`),
      steps: [
        { short: 'Short test', text: 'In **ft_strlen**, use the truth shortcut: no `!= \'\\0\'`.', hint: '`while (s[i])`',
          check: function (r) { var f = /int\s+ft_strlen[\s\S]*?\n}/.exec(r.code); return f && /while\s*\(\s*s\s*\[\s*i\s*\]\s*\)/.test(f[0]) && !/!=/.test(f[0]) || 'ft_strlen should loop with while (s[i]).'; } },
        { short: 'Copy loop', text: 'Write **ft_strcpy** with the famous one-line loop. It must still return dest, so copy with a second pointer.', hint: '`char *d = dest; while ((*d++ = *src++)) ; return (dest);`',
          check: function (r) { var f = /char\s*\*\s*ft_strcpy[\s\S]*?\n}/.exec(r.code); return f && /while\s*\(\s*\(\s*\*\s*\w+\s*\+\+\s*=\s*\*\s*\w+\s*\+\+\s*\)\s*\)/.test(f[0]) || 'ft_strcpy should copy with while ((*d++ = *src++)).'; } },
        { short: 'Short NULL', text: 'In main, write the NULL test the short way.', hint: '`if (!p)`',
          check: function (r) { return /if\s*\(\s*!\s*p\s*\)/.test(r.code) || 'Use if (!p).'; } },
        { short: 'Long form', text: 'Now the other way: **count_upper** hides an if inside `? 1 : 0`. Write it as a plain `if` with `n++`, with braces.', hint: '`if (s[i] >= \'A\' && s[i] <= \'Z\') n++;` inside `{ }`',
          check: function (r) { var f = /int\s+count_upper[\s\S]*?\n}/.exec(r.code); return f && !/\?\s*1\s*:/.test(f[0]) && /\bif\s*\(/.test(f[0]) && /n\s*\+\+|\+\+\s*n/.test(f[0]) || 'count_upper should use if and n++, without ? :.'; } },
        { short: 'Same output', text: 'Run it: the Output must still be `15 Hello ShifraBot 3`.', hint: 'Shortcuts change the spelling, never the result.',
          check: function (r) { return r.out === '15 Hello ShifraBot 3\n' || 'The Output is ' + JSON.stringify(r.out) + '.'; } }
      ]
    },
    mission: null
  },

  // ================= heap =================
  {
    id: 'heap', title: 'The Heap: malloc & free', topic: 'Dynamic memory', icon: '⛁',
    learn: [
      { t: 'Three places to live',
        b: 'Every variable lives somewhere, for some time:\n\n| Where | Created | Destroyed | Size known |\n|---|---|---|---|\n| **globals** | when the program starts | when it ends | when you compile |\n| **stack** | when a function is called | when it returns | when you compile |\n| **heap** | when **you** call `malloc` | when **you** call `free` | while running |\n\nThe stack is automatic but short-lived: a function can’t give back its local array — it’s gone after `return`. And its size must be fixed in the code. The heap solves both: memory of any size, that lives exactly as long as you decide.',
        art: '  0x0000 NULL · 0x0100 strings · 0x1000 face · 0x1100 globals\n  0x8000 ┌──── heap: malloc() blocks, from low to high ────┐\n  0xC000 └──── stack: grows down from 0xFFFF ───────────────┘' },
      { t: 'malloc: ask for bytes', trace: true,
        b: '`void *malloc(size_t size);` (from `<stdlib.h>`) finds `size` free bytes in the heap and returns **the address of the first one**. You keep that address in a pointer:\n\n`int *tab = malloc(5 * sizeof(int));` → room for 5 ints = 20 bytes.\n\nThree facts:\n- malloc counts **bytes**, not elements: always multiply by `sizeof`.\n- The bytes are **not cleaned**: they hold garbage (ShifraBot shows it as `BE`).\n- If there’s no room, malloc returns **NULL**. Always check.',
        code: code(String.raw`
#include <stdlib.h>

int main(void)
{
    int *tab;
    int i;

    tab = malloc(5 * sizeof(int));
    if (tab == NULL)
        return (1);
    i = 0;
    while (i < 5)
    {
        tab[i] = i * i;
        i++;
    }
    put_nbr(tab[4]); put_char('\n');
    free(tab);
    return (0);
}
`),
        predict: { q: 'Before the loop, what is in tab[0]?', o: ['0', 'Garbage: whatever was there', 'NULL', '5'], a: 1,
          why: 'malloc doesn’t clean the block. Step through the movie: the bytes start as BE BE BE BE. (`calloc` gives zeros.)' } },
      { t: 'free: give it back',
        b: '`free(ptr)` returns the block to the heap. Rules:\n\n1. free **exactly once** every block you malloc’d\n2. pass the **exact address** malloc gave you (not `ptr + 1`, not a local variable)\n3. after free, the block is **not yours**: reading or writing it is *use after free*\n\nThe pointer variable still holds the old address — it now **dangles**. A good habit: `free(p); p = NULL;` — and `free(NULL)` does nothing, so freeing twice becomes harmless.',
        trace: true,
        code: code(String.raw`
#include <stdlib.h>

int main(void)
{
    char *p = malloc(4);

    p[0] = 'A';
    free(p);
    p = NULL;          // try removing this line…
    free(p);           // …then this is a double free
    return (0);
}
`) },
      { t: 'The +1 and the sizeof',
        b: 'The two most common malloc bugs are about size:\n\n- **Forgetting `sizeof`**: `malloc(5)` for 5 ints is only 5 bytes — 1¼ ints.\n- **Forgetting the `\\0`**: a copy of "hello" needs `5 + 1` bytes.\n\nBoth write past the end of the block: a **heap buffer overflow**. Real programs often survive it for a while and crash much later, somewhere else. ShifraBot stops right on the line and tells you which block it was.',
        expect: 'runtime',
        code: code(String.raw`
#include <stdlib.h>

int main(void)
{
    char *src = "hello";
    char *copy = malloc(5);        // 5 letters... and the \0?
    int  i = 0;

    while (i <= 5)                 // copies 6 bytes
    {
        copy[i] = src[i];
        i++;
    }
    free(copy);
    return (0);
}
`) },
      { t: 'ft_strdup: a copy that outlives the function', trace: true,
        b: 'This is the classic use of the heap: a function creates something and **returns** it. A local array would die at `return`; a malloc’d block survives until someone frees it.\n\nThe caller becomes the **owner**: it must free the copy when done.',
        code: code(String.raw`
#include <stdlib.h>

char *ft_strdup(char *src)
{
    char *dup;
    int  len = 0;
    int  i = 0;

    while (src[len])
        len++;
    dup = malloc(len + 1);
    if (dup == NULL)
        return (NULL);
    while (i <= len)
    {
        dup[i] = src[i];
        i++;
    }
    return (dup);
}

int main(void)
{
    char *s = ft_strdup("ShifraBot");

    put_str(s); put_char('\n');
    free(s);
    return (0);
}
`) },
      { t: 'Memory leaks',
        b: 'A block nobody frees and nobody points to any more is **leaked**: it stays taken until the program ends. One leak is harmless; a leak inside a loop eats the heap until malloc returns NULL. A server that runs for months must have **zero** leaks.\n\nShifraBot lists every block still taken when main ends (the blue note). On a real machine, tools like `valgrind` or `-fsanitize=address` do it — and code reviewers check.',
        code: code(String.raw`
#include <stdlib.h>

int main(void)
{
    int   i = 0;
    char *p;

    while (i < 3)
    {
        p = malloc(100);     // the old block is lost each time
        i++;
    }
    free(p);                 // frees only the last one
    return (0);
}
`),
        predict: { q: 'How many bytes leak?', o: ['0', '100', '200', '300'], a: 2, why: 'Three blocks of 100, only the last is freed: 200 bytes are lost.' } },
      { t: 'Heap bugs: the field guide',
        b: '| Bug | What happens | ShifraBot says |\n|---|---|---|\n| leak | malloc without free | *Memory leak: … never freed* |\n| heap overflow | write past the block | *Heap buffer overflow* |\n| use after free | use a freed block | *Use after free* |\n| double free | free twice | *Double free* |\n| invalid free | free a non-malloc address | *didn’t come from malloc* |\n| NULL not checked | malloc failed, you write to NULL | *NULL pointer* |\n\nAll of them compile without a warning. That’s why you test with tools — and why newer languages (Rust, Go, Java) manage memory for you. In C, it’s your job.',
        predict: { q: 'Which bug compiles AND usually runs fine for a long time on a real machine?', o: ['A missing ;', 'A memory leak', 'An undeclared variable', 'A wrong type'], a: 1,
          why: 'A leak breaks nothing at once: the program just slowly uses more memory.' } }
    ],
    remember: [
      'globals: whole program · stack: one call · **heap**: from `malloc` until `free` — size chosen while running.',
      '`malloc(n * sizeof(type))` counts **bytes**, returns `void *` (or **NULL** — check it). The bytes are garbage; `calloc` gives zeros.',
      'Strings need `len + 1` bytes (the `\\0`).',
      '`free` every block **once**, with the **exact** address. Then `p = NULL;`',
      'Heap bugs: leak · overflow · use after free · double free · invalid free · unchecked NULL.'
    ],
    practice: {
      intro: 'Build an array whose size is only known at run time — without leaking.',
      starter: code(String.raw`
// Practice · the heap
#include <stdlib.h>

int main(void)
{
    int n = 6;
    int *sq;

    // Step 1: sq = malloc(...) room for n ints; return (1) if it is NULL
    // Step 2: fill sq[i] = i * i for i = 0 .. n-1
    // Step 3: print the sum of all n squares (55), then a new line
    // Step 4: free the block — no leaks!
    return (0);
}
`),
      solution: code(String.raw`
#include <stdlib.h>

int main(void)
{
    int n = 6;
    int *sq;
    int i;
    int sum;

    sq = malloc(n * sizeof(int));
    if (sq == NULL)
        return (1);
    i = 0;
    while (i < n)
    {
        sq[i] = i * i;
        i++;
    }
    sum = 0;
    i = 0;
    while (i < n)
        sum += sq[i++];
    put_nbr(sum);
    put_char('\n');
    free(sq);
    return (0);
}
`),
      steps: [
        { short: 'malloc', text: 'Allocate room for `n` ints with `malloc` and `sizeof`, and return 1 if it gave NULL.', hint: '`sq = malloc(n * sizeof(int)); if (sq == NULL) return (1);`',
          check: function (r) {
            if (!/\bmalloc\s*\(/.test(r.code)) return 'Use malloc.';
            if (!/sizeof\s*\(\s*int\s*\)|sizeof\s*\(\s*\*\s*sq\s*\)|sizeof\s+\*\s*sq/.test(r.code)) return 'Multiply by sizeof(int): malloc counts bytes.';
            return /NULL|!\s*sq/.test(r.code) || 'Check if malloc returned NULL.';
          } },
        { short: 'Fill', text: 'Fill `sq[i] = i * i` for every i from 0 to n − 1.', hint: 'A while loop with `i < n`.',
          check: function (r) { return /sq\s*\[[^\]]+\]\s*=/.test(r.code) || 'Write into sq[i].'; } },
        { short: 'Sum', text: 'Print the sum of the squares (0 + 1 + 4 + 9 + 16 + 25 = 55).', hint: 'A second loop: `sum += sq[i];`',
          check: function (r) { return /(^|\n)55\n/.test(r.out) || 'The Output should show 55.'; } },
        { short: 'free', text: 'Free the block. No leak may be left when main ends.', hint: '`free(sq);` before `return (0);`',
          check: function (r) { return !(r.leaks && r.leaks.length) && /\bfree\s*\(/.test(r.code) || 'A block is still allocated at the end: free it.'; } }
      ]
    },
    mission: null
  },

  // ================= args =================
  {
    id: 'args', title: 'Program Arguments', topic: 'argc · argv', icon: '⌨',
    learn: [
      { t: 'main can receive words',
        b: 'In a terminal you start a program with words after its name:\n\n`./greet Sam 42`\n\nThe system hands them to main:\n\n`int main(int argc, char **argv)`\n\n- `argc` — the **count** of words, including the program name (here 3)\n- `argv` — an **array of strings**: `argv[0]` is `"./greet"`, `argv[1]` is `"Sam"`, `argv[2]` is `"42"`, and `argv[argc]` is NULL\n\nIn ShifraBot, the examples of this unit run with arguments shown above the code (▶ Run uses them).',
        args: ['Sam', '42'],
        code: code(String.raw`
#include <unistd.h>

int main(int argc, char **argv)
{
    put_str("argc = "); put_nbr(argc); put_char('\n');
    put_str("hello, "); put_str(argv[1]); put_char('\n');
    return (0);
}
`),
        predict: { q: 'With ./greet Sam 42, what is argc?', o: ['2', '3', '1', '42'], a: 1, why: 'The program name counts: "./greet", "Sam", "42".' } },
      { t: 'argv in memory', trace: true,
        b: '`char **argv` is a pointer to the first element of an array of `char *`. Each of those points to the first letter of one word, and each word ends with `\\0`.\n\nThe system puts all of this on top of the stack before main starts. Step through: you’ll see the array of addresses and the text, with arrows.',
        art: '  argv ──▶ [ ptr ][ ptr ][ ptr ][ NULL ]\n             │      │      └──▶ "42\\0"\n             │      └──▶ "Sam\\0"\n             └──▶ "./a.out\\0"',
        args: ['Sam', '42'],
        code: code(String.raw`
int main(int argc, char **argv)
{
    char *first = argv[1];
    char c = argv[1][0];

    put_char(c); put_char('\n');
    put_str(first); put_char('\n');
    return (0);
}
`),
        predict: { q: 'What is argv[1][0]?', o: ['\'.\'', '\'S\'', '"Sam"', '\'4\''], a: 1, why: 'argv[1] is "Sam", and [0] is its first character.' } },
      { t: 'Looping over the arguments',
        b: 'Start at 1 to skip the program name, stop before argc. This is exactly the exercise **ft_print_params**.',
        args: ['one', 'two', 'three'],
        code: code(String.raw`
#include <unistd.h>

int main(int argc, char **argv)
{
    int i = 1;

    while (i < argc)
    {
        put_str(argv[i]);
        put_char('\n');
        i++;
    }
    return (0);
}
`) },
      { t: 'Arguments are always text',
        b: '`./calc 40 2` gives you the **strings** `"40"` and `"2"`, not numbers. `argv[1] + argv[2]` would add two addresses — nonsense. Convert first with your `ft_atoi` (or the library’s `atoi`).\n\nAnd always check argc before reading argv[i]: with too few arguments, `argv[2]` might be NULL.',
        args: ['40', '2'],
        code: code(String.raw`
#include <unistd.h>

int ft_atoi(char *s)
{
    int n = 0;

    while (*s >= '0' && *s <= '9')
        n = n * 10 + (*s++ - '0');
    return (n);
}

int main(int argc, char **argv)
{
    if (argc != 3)
    {
        write(2, "usage: ./calc a b\n", 18);
        return (1);
    }
    put_nbr(ft_atoi(argv[1]) + ft_atoi(argv[2]));
    put_char('\n');
    return (0);
}
`) }
    ],
    remember: [
      '`int main(int argc, char **argv)` — argc counts the words **including** the program name.',
      '`argv[0]` = program name · `argv[1]` … `argv[argc - 1]` = the arguments · `argv[argc]` = NULL.',
      'Arguments are **strings**: convert numbers with ft_atoi.',
      'Check argc before you read argv[i]. Errors go to stderr (fd 2), and main returns non-zero.'
    ],
    practice: {
      intro: 'This program runs with the arguments `ShifraBot is 42`. Work with them.',
      args: ['ShifraBot', 'is', '42'],
      starter: code(String.raw`
// Practice · argc / argv   (run with: ShifraBot is 42)
int main(int argc, char **argv)
{
    // Step 1: print argc, then a new line
    // Step 2: print every argument (not the program name) on its own line
    // Step 3: print the arguments again, last one first, on one line separated by spaces
    // Step 4: show argv[1] on ShifraBot's face  (strcpy needs <string.h>)
    return (0);
}
`),
      solution: code(String.raw`
#include <string.h>

int main(int argc, char **argv)
{
    int i;

    put_nbr(argc);
    put_char('\n');
    i = 1;
    while (i < argc)
    {
        put_str(argv[i]);
        put_char('\n');
        i++;
    }
    i = argc - 1;
    while (i >= 1)
    {
        put_str(argv[i]);
        if (i > 1)
            put_char(' ');
        i--;
    }
    put_char('\n');
    strcpy(face.message, argv[1]);
    return (0);
}
`),
      steps: [
        { short: 'argc', text: 'Print argc on the first line.', hint: '`put_nbr(argc); put_char(\'\\n\');` — the program name counts too.',
          check: function (r) { return /^4\n/.test(r.out) || 'The first line should be 4.'; } },
        { short: 'All', text: 'Print every argument (not argv[0]) on its own line.', hint: 'A loop from i = 1 while i < argc.',
          check: function (r) { return /^4\nShifraBot\nis\n42\n/.test(r.out) || 'After 4, print ShifraBot, is and 42 on their own lines.'; } },
        { short: 'Reverse', text: 'Then print them last-first on one line: `42 is ShifraBot`.', hint: 'Start at argc − 1 and count down to 1.',
          check: function (r) { return /42 is ShifraBot\n/.test(r.out) || 'A line should say: 42 is ShifraBot'; } },
        { short: 'Face', text: 'Show argv[1] on the face.', hint: '`strcpy(face.message, argv[1]);`',
          check: function (r, H) { return H.last(r).message === 'ShifraBot' || 'The message should be ShifraBot.'; } }
      ]
    },
    mission: null
  },


  // ================= 14 =================
  {
    id: 'bits', title: 'Bits', topic: 'Bits', icon: '⚑',
    learn: [
      { t: 'Binary: everything is 0 and 1',
        b: 'Each byte is 8 **bits**. Each bit is worth double the one to its right: 128 64 32 16 8 4 2 1.\n\n`0b00001010` = 8 + 2 = 10. **Hexadecimal** writes 4 bits as one digit (0–9, A–F): `0x0A` = 10, `0xFF` = 255.',
        art: 'bit value:  128  64  32  16   8   4   2   1\n0b00001010:   0   0   0   0   1   0   1   0   = 10 = 0x0A',
        code: code(String.raw`
#include <stdio.h>

int main() {
    printf("%d\n", 0b00001010);
    printf("%d\n", 0b00000110);
    printf("%d\n", 0xFF);
    printf("%X\n", 200);
    return 0;
}
`),
        predict: { q: 'What is the second number printed, `0b00000110`?', o: ['110', '6', '3', '12'], a: 1, why: '4 + 2 = 6.' } },
      { t: 'Bitwise operators',
        b: 'These work on each bit separately:\n- `a & b` — AND: 1 only where **both** are 1\n- `a | b` — OR: 1 where **either** is 1\n- `a ^ b` — XOR: 1 where they are **different**\n- `~a` — NOT: flips every bit\n\nDon’t confuse them with `&&` and `||`, which work on whole true/false values.',
        art: '  0110        0110        0110\n& 0011      | 0011      ^ 0011\n= 0010      = 0111      = 0101',
        code: code(String.raw`
#include <stdio.h>

int main() {
    printf("%d %d %d\n", 6 & 3, 6 | 3, 6 ^ 3);
    return 0;
}
`),
        predict: { q: 'What is `6 & 3`?', o: ['9', '2', '7', '5'], a: 1, why: '0110 & 0011 = 0010 = 2.' } },
      { t: 'Shifts: << and >>',
        b: '`x << n` moves all bits n places left (×2 each time). `x >> n` moves them right (÷2).\n\n`1 << 3` = `0b1000` = 8. That’s the usual way to make **bit number 3**.',
        code: code(String.raw`
#include <stdio.h>

int main() {
    for (int i = 0; i < 5; i++) {
        printf("1 << %d = %d\n", i, 1 << i);
    }
    printf("40 >> 2 = %d\n", 40 >> 2);
    return 0;
}
`) },
      { t: 'Flags: 8 switches in one byte',
        b: 'ShifraBot’s `effect` byte uses one bit per effect. The four recipes:\n- **set** a bit: `x |= BIT;`\n- **clear** a bit: `x &= ~BIT;`\n- **toggle** a bit: `x ^= BIT;`\n- **test** a bit: `if (x & BIT) …`\n\nThe other bits are never touched.',
        code: code(String.raw`
#include <stdio.h>

int main() {
    face.effect = 0;
    face.effect |= FX_BLUSH;         // set
    face.effect |= FX_WINK_R;        // set
    sleep_ms(800);
    face.effect ^= FX_WINK_R;        // toggle (off)
    if (face.effect & FX_BLUSH) {    // test
        printf("still blushing: 0x%02X\n", face.effect);
    }
    return 0;
}
`) },
      { t: 'Masks: keeping only some bits',
        b: 'AND with a **mask** keeps only the bits you want. `x & 0x0F` keeps the low 4 bits. `x & 7` keeps the low 3 bits — that’s how the robot turns any `eye_color` into 0…7.',
        code: code(String.raw`
#include <stdio.h>

int main() {
    face.eye_color = 13;                       // too big!
    printf("13 & 7 = %d\n", 13 & 7);           // the colour the robot uses
    printf("0xAB & 0x0F = 0x%X\n", 0xAB & 0x0F);
    return 0;
}
`),
        predict: { q: 'What is `13 & 7`?', o: ['13', '5', '7', '20'], a: 1, why: '1101 & 0111 = 0101 = 5. The robot shows colour 5 (yellow).' } }
    ],
    remember: [
      'Bit values: 128 64 32 16 8 4 2 1. `0b1010` = 10 = `0xA`.',
      '`&` AND · `|` OR · `^` XOR · `~` NOT — bit by bit.',
      '`1 << n` = bit n. `<<` ×2, `>>` ÷2.',
      'set `x |= B` · clear `x &= ~B` · toggle `x ^= B` · test `x & B`.',
      'Masks keep some bits: `x & 0x0F`, `x & 7`.'
    ],
    practice: {
      intro: 'Flip ShifraBot’s switches.',
      starter: code(String.raw`
// Practice 14 · Bits
int main() {
    face.effect = 0;
    // Step 1: printf("%d %d\n", 0b1010, 0x1F);

    // Step 2: turn ON FX_BLUSH and FX_WINK_R with |=   (sleep_ms(500) after)

    // Step 3: if (face.effect & FX_WINK_R) printf("winking\n");

    // Step 4: clear FX_BLUSH with &= ~ , keep the wink
    return 0;
}
`),
      solution: code(String.raw`
#include <stdio.h>

int main() {
    face.effect = 0;
    printf("%d %d\n", 0b1010, 0x1F);
    face.effect |= FX_BLUSH;
    face.effect |= FX_WINK_R;
    sleep_ms(500);
    if (face.effect & FX_WINK_R) printf("winking\n");
    face.effect &= ~FX_BLUSH;
    return 0;
}
`),
      steps: [
        { short: 'Binary/hex', text: 'Print `0b1010` and `0x1F` as decimal numbers.', hint: 'Remove the `//` of step 1.',
          check: function (r) { return /(^|\D)10 31\b/.test(r.out) || 'The Output should show 10 31.'; } },
        { short: 'Set', text: 'Turn on `FX_BLUSH` and `FX_WINK_R` with `|=`.', hint: '`face.effect |= FX_BLUSH;` and the same for FX_WINK_R.',
          check: function (r, H) { return (H.find(r, function (f) { return f.effect === 5; }) >= 0 && /\|=/.test(r.code)) || 'effect should become 0x05 (blush + right wink), using |=.'; } },
        { short: 'Test', text: 'Test the wink bit with `&` and print `winking`.', hint: '`if (face.effect & FX_WINK_R) printf("winking\\n");`',
          check: function (r) { return /winking/.test(r.out) || 'The Output should say winking.'; } },
        { short: 'Clear', text: 'Clear `FX_BLUSH` with `&= ~`, keeping the wink.', hint: '`face.effect &= ~FX_BLUSH;`',
          check: function (r, H) { return (H.last(r).effect === 4 && /&=?\s*~/.test(r.code)) || 'effect should end as 0x04, cleared with &= ~.'; } }
      ]
    },
    mission: 'signals'
  },

  // ================= 15 =================
  {
    id: 'memory', title: 'Memory & Safety', topic: 'Buffer overflow', icon: '☠',
    learn: [
      { t: 'ShifraBot’s memory map', viz: 'memmap',
        b: 'Your program lives in 64 KB of memory, split into areas. Every address belongs to exactly one area. Click an area to read about it.\n\nThe stack grows **down** from the top: every function call takes a frame, every return gives it back. Call functions in the diagram until it breaks.',
        art: '0x0000 ┃ NULL zone   — touching it = crash\n0x0100 ┃ strings     — "text" (read-only)\n0x1000 ┃ face        — 23 bytes, the robot reads these\n0x1100 ┃ globals     — variables outside functions\n   …   ┃\n0xC000 ┃ stack ▲     — local variables, frames\n0xFFFF ┃' },
      { t: 'Neighbours in memory', trace: true,
        b: 'Variables sit **right next to each other**. In face, `message[16]` ends at byte 15 — and byte 16 is `mood`.\n\nSo `face.message[16]` doesn’t exist… but writing it writes mood. C never checks.',
        code: code(String.raw`
#include <stdio.h>

int main() {
    printf("message starts at %p\n", &face.message[0]);
    printf("message ends at   %p\n", &face.message[15]);
    printf("mood is at        %p\n", &face.mood);
    face.message[16] = MOOD_SURPRISED;      // "outside" the array...
    printf("mood = %d\n", face.mood);
    return 0;
}
`),
        predict: { q: 'What is mood after writing `message[16]`?', o: ['0', '3', 'Compile error', 'Runtime error'], a: 1, why: 'message[16] is the byte right after message — which is mood. MOOD_SURPRISED is 3.' } },
      { t: 'Buffer overflow', viz: 'overflow',
        b: '`strcpy` copies letters until the `\\0`, **however long the text is**. A text longer than the array spills into the neighbours. That’s a **buffer overflow**.\n\nAttackers use it to change data they were never allowed to touch. The 1988 Morris worm spread across the early internet this way.\n\nThe diagram writes straight into ShifraBot’s face — watch the robot while you type.',
        code: code(String.raw`
#include <stdio.h>
#include <string.h>

int main() {
    strcpy(face.message, "0123456789ABCDEF\x02");
    printf("mood = %d\n", face.mood);
    return 0;
}
`),
        predict: { q: 'What is mood?', o: ['0', '2', '16', 'A runtime error'], a: 1, why: '16 characters fill message. The 17th, `\\x02`, lands on mood: annoyed.' } },
      { t: 'Defending: always know the size',
        b: '- Copy text with a size: `snprintf(dst, sizeof(dst), "%s", src)`\n- `strncpy(dst, src, n)` + make sure the last byte is `\\0`\n- Check indexes: `if (i >= 0 && i < N)`\n- Use `sizeof` instead of typing sizes\n\nThe text gets cut — but the neighbours stay safe.',
        code: code(String.raw`
#include <stdio.h>

int main() {
    char attack[] = "0123456789ABCDEF\x05";
    snprintf(face.message, sizeof(face.message), "%s", attack);
    printf("message = %s\n", face.message);
    printf("mood = %d (safe!)\n", face.mood);
    return 0;
}
`) },
      { t: 'Memory bugs: a field guide',
        b: 'Almost every famous C crash and security hole is one of these. You have met most of them already:\n\n| Bug | What happens | Where you saw it |\n|---|---|---|\n| uninitialized variable | you read leftover garbage | Unit 6 |\n| out of bounds | you read or write a neighbour | Unit 15 |\n| buffer overflow | a copy spills into neighbours | above, mission 10 |\n| NULL pointer | you use address 0 → crash | Unit 20 |\n| dangling pointer | you use memory that was given back | next card |\n| stack overflow | too many calls, the stack is full | last card |\n| memory leak | a malloc’d block is never freed | Unit 22 |\n| use after free / double free | you use or free a block twice | Unit 22 |\n\nThe cure is always the same habit: **know the size, know the lifetime, check before you use.**',
        predict: { q: 'A loop writes `a[i]` for i = 0 … 10, but `a` has 10 elements. Which bug is it?', o: ['NULL pointer', 'Out of bounds', 'Stack overflow', 'Memory leak'], a: 1,
          why: 'a[10] is one element past the end (the last is a[9]). It writes into whatever lives after a.' } },
      { t: 'Dangling pointer', trace: true,
        b: 'A local variable dies when its function returns — its stack frame is given back. A pointer to it still holds the old address… but now that memory belongs to the **next** function call.\n\nStep through it and watch `n` disappear while `p` still points at the same address. Never return the address of a local variable.',
        code: code(String.raw`
#include <stdio.h>

int *make_number() {
    int n = 42;
    return &n;              // the address of a local variable!
}

void other() {
    int junk = 7777;
}

int main() {
    int *p = make_number();
    printf("first:  %d\n", *p);
    other();                // reuses the same stack memory
    printf("second: %d\n", *p);
    return 0;
}
`),
        predict: { q: 'What does the second printf show?', o: ['second: 42', 'second: 7777', 'second: 0', 'Compile error'], a: 1,
          why: 'other() gets the same piece of stack that make_number() gave back, and writes 7777 exactly where n used to be.' } },
      { t: 'Stack overflow',
        b: 'The stack is limited too. A function that calls itself forever keeps taking frames until the stack is full: a **stack overflow** (yes, that’s where the website’s name comes from).\n\nEvery recursion needs a case where it stops.',
        expect: 'runtime',
        code: code(String.raw`
int deeper(int n) {
    return deeper(n + 1);      // never stops!
}

int main() {
    deeper(0);
    return 0;
}
`) }
    ],
    remember: [
      'Memory areas: NULL · strings · face (0x1000) · globals · stack (grows down).',
      'Variables are neighbours. Writing past an array changes the next variable.',
      '`strcpy` never checks the size → **buffer overflow**.',
      'Defend: `snprintf(dst, sizeof(dst), …)`, `strncpy` + `\\0`, check every index.',
      'Endless recursion → **stack overflow**. Every recursion needs a stop case.'
    ],
    practice: {
      intro: 'Write your own safe copy function — no library copy functions allowed.',
      starter: code(String.raw`
// Practice 15 · Memory & Safety
// Write safe_copy WITHOUT strcpy, strncpy, snprintf or memcpy.

// Step 1: copy at most size - 1 characters from src to dst, then end dst with 0
void safe_copy(char *dst, char *src, int size) {

}

// Step 3: return a[i], or -1 if i is outside 0 .. n-1
int safe_get(int *a, int n, int i) {
    return a[i];
}

int main() {
    safe_copy(face.message, "THIS TEXT IS WAY TOO LONG", 16);
    sleep_ms(800);
    // Step 2: safe_copy(face.message, "OK", 16);

    int nums[3] = {10, 20, 30};
    // Step 3: printf("%d %d %d\n", safe_get(nums, 3, 2), safe_get(nums, 3, 3), safe_get(nums, 3, -1));
    return 0;
}
`),
      solution: code(String.raw`
#include <stdio.h>

void safe_copy(char *dst, char *src, int size) {
    int i = 0;
    while (i < size - 1 && src[i] != 0) {
        dst[i] = src[i];
        i++;
    }
    dst[i] = 0;
}
int safe_get(int *a, int n, int i) {
    if (i < 0 || i >= n) return -1;
    return a[i];
}
int main() {
    safe_copy(face.message, "THIS TEXT IS WAY TOO LONG", 16);
    sleep_ms(800);
    safe_copy(face.message, "OK", 16);
    int nums[3] = {10, 20, 30};
    printf("%d %d %d\n", safe_get(nums, 3, 2), safe_get(nums, 3, 3), safe_get(nums, 3, -1));
    return 0;
}
`),
      steps: [
        { short: 'Cut to fit', text: 'Write `safe_copy`: copy at most `size - 1` characters, stop at the `\\0`, and always end with 0. The long text must become `THIS TEXT IS WA` — and mood must stay 0.', hint: 'A loop: `while (i < size - 1 && src[i] != 0) { dst[i] = src[i]; i++; }` then `dst[i] = 0;`',
          check: function (r, H) {
            if (/\b(strcpy|strncpy|snprintf|sprintf|memcpy|strcat)\s*\(/.test(r.code)) return 'No library copy functions — write the loop yourself.';
            var i = H.find(r, function (f) { return f.message === 'THIS TEXT IS WA'; });
            if (i < 0) return 'The message should become THIS TEXT IS WA (15 characters + \\0).';
            return r.frames.every(function (x) { return x.f.mood === 0; }) || 'mood changed — something wrote past message!';
          } },
        { short: 'Short text', text: 'Make sure short texts work too: `safe_copy(face.message, "OK", 16);` must show exactly `OK`.', hint: 'Your loop must stop at the `\\0` of src, and write a 0 after the last letter.',
          check: function (r, H) { return H.last(r).message === 'OK' || 'The face should end with exactly OK.'; } },
        { short: 'Index check', text: 'Fix `safe_get`: return −1 when `i` is outside 0…n−1. Print the three calls: `30 -1 -1`.', hint: '`if (i < 0 || i >= n) return -1;`',
          check: function (r) { return /(^|\D)30 -1 -1\b/.test(r.out) || 'The Output should show 30 -1 -1.'; } }
      ]
    },
    mission: 'overflow'
  },

  // ================= files =================
  {
    id: 'files', title: 'Many Files & make', topic: 'Headers · linking · Makefile', icon: '▤',
    learn: [
      { t: 'One program, many files',
        b: 'Real C projects are never one file. A library like your future **libft** has dozens of `.c` files, and robot firmware has one file per job. Splitting helps:\n\n- **you find things fast**: `ft_putstr` lives in `ft_putstr.c`\n- **each file compiles on its own**, so after a change only that file is compiled again\n- **people work in parallel** on different files\n- **you reuse files**: the same `ft_putstr.c` goes into every project\n\nThere are two kinds of files:\n\n- `.c` files hold the **code**, the definitions with `{ … }`\n- `.h` files (headers) hold the **promises**: prototypes, `#define`, struct types\n\nThis card has **four files**. Click the tabs above the code to read each one, then run it.',
        art: '              ft.h   the promises:  void ft_putstr(char *s);\n          #include "ft.h"      #include "ft.h"      #include "ft.h"\n               ▼                    ▼                    ▼\n            main.c            ft_putstr.c          ft_putchar.c\n     calls ft_putstr("…")   defines ft_putstr   defines ft_putchar',
        main: 'main.c',
        files: {
          'ft.h': code(String.raw`
#ifndef FT_H
# define FT_H

void	ft_putchar(char c);
void	ft_putstr(char *s);

#endif
`),
          'ft_putchar.c': code(String.raw`
#include <unistd.h>
#include "ft.h"

void	ft_putchar(char c)
{
	write(1, &c, 1);
}
`),
          'ft_putstr.c': code(String.raw`
#include "ft.h"

void	ft_putstr(char *s)
{
	while (*s)
		ft_putchar(*s++);
}
`)
        },
        code: code(String.raw`
#include "ft.h"

int	main(void)
{
	ft_putstr("Hello from 3 files!\n");
	return (0);
}
`),
        predict: { q: 'main.c never defines `ft_putstr`. Why does the compiler accept the call?', o: ['It reads the other .c files to find it', 'The prototype in ft.h promises that it exists somewhere', 'It doesn’t: this is a compile error', 'ft_putstr is part of the C library'], a: 1,
          why: 'While compiling main.c the compiler sees only main.c and what it includes. The prototype from ft.h is a promise: a function with this name and these types exists. Another step, the linker, keeps that promise later.' } },
      { t: '#include just pastes text',
        b: '`#include` is a job for the **preprocessor**, which runs before the compiler. It **copies the whole file** in place of the line.\n\n- `#include <unistd.h>`: a **system** header, from the compiler’s folders\n- `#include "ft.h"`: **your** header, from the project folder first\n\n**What goes in a header:** prototypes, `#define`, `typedef` and struct types, and `extern` declarations (see below).\n\n**What never goes in a header:** function bodies and variable definitions like `int g_count = 0;`. Every `.c` that includes the header would get its own copy, and the linker would find it **twice** (multiple definition).\n\nAnd never `#include` a `.c` file: you compile `.c` files, you include `.h` files.',
        art: '  main.c (what you wrote)          main.c (what the compiler reads)\n  ┌───────────────────────┐        ┌──────────────────────────────────┐\n  │ #include "ft.h"       │  ───▶  │ void ft_putchar(char c);         │\n  │                       │        │ void ft_putstr(char *s);         │\n  │ int main(void)        │        │                                  │\n  │ { ft_putstr("hi"); }  │        │ int main(void)                   │\n  └───────────────────────┘        │ { ft_putstr("hi"); }             │\n                                   └──────────────────────────────────┘' },
      { t: 'Include guards: only once', expect: 'compile',
        b: 'Headers include other headers. Here `shapes.h` includes `point.h`, and main.c includes **both**. So the text of point.h gets pasted **twice**, and the struct is defined twice. Run it and read the error.\n\nThe cure, in **every** header you write, is an **include guard**:\n\n`#ifndef POINT_H`: if POINT_H is not defined yet…\n`# define POINT_H`: …define it now, and keep the text\n`#endif`\n\nThe second time, POINT_H is already defined, so the preprocessor skips everything up to `#endif`.\n\n**Fix it yourself:** open the `point.h` tab, add the three guard lines, and run again. The name is the file name in capitals, with `_` for the dot.',
        main: 'main.c',
        files: {
          'point.h': code(String.raw`
typedef struct s_point
{
	int	x;
	int	y;
}	t_point;
`),
          'shapes.h': code(String.raw`
#ifndef SHAPES_H
# define SHAPES_H
# include "point.h"

int	area(t_point a, t_point b);

#endif
`)
        },
        code: code(String.raw`
#include "point.h"
#include "shapes.h"

int	area(t_point a, t_point b)
{
	return ((b.x - a.x) * (b.y - a.y));
}

int	main(void)
{
	t_point	a = {1, 1};
	t_point	b = {4, 3};

	put_nbr(area(a, b));
	put_char('\n');
	return (0);
}
`) },
      { t: 'Compile, then link',
        b: 'Building has **two stages**.\n\n1. **Compile**: each `.c` file **alone** becomes an **object file** `.o` (machine code). The compiler trusts the promises from the headers and leaves a note: *"call ft_putstr: address unknown"*.\n2. **Link**: the **linker** (`ld`) joins all the `.o` files into one program and connects each call to the one definition.\n\nSo there are two kinds of errors:\n\n- **compile errors** point to a file and a line: `ft_putstr.c:6:22: error: …`\n- **linker errors** come from `/usr/bin/ld`: `undefined reference to \'ft_putstr\'` (you forgot a file, or misspelled a name) or `multiple definition of \'x\'` (two files define the same thing)\n\nThis card **forgot ft_putstr.c**. Predict first.',
        art: '  main.c       ──cc -c──▶  main.o       ─┐\n  ft_putchar.c ──cc -c──▶  ft_putchar.o ─┼──link──▶  a.out\n  ft_putstr.c  ──cc -c──▶  ft_putstr.o  ─┘\n\n  in the terminal:   cc -Wall -Wextra -Werror -c ft_putstr.c     → ft_putstr.o\n                     cc main.o ft_putchar.o ft_putstr.o -o hello\n  or all at once:    cc -Wall -Wextra -Werror main.c ft_putchar.c ft_putstr.c -o hello',
        expect: 'compile',
        main: 'main.c',
        files: {
          'ft.h': code(String.raw`
#ifndef FT_H
# define FT_H

void	ft_putchar(char c);
void	ft_putstr(char *s);

#endif
`),
          'ft_putchar.c': code(String.raw`
#include <unistd.h>
#include "ft.h"

void	ft_putchar(char c)
{
	write(1, &c, 1);
}
`)
        },
        code: code(String.raw`
#include "ft.h"

int	main(void)
{
	ft_putstr("is anybody there?\n");
	return (0);
}
`),
        predict: { q: 'main.c and ft_putchar.c are fine, but nobody wrote ft_putstr.c. What happens?', o: ['A compile error in main.c', 'Every file compiles, then the linker says: undefined reference to ft_putstr', 'It runs and prints nothing', 'It runs normally'], a: 1,
          why: 'Thanks to the prototype, main.c compiles fine. Only when the linker joins the pieces does it notice that nobody defines ft_putstr.' } },
      { t: 'static and extern',
        b: 'Two words control **who can see what** across files.\n\n**`static`** in front of a function or a global makes it **private to its file**. Two files can each have a `static` helper called `swap` without a clash. Use it for every helper that only its own file needs.\n\n**`extern`** says: *this global exists, but it is defined in another file*. The usual pattern:\n\n- in the header: `extern int g_count;` (a promise, no memory)\n- in **one** `.c`: `int g_count = 0;` (the real variable)\n- every file that includes the header can now use `g_count`\n\nGlobals shared between files are rare in good code (they make bugs hard to find), but you must be able to read them.',
        main: 'main.c',
        files: {
          'counter.h': code(String.raw`
#ifndef COUNTER_H
# define COUNTER_H

extern int	g_count;
void		count_up(int times);

#endif
`),
          'counter.c': code(String.raw`
#include "counter.h"

int	g_count = 0;

static void	one_more(void)
{
	g_count++;
}

void	count_up(int times)
{
	while (times-- > 0)
		one_more();
}
`)
        },
        code: code(String.raw`
#include "counter.h"

int	main(void)
{
	count_up(3);
	count_up(4);
	put_str("g_count = ");
	put_nbr(g_count);
	put_char('\n');
	return (0);
}
`),
        predict: { q: 'Could main.c call `one_more()` directly?', o: ['Yes, it is in counter.c', 'No: it is static, so only counter.c can see it', 'Yes, if it includes counter.h', 'Only with extern'], a: 1,
          why: '`static` hides one_more inside counter.c. Even with a prototype, the linker would not connect a call from another file to it.' } },
      { t: 'make: build with one word',
        b: 'Typing `cc -Wall -Wextra -Werror main.c ft_putchar.c ft_putstr.c -o hello` every time is long, and it compiles **everything** again. **make** fixes both. It reads a file named **Makefile**, made of **rules**:\n\n`target: dependencies`\n`⇥ command`   (⇥ = one TAB)\n\nmake builds the target if it is **missing**, or **older** than one of its dependencies (it compares file times). So after you edit one file, only that file is compiled again.\n\n**Watch out:** the command line must start with a real **TAB**, not spaces, or make stops with `*** missing separator`. In ShifraBot’s editor, the Tab key inserts a real TAB in a Makefile.\n\nThe Makefile on the right is the **standard** one: you will write it for every project.',
        art: 'NAME    = hello                       ← variables: NAME = value\nCC      = cc\nCFLAGS  = -Wall -Wextra -Werror\nSRCS    = main.c ft_putchar.c ft_putstr.c\nOBJS    = $(SRCS:.c=.o)              ← main.o ft_putchar.o ft_putstr.o\n\nall: $(NAME)                          ← the first rule: plain `make`\n\n$(NAME): $(OBJS)                      ← link when an .o is newer\n\t$(CC) $(CFLAGS) $(OBJS) -o $(NAME)\n\n%.o: %.c ft.h                         ← any x.o comes from x.c (and the header)\n\t$(CC) $(CFLAGS) -c $< -o $@\n\nclean:                                ← remove the .o files\n\trm -f $(OBJS)\n\nfclean: clean                         ← clean + remove the program\n\trm -f $(NAME)\n\nre: fclean all                        ← rebuild from zero\n\n.PHONY: all clean fclean re           ← these are not files' },
      { t: 'Reading a Makefile',
        b: 'The symbols you need:\n\n- `$(NAME)`: the value of a variable\n- `$(SRCS:.c=.o)`: the same list with `.c` replaced by `.o`\n- `$@`: the **target** of this rule (`ft_putstr.o`)\n- `$<`: the **first dependency** (`ft_putstr.c`)\n- `$^`: **all** the dependencies\n- `%.o: %.c`: a **pattern rule**, one recipe for every `.o`\n- `@` before a command hides it, and `-` ignores its error\n- `.PHONY`: names that are **not files** (so a file called `clean` can’t confuse make)\n\nWhat a session looks like:\n\n`$ make` → compiles the 3 files, then links\n`$ make` → `make: Nothing to be done for \'all\'.`\n`$ touch ft.h; make` → everything that depends on ft.h is rebuilt\n`$ make fclean` → only the sources are left\n\n**Libraries:** `ar rcs libft.a *.o` packs object files into one **library**. Use it with `cc main.c libft.a` or `cc main.c -L. -lft`: the linker takes only the `.o` files it needs.',
        predict: { q: 'After a successful `make`, you edit **only** ft_putstr.c and type make again. What runs?', o: ['Nothing: everything is up to date', 'All three files are compiled again', 'cc -c ft_putstr.c, then the link', 'Only the link'], a: 2,
          why: 'ft_putstr.c is now newer than ft_putstr.o, so make rebuilds that one .o, and then hello is older than one of its .o files, so it links again. main.o and ft_putchar.o are untouched.' } }
    ],
    remember: [
      '`.c` = definitions (code) · `.h` = promises (prototypes, #define, types, `extern`). Never a body or a variable definition in a header.',
      '`#include` pastes text. `<x.h>` = system, `"x.h"` = yours. Every header gets a guard: `#ifndef X_H` / `# define X_H` / `#endif`.',
      'Building = **compile** each `.c` → `.o`, then **link** the `.o` files. `undefined reference` / `multiple definition` are linker errors.',
      '`static` = private to its file. `extern int g;` = defined in exactly one other file.',
      'Makefile: `target: deps` + TAB + command. Standard rules: **$(NAME) all clean fclean re**, and `.PHONY`. `$@` target, `$<` first dep, `$^` all deps.'
    ],
    practice: {
      intro: 'Split a program into files and build it like a pro: a header, a new `.c` file, a Makefile, then `make` in the terminal. Add files with the **+** tab, and switch files with the tabs.',
      main: 'main.c',
      files: {
        'ft.h': code(String.raw`
#ifndef FT_H
# define FT_H

// Step 1: the prototypes of ft_putchar and ft_putstr

#endif
`),
        'ft_putchar.c': code(String.raw`
#include <unistd.h>
#include "ft.h"

void	ft_putchar(char c)
{
	write(1, &c, 1);
}
`)
      },
      solutionFiles: {
        'ft.h': code(String.raw`
#ifndef FT_H
# define FT_H

void	ft_putchar(char c);
void	ft_putstr(char *s);

#endif
`),
        'ft_putchar.c': code(String.raw`
#include <unistd.h>
#include "ft.h"

void	ft_putchar(char c)
{
	write(1, &c, 1);
}
`),
        'ft_putstr.c': code(String.raw`
#include "ft.h"

void	ft_putstr(char *s)
{
	while (*s)
		ft_putchar(*s++);
}
`),
        'Makefile': code(String.raw`
NAME = greet
CC = cc
CFLAGS = -Wall -Wextra -Werror
SRCS = main.c ft_putchar.c ft_putstr.c
OBJS = $(SRCS:.c=.o)

all: $(NAME)

$(NAME): $(OBJS)
	$(CC) $(CFLAGS) $(OBJS) -o $(NAME)

%.o: %.c ft.h
	$(CC) $(CFLAGS) -c $< -o $@

clean:
	rm -f $(OBJS)

fclean: clean
	rm -f $(NAME)

re: fclean all

.PHONY: all clean fclean re
`)
      },
      solutionLaunch: { argv0: './greet', byMake: true, name: 'greet' },
      starter: code(String.raw`
// Practice · Many files & make        (the files are in the tabs above)
// Step 1: in ft.h, write the prototypes of ft_putchar and ft_putstr
// Step 2: + a new file ft_putstr.c that defines ft_putstr (using ft_putchar)
// Step 3: + a new file Makefile: NAME = greet, rules all clean fclean re, .PHONY
// Step 4: in the >_ Terminal: make, then ./greet
#include <string.h>
#include "ft.h"

int	main(void)
{
	ft_putstr("Hello from many files!\n");
	strcpy(face.message, "MANY FILES");
	return (0);
}
`),
      solution: code(String.raw`
#include <string.h>
#include "ft.h"

int	main(void)
{
	ft_putstr("Hello from many files!\n");
	strcpy(face.message, "MANY FILES");
	return (0);
}
`),
      steps: [
        { short: 'Header', when: 'compile', text: 'Open the **ft.h** tab and write the two prototypes between the guard lines. Then ▶ Run: main.c now compiles, but the **linker** will complain that nobody defines ft_putstr. That error is the next step.',
          hint: '`void\tft_putchar(char c);` and `void\tft_putstr(char *s);` (with a ; and no body).',
          check: function (r) {
            var h = r.files && r.files['ft.h'];
            if (h == null) return 'Where is ft.h? Use ↺ Reset if you deleted it.';
            if (!/#ifndef\s+FT_H/.test(h) || !/#\s*define\s+FT_H/.test(h) || !/#endif/.test(h)) return 'Keep the include guard: #ifndef FT_H, # define FT_H … #endif.';
            if (/\{/.test(MS.strip(h))) return 'No function bodies in a header: only prototypes ending with ;';
            if (!/void\s+ft_putchar\s*\(\s*char\s+\w*\s*\)\s*;/.test(h)) return 'ft.h needs the prototype: void ft_putchar(char c);';
            if (!/void\s+ft_putstr\s*\(\s*char\s*\*\s*\w*\s*\)\s*;/.test(h)) return 'ft.h needs the prototype: void ft_putstr(char *s);';
            if (r.compileErrors && r.compileErrors[0].kind !== 'link') return 'Fix the compile error first: ' + r.compileErrors[0].message;
            return true;
          } },
        { short: 'ft_putstr.c', text: 'Click **+** above the editor, create **ft_putstr.c**, include `"ft.h"`, and write `ft_putstr` with a loop that calls `ft_putchar`. ▶ Run: the greeting appears and ShifraBot shows MANY FILES.',
          hint: '`#include "ft.h"` then `void\tft_putstr(char *s) { while (*s) ft_putchar(*s++); }`',
          check: function (r, H) {
            var f = r.files && r.files['ft_putstr.c'];
            if (f == null) return 'Create the file ft_putstr.c with the + button above the editor.';
            if (!/#include\s+"ft\.h"/.test(f)) return 'ft_putstr.c should #include "ft.h" (with quotes: it is your header).';
            if (!/\bft_putstr\s*\([^)]*\)\s*\{/.test(MS.strip(f))) return 'Define ft_putstr in ft_putstr.c (with a body { … }).';
            if (/\bft_putstr\s*\([^)]*\)\s*\{/.test(r.code)) return 'main.c must not define ft_putstr: it lives in ft_putstr.c now.';
            if (!/\bft_putchar\s*\(/.test(MS.strip(f))) return 'Let ft_putstr call ft_putchar for each character.';
            if (r.out !== 'Hello from many files!\n') return 'The Output should be exactly: Hello from many files!';
            return H.last(r).message === 'MANY FILES' || 'Keep the strcpy: the face should say MANY FILES.';
          } },
        { short: 'Makefile', text: 'Add a file named **Makefile**: `NAME = greet`, `CFLAGS = -Wall -Wextra -Werror`, the sources and objects, and the rules **all**, **$(NAME)**, **clean**, **fclean**, **re** plus `.PHONY`. Use the Lesson card as a model, and start every command line with a TAB. Then ▶ Run.',
          hint: 'Look at the "make: build with one word" card. `all: $(NAME)` must be the first rule, and `re: fclean all`.',
          check: function (r) {
            var t = r.files && (r.files.Makefile != null ? r.files.Makefile : r.files.makefile);
            if (t == null) return 'Create a file named Makefile (capital M, no extension).';
            var M;
            try { M = SH.Make.parse(t, 'Makefile'); } catch (e) { return e.message + (e.hint ? ' ' + e.hint : ''); }
            var V = function (s) { return SH.Make.expand(s, M.vars, {}, Object.keys(r.files)).trim(); };
            if (!M.vars.NAME || V('$(NAME)') !== 'greet') return 'Set NAME = greet.';
            if (!/-Wall/.test(V('$(CFLAGS)')) || !/-Wextra/.test(V('$(CFLAGS)')) || !/-Werror/.test(V('$(CFLAGS)'))) return 'CFLAGS should be -Wall -Wextra -Werror.';
            var has = function (n) { return M.rules.some(function (x) { return V(x.targets.join(' ')).split(/\s+/).indexOf(n) >= 0; }); };
            var miss = ['all', 'greet', 'clean', 'fclean', 're'].filter(function (n) { return !has(n); });
            if (miss.length) return 'Missing rule: ' + (miss[0] === 'greet' ? '$(NAME)' : miss[0]) + '.';
            if (M.first !== 'all') return 'Put all: $(NAME) as the first rule: a plain `make` builds the first rule.';
            var np = ['all', 'clean', 'fclean', 're'].filter(function (n) { return M.phony.indexOf(n) < 0; });
            if (np.length) return 'Add .PHONY: all clean fclean re (missing ' + np[0] + ').';
            return true;
          } },
        { short: 'make', text: 'Open **>_ Terminal** under the editor, type `make`, then `./greet`. You just built a project like a professional.',
          hint: 'Type make and press Enter. If it says missing separator, a command line starts with spaces instead of a TAB.',
          check: function (r) {
            if (!r.launch) return 'Run it from the >_ Terminal: make, then ./greet';
            if (!r.launch.byMake) return 'Build it with make (not cc by hand), then run ./greet';
            if (r.launch.name !== 'greet') return 'Run the program that make built: ./greet';
            return r.out === 'Hello from many files!\n' || 'It should print: Hello from many files!';
          } }
      ]
    },
    mission: null
  }
  ];

  // ---------------- practice checking (shared by quest.js and the tests) ----------------
  // a run for the practice: the normal run, or one that only holds the compile errors
  function compileRun(src, errors, files) { var r = MS.makeRun(src); r.compileErrors = errors; r.ended = true; if (files) r.files = files; return r; }
  // files: the whole workspace ({name: text}) when the practice has several files; main: the name of src in it
  function headless(src, sensors, args, files, main) {
    if (files) { files = JSON.parse(JSON.stringify(files)); files[main || 'main.c'] = src; }
    var multi = files && SH.Linker.isMulti(files);
    var res = multi ? SH.Linker.build(files, main || 'main.c') : SH.C.compile(src);
    if (!res.ok) return compileRun(src, res.errors, files);
    return MS.runHeadless(src, { sensors: sensors, args: args, files: files, main: main });
  }
  // → {ok} | {ok:false, why} | {ok:false, pending:true}
  function checkStep(step, r) {
    if (r.compileErrors) { if (step.when !== 'compile') return { ok: false, why: r.compileErrors[0].kind === 'link' ? 'Every file compiled, but the linker failed: ' + r.compileErrors[0].message : 'Fix the compile error first — click the red message in the Output.' }; }
    else {
      if (!r.frames.length) return { ok: false, pending: true };
      if (step.when !== 'compile' && step.when !== 'live') {
        if (!r.ended) return { ok: false, pending: true };
        if (r.error) return { ok: false, why: 'Your program stopped with an error on line ' + (r.error.line || '?') + ': ' + r.error.message };
        if (!r.finished) return { ok: false, why: 'Let the program run to the end, then I can check it.' };
      }
    }
    var v;
    try { v = step.check(r, MS.H, X); } catch (e) { if (typeof console !== 'undefined') console.error(e); v = false; }
    if (v === true) return { ok: true };
    return { ok: false, why: typeof v === 'string' ? v : '' };
  }
  // advance from step `from` as far as this run allows → {done: new count, why: reason for the next step}
  function advance(practice, r, from) {
    var i = from, res = null;
    while (i < practice.steps.length) {
      res = checkStep(practice.steps[i], r);
      if (!res.ok) break;
      i++;
    }
    return { done: i, why: res && !res.ok ? res.why : '', pending: !!(res && res.pending) };
  }

  SH.Lessons = {
    units: UNITS, X: X, headless: headless, compileRun: compileRun, checkStep: checkStep, advance: advance,
    byId: function (id) { return UNITS.filter(function (u) { return u.id === id; })[0]; },
    ofMission: function (mid) { return UNITS.filter(function (u) { return u.mission === mid; })[0]; }
  };
})();
