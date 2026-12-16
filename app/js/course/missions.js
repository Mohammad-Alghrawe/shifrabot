// ShifraBot — the missions (curriculum data) and the checker.
// No DOM here, so tests/test-missions.js can run every mission in Node.
//
// A mission:
//   id, topic, title, brief[] (ShifraBot speaks), goal, intro (face shown during the briefing),
//   starter / solution (C code), objectives[], rules[], sensors{}, live, hints[], learn{}, quiz{}
// An objective is checked against a "run": everything the program did to face.
//   check(r, H)   → true | false | 'why it failed' | {ok, why}     (r: see makeRun())
//   cases[] + expect(face, case)   → the program is re-run headless once per case (auto tests)
//   final: true   → only judged when the program has ended
// A rule (forbid / require a regex in the code without comments and strings) blocks the mission.
(function () {
  'use strict';
  var SH = window.ShifraBot, Face = SH.Face;
  var MOODS = Face.MOOD_NAMES, COLORS = Face.PALETTE_NAMES;

  function code(s) { return s.replace(/^\n/, ''); }

  // ---------------- code without comments, strings and chars (for rules) ----------------
  function strip(src) {
    return src
      .replace(/\/\*[\s\S]*?(\*\/|$)/g, ' ')
      .replace(/\/\/[^\n]*/g, ' ')
      .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
      .replace(/'(?:\\.|[^'\\\n])*'/g, "'?'");
  }
  function count(re, s) { var m = s.match(new RegExp(re.source, 'g')); return m ? m.length : 0; }

  // ---------------- helpers objectives use ----------------
  var H = {
    last: function (r) { return r.frames[r.frames.length - 1].f; },
    // index of the first frame (from `from`) that matches
    find: function (r, pred, from) {
      for (var i = from || 0; i < r.frames.length; i++) if (pred(r.frames[i].f, r.frames[i])) return i;
      return -1;
    },
    // preds must match frames in this order (not necessarily next to each other)
    seq: function (r, preds) {
      var at = [], from = 0;
      for (var k = 0; k < preds.length; k++) {
        var i = H.find(r, preds[k], from);
        if (i < 0) return { ok: false, done: k, at: at };
        at.push(i); from = i + 1;
      }
      return { ok: true, done: preds.length, at: at };
    },
    // after a touch with one of `codes`, did mood become `mood` before the next touch?
    reacted: function (r, codes, mood) {
      var ev = r.events.filter(function (e) { return e.type === 'touch'; });
      for (var k = 0; k < ev.length; k++) {
        if (codes.indexOf(ev[k].code) < 0) continue;
        var end = k + 1 < ev.length ? ev[k + 1].fi : r.frames.length;
        for (var i = ev[k].fi; i < end; i++) if (r.frames[i].f.mood === mood) return true;
      }
      return false;
    },
    touches: function (r, codes) { return r.events.filter(function (e) { return e.type === 'touch' && (!codes || codes.indexOf(e.code) >= 0); }).length; },
    mood: function (m) { return m + ' (' + (MOODS[m] || '?') + ')'; },
    color: function (c) { return c + ' (' + COLORS[c & 7] + ')'; },
    has: function (r, re) { return re.test(r.code); }
  };

  // ---------------- the missions ----------------
  var MISSIONS = [

  // ===== 1 · Variables: assignment =====
  {
    id: 'wake', topic: 'Variables', title: 'Wake Up', icon: '☀',
    brief: [
      'Hi… I’m ShifraBot. Or I will be, once I wake up.',
      'Here is my secret: my face is not a picture. It is 23 bytes of memory called `face`, at address `0x1000`.',
      'Every field — `face.mood`, `face.eye_open`, `face.eye_color` — is a variable. Write a number into it, and I change.',
      'Right now my eyes are closed. Wake me up!'
    ],
    goal: 'Open my eyes, make me happy and give me green eyes.',
    intro: { mood: 4, eye_open: 0, message: 'zzz...' },
    starter: code(String.raw`
// Mission 1 · Wake Up
// face is a struct: 23 bytes of memory at address 0x1000.
// Each field (face.mood, face.eye_open, ...) is a variable you can change.
#include <string.h>


int main() {
    face.mood = MOOD_SLEEP;          // I'm still asleep...
    face.eye_open = 0;
    strcpy(face.message, "zzz...");
    sleep_ms(1500);

    // TODO 1: open my eyes all the way (eye_open: 0 = closed, 100 = open)

    // TODO 2: make me happy (MOOD_HAPPY)

    // TODO 3: give me green eyes (COLOR_GREEN)

    strcpy(face.message, "Good morning!");
    return 0;
}
`),
    solution: code(String.raw`
#include <string.h>

int main() {
    face.mood = MOOD_SLEEP;
    face.eye_open = 0;
    strcpy(face.message, "zzz...");
    sleep_ms(1500);
    face.eye_open = 100;
    face.mood = MOOD_HAPPY;
    face.eye_color = COLOR_GREEN;
    strcpy(face.message, "Good morning!");
    return 0;
}
`),
    objectives: [
      { short: 'Eyes open', text: 'Open my eyes all the way: `eye_open` = 100',
        check: function (r) { var v = H.last(r).eye_open; return v === 100 || 'eye_open is ' + v + ' — it needs to be 100.'; } },
      { short: 'Happy', text: 'Make me happy: `mood` = `MOOD_HAPPY`',
        check: function (r) { var v = H.last(r).mood; return v === 1 || 'mood is ' + H.mood(v) + '.'; } },
      { short: 'Green eyes', text: 'Green eyes: `eye_color` = `COLOR_GREEN`',
        check: function (r) { var v = H.last(r).eye_color; return v === 1 || 'eye_color is ' + H.color(v) + '.'; } },
      { short: 'Good morning', text: 'Say “Good morning!”',
        check: function (r) { return H.last(r).message === 'Good morning!' || 'The message should be "Good morning!".'; } }
    ],
    hints: [
      'Each TODO is one line. The pattern is already in the code: `face.FIELD = VALUE;` — look at the first two lines of main().',
      'For TODO 1 write `face.eye_open = 100;`. Don’t forget the `;` at the end of every line.',
      'The three lines are: `face.eye_open = 100;`  `face.mood = MOOD_HAPPY;`  `face.eye_color = COLOR_GREEN;`'
    ],
    learn: {
      title: 'Variables live in memory',
      points: [
        'A **variable** is a named place in memory. `face.mood` is one byte at address `0x1010`.',
        '`=` **copies a value into** that place. It does not compare (that’s `==`).',
        '`MOOD_HAPPY` and `COLOR_GREEN` are just nicknames for numbers (both are `1`). Memory only holds numbers.',
        'The robot never runs your code. It only reads the 23 bytes of `face` and draws what it finds.'
      ],
      fields: ['mood', 'eye_open', 'eye_color']
    },
    quiz: {
      q: 'After `face.mood = MOOD_HAPPY;` runs, what is stored in the mood byte at 0x1010?',
      options: ['The text "MOOD_HAPPY"', 'The number 1', 'A picture of a smile', 'Nothing until the robot asks for it'],
      answer: 1,
      why: '`MOOD_HAPPY` is just a name for 1. Memory only holds numbers. The robot reads byte 16 of face, sees 1, and draws a smile.'
    }
  },

  // ===== 2 · Variables: types and sizes =====
  {
    id: 'boxes', topic: 'Variables', title: 'Number Boxes', icon: '▦',
    brief: [
      'Something is wrong with my neck. My engineer wrote code to make me look **right**…',
      '…but I look **left**! And my eyes should be 80% open, computed from my energy.',
      'Every variable is a box with a type. The type decides how big the box is — and what happens when a number doesn’t fit.',
      'Find out why I look the wrong way, and fix it.'
    ],
    goal: 'Make eye_open 80 by adding two variables, and make me look right.',
    intro: { mood: 2, look_x: -100, message: 'Why left?!' },
    starter: code(String.raw`
// Mission 2 · Number Boxes
// A variable is a box with a type. The type decides how big the box is.

int main() {
    int energy = 30;        // int: 4 bytes, holds about -2 billion .. 2 billion
    int boost = 50;

    // TODO 1: add boost to energy (energy must become 80)

    face.eye_open = energy;
    put_str("energy = "); put_nbr(energy); put_str("\n");

    int8_t turn = 150;      // BUG: I should look RIGHT, but I look LEFT!
    face.look_x = turn;     // look_x: -100 = left, 100 = right
    put_str("turn = "); put_nbr(turn); put_str("\n");
    return 0;
}
`),
    solution: code(String.raw`
int main() {
    int energy = 30;
    int boost = 50;
    energy = energy + boost;
    face.eye_open = energy;
    put_str("energy = "); put_nbr(energy); put_str("\n");
    int8_t turn = 100;
    face.look_x = turn;
    put_str("turn = "); put_nbr(turn); put_str("\n");
    return 0;
}
`),
    objectives: [
      { short: 'energy = 80', text: 'Add `boost` to `energy` so `eye_open` becomes 80',
        check: function (r) {
          if (/\b(energy|eye_open)\s*=\s*80\b/.test(r.code)) return 'Don’t type 80 yourself — let C add energy + boost.';
          var v = H.last(r).eye_open;
          return v === 80 || 'eye_open is ' + v + '. energy still holds ' + v + ' — did you add boost to it?';
        } },
      { short: 'Look right', text: 'Make me look right: `look_x` between 50 and 100',
        check: function (r) {
          var v = H.last(r).look_x;
          if (v >= 50 && v <= 100) return true;
          if (v < 0) return 'look_x is ' + v + '. 150 doesn’t fit in an int8_t (−128..127), so it wrapped around to a negative number.';
          return 'look_x is ' + v + '. It must be between 50 and 100.';
        } },
      { short: 'Printed', text: 'Print both numbers (they must match the face)',
        check: function (r) {
          var f = H.last(r), m = /turn = (-?\d+)/.exec(r.out);
          if (!/energy = 80\b/.test(r.out)) return 'The output should show energy = 80.';
          return (m && +m[1] === f.look_x) || 'The output should show turn = ' + f.look_x + '.';
        } }
    ],
    hints: [
      'Read the yellow ▲ warning in the Output when you run the program. It tells you exactly what happens to 150.',
      '`int8_t` is ONE byte: it can only hold −128 … 127. Pick a number that fits and still means “right”.',
      'TODO 1: `energy = energy + boost;` (or `energy += boost;`). The bug: change 150 to 100.'
    ],
    learn: {
      title: 'Types are box sizes',
      points: [
        'Every variable has a **type**: its size and how its bits are read. `int` = 4 bytes · `int8_t` = 1 byte (−128..127) · `uint8_t` = 1 byte (0..255).',
        '150 in binary is `1001 0110`. In an `int8_t` the first bit means *negative*, so the same 8 bits read as **−106**. That’s why I looked left.',
        'C doesn’t stop you. It **wraps** the value silently — only the compiler’s yellow warning told you.',
        '`energy = energy + boost;` reads the box, adds, and writes the result back into the same box. Short form: `energy += boost;`'
      ],
      fields: ['look_x', 'eye_open']
    },
    quiz: {
      q: '`uint8_t c = 260;` — what does c hold?',
      options: ['260', '255', '4', 'The program crashes'],
      answer: 2,
      why: 'uint8_t holds 0..255. 260 needs 9 bits (1 0000 0100). Only the last 8 bits fit: 0000 0100 = 4. It wraps like a car’s odometer.'
    }
  },

  // ===== 3 · if / else =====
  {
    id: 'battery', topic: 'if / else', title: 'Battery Saver', icon: '⚡',
    brief: [
      'My battery is draining! When it gets low I must save power, or I’ll shut down in the middle of class.',
      '`read_battery()` tells you my level from 0 to 100. Drag the **Battery** slider in the mission card to change it.',
      'Low battery → sleep with red eyes. Middle → calm, yellow eyes. Full → happy and green.',
      'Careful: I’ll test your code myself with many battery values, including the tricky edges.'
    ],
    goal: 'Choose my mood and eye colour from the battery level with if / else if / else.',
    intro: { mood: 4, eye_color: 4, message: 'Battery 18%' },
    sensors: { battery: { label: 'Battery', min: 0, max: 100, value: 45, unit: '%' } },
    starter: code(String.raw`
// Mission 3 · Battery Saver
// read_battery() gives my battery level: 0..100 %.
// Drag the Battery slider in the mission card, then Run.
#include <string.h>


int main() {
    int battery = read_battery();
    put_str("battery = "); put_nbr(battery); put_str("%\n");
    strcpy(face.message, "Battery");

    if (battery < 20) {
        face.mood = MOOD_SLEEP;          // save power!
        face.eye_color = COLOR_RED;
    }
    // TODO: else if battery is under 60 ->  MOOD_NEUTRAL, COLOR_YELLOW
    // TODO: else (60 or more)            ->  MOOD_HAPPY,   COLOR_GREEN

    return 0;
}
`),
    solution: code(String.raw`
#include <string.h>

int main() {
    int battery = read_battery();
    put_str("battery = "); put_nbr(battery); put_str("%\n");
    strcpy(face.message, "Battery");
    if (battery < 20) {
        face.mood = MOOD_SLEEP;
        face.eye_color = COLOR_RED;
    } else if (battery < 60) {
        face.mood = MOOD_NEUTRAL;
        face.eye_color = COLOR_YELLOW;
    } else {
        face.mood = MOOD_HAPPY;
        face.eye_color = COLOR_GREEN;
    }
    return 0;
}
`),
    objectives: [
      { short: 'Low', text: 'Low battery (0–19): sleep + red eyes', cases: [0, 7, 19].map(bat), expect: batteryRule },
      { short: 'Middle', text: 'Middle (20–59): neutral + yellow eyes', cases: [35, 50].map(bat), expect: batteryRule },
      { short: 'Full', text: 'Full (60–100): happy + green eyes', cases: [75, 100].map(bat), expect: batteryRule },
      { short: 'Edges', text: 'Exactly on the edges: 20, 59 and 60', cases: [20, 59, 60].map(bat), expect: batteryRule }
    ],
    hints: [
      'After the closing `}` of the first if, continue with `else if (battery < 60) { ... }`.',
      'The last part has no condition: `else { ... }` catches everything that is left (60 and more).',
      'The structure is: `if (battery < 20) { … } else if (battery < 60) { … } else { … }` — 2 lines inside each block.'
    ],
    learn: {
      title: 'if, else if, else: one path only',
      points: [
        '`if (condition) { … }` runs the block only when the condition is true (not 0).',
        '`else if` is checked only when everything above it was false. In an if / else if / else chain **exactly one** block runs.',
        '`<` or `<=` decides what happens exactly on the edge. Good testers always try the edges: 19, 20, 59, 60.',
        'I tested your code automatically with 10 battery values. Real programmers do the same: it’s called **unit testing**.',
        'Try it: wrap your code in `while (1) { … sleep_ms(200); }` and drag the slider while it runs.'
      ],
      fields: ['mood', 'eye_color']
    },
    quiz: {
      q: 'With `if (b < 20) {A} else if (b < 60) {B} else {C}` — which block runs when b is 20?',
      options: ['A', 'B', 'C', 'A and B'],
      answer: 1,
      why: '20 < 20 is false, so A is skipped. 20 < 60 is true, so B runs — and C is never checked.'
    }
  },

  // ===== 4 · for loop =====
  {
    id: 'radar', topic: 'Loops: for', title: 'Radar Sweep', icon: '◎',
    brief: [
      'Scanner mode! I need to sweep my eyes across the whole room: from far left (−100) to far right (100), in steps of 10.',
      'That’s 21 positions. The code so far does it by hand… three lines done, eighteen to go. Boring!',
      'A `for` loop does the same thing again and again, with a counter that changes each time.',
      'Replace the copy-paste with one loop.'
    ],
    goal: 'Sweep look_x from −100 to 100 in steps of 10 with one for loop.',
    intro: { eye_color: 1, look_x: -100, message: 'SCANNER' },
    starter: code(String.raw`
// Mission 4 · Radar Sweep
// look_x: -100 = far left, 0 = center, 100 = far right
#include <string.h>


int main() {
    strcpy(face.message, "SCANNING...");
    face.eye_color = COLOR_GREEN;

    // By hand... this needs 21 lines like these!
    face.look_x = -100;  sleep_ms(80);
    face.look_x = -90;   sleep_ms(80);
    face.look_x = -80;   sleep_ms(80);

    // TODO: delete the 3 lines above and write ONE for loop:
    //   for (int x = -100; x <= 100; x = x + 10) {
    //       ...
    //   }

    face.look_x = 0;
    strcpy(face.message, "ROOM CLEAR");
    return 0;
}
`),
    solution: code(String.raw`
#include <string.h>

int main() {
    strcpy(face.message, "SCANNING...");
    face.eye_color = COLOR_GREEN;
    for (int x = -100; x <= 100; x = x + 10) {
        face.look_x = x;
        sleep_ms(80);
    }
    face.look_x = 0;
    strcpy(face.message, "ROOM CLEAR");
    return 0;
}
`),
    objectives: [
      { short: '21 angles', text: 'Visit all 21 angles in order: −100, −90, … 90, 100',
        check: function (r) {
          var preds = [];
          for (var x = -100; x <= 100; x += 10) preds.push((function (x) { return function (f) { return f.look_x === x; }; })(x));
          var s = H.seq(r, preds);
          if (s.ok) return true;
          var want = -100 + s.done * 10;
          return s.done === 20 ? 'The sweep never reached 100. Check the condition: < or <= ?' : 'The sweep got ' + s.done + ' angle' + (s.done === 1 ? '' : 's') + ' right, then ' + want + ' never came.';
        } },
      { short: 'One loop', text: 'Use one `for` loop, not 21 copied lines',
        check: function (r) {
          if (!/\bfor\s*\(/.test(r.code)) return 'There is no for loop yet.';
          var n = count(/look_x\s*=/, r.code);
          return n <= 2 || 'There are still ' + n + ' lines that set look_x. Delete the hand-written ones.';
        } },
      { short: 'Visible', text: 'Slow enough to see: the sweep takes at least 1 second',
        check: function (r) {
          var a = H.find(r, function (f) { return f.look_x === -100; }), b = H.find(r, function (f) { return f.look_x === 100; }, a + 1);
          if (a < 0 || b < 0) return 'Finish the sweep first.';
          var ms = r.frames[b].t - r.frames[a].t;
          return ms >= 1000 || 'The sweep took ' + Math.round(ms) + ' ms. Put sleep_ms(80) inside the loop.';
        } },
      { short: 'Room clear', text: 'End looking straight ahead with “ROOM CLEAR”',
        check: function (r) { var f = H.last(r); return (f.message === 'ROOM CLEAR' && f.look_x === 0) || 'At the end look_x should be 0 and the message "ROOM CLEAR".'; } }
    ],
    hints: [
      'A for loop has 3 parts: `for (int x = -100; x <= 100; x = x + 10)`. Start, keep going while…, step.',
      'Inside the loop’s `{ }` put two lines: one that sets `face.look_x` to the counter `x`, and a `sleep_ms(80);`.',
      '`for (int x = -100; x <= 100; x = x + 10) { face.look_x = x; sleep_ms(80); }` — then delete the 3 hand-written lines.'
    ],
    learn: {
      title: 'A for loop = counter + repeat',
      points: [
        '`for (start; condition; step) { body }` — start runs once; the condition is checked **before** every turn; the step runs **after** every turn.',
        'Your loop ran 21 times: x = −100, −90, … 100. With `x < 100` the last angle would be missing: the famous **off-by-one** bug.',
        'Press **Step** (F10) to watch it: the editor highlights the condition and the step separately.',
        '`sleep_ms(80)` matters: without it the whole loop finishes in microseconds and you only see the end.'
      ],
      fields: ['look_x']
    },
    quiz: {
      q: '`for (int i = 0; i < 5; i++) { … }` — how many times does the body run?',
      options: ['4', '5', '6', 'Forever'],
      answer: 1,
      why: 'i takes the values 0, 1, 2, 3, 4 — five turns. When i becomes 5, `i < 5` is false and the loop stops.'
    }
  },

  // ===== 5 · while + if: an event loop =====
  {
    id: 'tickle', topic: 'Loops: while', title: 'Tickle Test', icon: '✋',
    live: true,
    brief: [
      'Confession: I’m ticklish. Very.',
      'Robots never stop listening, so my program runs in a loop that **never ends**: wait for a touch, react, repeat.',
      'Poke my eye and I get annoyed. Tickle a cheek and I giggle. Tap my forehead and I’m surprised.',
      'Write the reactions — then test me with your own hands. Click my face!'
    ],
    goal: 'React to every touch inside a while (1) loop, and count the touches.',
    intro: { mood: 1, message: 'Touch me!' },
    starter: code(String.raw`
// Mission 5 · Tickle Test
// Run it, then touch my face: click the virtual robot (or touch the real one).
//   eyes · cheeks (bottom corners) · forehead (anywhere else)
#include <string.h>


int main() {
    int count = 0;
    strcpy(face.message, "Touch me!");

    while (1) {                        // forever: robots never stop listening
        int t = wait_touch();          // pauses here until you touch me
        put_str("touch code "); put_nbr(t); put_str("\n");

        if (t == TOUCH_EYE_LEFT || t == TOUCH_EYE_RIGHT) {
            face.mood = MOOD_ANNOYED;
        }
        // TODO 1: else if a cheek (TOUCH_CHEEK_LEFT or TOUCH_CHEEK_RIGHT) -> MOOD_HAPPY
        // TODO 2: else (the forehead)                                     -> MOOD_SURPRISED

        // TODO 3: count the touches and show the number:
        //   count++;
        //   face.message[0] = '0' + count;   // a digit is a char: '0' + 3 is '3'
        //   face.message[1] = '\0';

        sleep_ms(700);
        face.mood = MOOD_NEUTRAL;      // calm down
    }
}
`),
    solution: code(String.raw`
#include <string.h>

int main() {
    int count = 0;
    strcpy(face.message, "Touch me!");
    while (1) {
        int t = wait_touch();
        if (t == TOUCH_EYE_LEFT || t == TOUCH_EYE_RIGHT) {
            face.mood = MOOD_ANNOYED;
        } else if (t == TOUCH_CHEEK_LEFT || t == TOUCH_CHEEK_RIGHT) {
            face.mood = MOOD_HAPPY;
        } else {
            face.mood = MOOD_SURPRISED;
        }
        count++;
        face.message[0] = '0' + count % 10;
        face.message[1] = '\0';
        sleep_ms(700);
        face.mood = MOOD_NEUTRAL;
    }
}
`),
    testTouches: [2, 4, 1, 5, 3],
    objectives: [
      { short: 'Eye → annoyed', text: 'Poke my eye → annoyed',
        check: function (r) { return H.reacted(r, [2, 3], 2) || (H.touches(r, [2, 3]) ? 'You touched an eye, but I didn’t get annoyed.' : 'Click one of my eyes.'); } },
      { short: 'Cheek → happy', text: 'Tickle a cheek (bottom corners) → happy',
        check: function (r) { return H.reacted(r, [4, 5], 1) || (H.touches(r, [4, 5]) ? 'You tickled a cheek, but I didn’t get happy.' : 'Click one of my cheeks (bottom-left or bottom-right corner).'); } },
      { short: 'Forehead → surprised', text: 'Tap my forehead (anywhere else) → surprised',
        check: function (r) { return H.reacted(r, [1], 3) || (H.touches(r, [1]) ? 'You tapped my forehead, but I wasn’t surprised.' : 'Click my face somewhere that is not an eye or a cheek.'); } },
      { short: 'Counter', text: 'Count the touches and show the number (3 or more)',
        check: function (r) {
          var ev = r.events.filter(function (e) { return e.type === 'touch'; });
          for (var k = 2; k < ev.length; k++) {
            var end = k + 1 < ev.length ? ev[k + 1].fi : r.frames.length, re = new RegExp('(^|\\D)' + (k + 1) + '(\\D|$)');
            for (var i = ev[k].fi; i < end; i++) if (re.test(r.frames[i].f.message)) return true;
          }
          return ev.length < 3 ? 'Touch me at least 3 times.' : 'The message doesn’t show the number of touches.';
        } }
    ],
    rules: [
      { require: /\bwhile\s*\(/, msg: 'Keep the while loop.' },
      { require: /\bwait_touch\s*\(/, msg: 'Use wait_touch() to wait for a touch.' }
    ],
    hints: [
      'Continue the if with `else if (t == TOUCH_CHEEK_LEFT || t == TOUCH_CHEEK_RIGHT) { … }`. `||` means OR.',
      'The last `else { face.mood = MOOD_SURPRISED; }` catches every other touch.',
      'For the counter: after the if/else chain add `count++;` then `face.message[0] = \'0\' + count;` and `face.message[1] = \'\\0\';` — a digit is just a char. Then Run and click me!'
    ],
    learn: {
      title: 'while (1): the event loop',
      points: [
        '`while (condition) { … }` repeats as long as the condition is true. `while (1)` never ends: this is an **event loop**, the heart of every robot, game and phone app.',
        '`wait_touch()` pauses the loop until something happens, so nothing is wasted while nobody touches me.',
        '`||` means OR: the block runs if either side is true.',
        '`count` survives between turns because it was declared **before** the loop. A variable declared inside the loop would start again at 0 every turn.'
      ],
      fields: ['mood', 'message']
    },
    quiz: {
      q: 'What does `while (1) { … }` do?',
      options: ['Runs once', 'Runs forever, until the program is stopped', 'Runs for 1 second', 'It’s an error: 1 isn’t a condition'],
      answer: 1,
      why: 'In C any number that isn’t 0 means true. 1 is always true, so the loop never stops by itself — exactly what a robot needs.'
    }
  },

  // ===== 6 · arrays =====
  {
    id: 'dance', topic: 'Arrays', title: 'Dance Playlist', icon: '♫',
    brief: [
      'Party time! I learned a dance with 6 moves. Each move is a mood plus an eye colour.',
      'Writing 6 moves as 12 separate lines is messy. Instead, store them in **arrays**: one row of boxes for the moods, one for the colours.',
      'Then one loop plays the whole playlist. Want a 7th move? Change the data, not the code.',
      'The moves are in the mission card. Let’s dance!'
    ],
    goal: 'Fill two arrays with the 6 moves and play them in order with one loop.',
    intro: { mood: 1, eye_color: 2, message: 'DANCE?' },
    moves: [[1, 2], [3, 5], [2, 4], [4, 7], [1, 1], [0, 0]],
    starter: code(String.raw`
// Mission 6 · Dance Playlist
// An array is a row of boxes side by side. moods[0] is the first one.
// The 6 moves are shown in the mission card.
#include <string.h>


uint8_t moods[6]  = { MOOD_HAPPY, MOOD_SURPRISED, 0, 0, 0, 0 };
uint8_t colors[6] = { COLOR_PINK, COLOR_YELLOW,   0, 0, 0, 0 };

int main() {
    strcpy(face.message, "DANCE!");

    // TODO 1: fill in moves 2, 3, 4 and 5 in both arrays (see the card)

    // TODO 2: play all 6 moves with ONE loop:
    //   for (int i = 0; i < 6; i++) {
    //       face.mood = moods[i];
    //       face.eye_color = colors[i];
    //       sleep_ms(500);
    //   }

    return 0;
}
`),
    solution: code(String.raw`
#include <string.h>

uint8_t moods[6]  = { MOOD_HAPPY, MOOD_SURPRISED, MOOD_ANNOYED, MOOD_SLEEP, MOOD_HAPPY, MOOD_NEUTRAL };
uint8_t colors[6] = { COLOR_PINK, COLOR_YELLOW, COLOR_RED, COLOR_PURPLE, COLOR_GREEN, COLOR_CYAN };
int main() {
    strcpy(face.message, "DANCE!");
    for (int i = 0; i < 6; i++) {
        face.mood = moods[i];
        face.eye_color = colors[i];
        sleep_ms(500);
    }
    return 0;
}
`),
    objectives: [
      { short: '6 moves', text: 'Dance all 6 moves in the right order',
        check: function (r, H, m) {
          var s = H.seq(r, m.moves.map(function (mv) { return function (f) { return f.mood === mv[0] && f.eye_color === mv[1]; }; }));
          if (s.ok) return true;
          var mv = m.moves[s.done];
          return 'Move ' + s.done + ' (' + MOODS[mv[0]] + ' + ' + COLORS[mv[1]] + ') never appeared' + (s.done ? ' after move ' + (s.done - 1) : '') + '.';
        } },
      { short: 'Loop + arrays', text: 'Play them with one loop that reads `moods[i]` and `colors[i]`',
        check: function (r) {
          if (!/\b(for|while)\b/.test(r.code)) return 'There is no loop yet.';
          return (/\bmoods\s*\[\s*[A-Za-z_]\w*\s*\]/.test(r.code) && /\bcolors\s*\[\s*[A-Za-z_]\w*\s*\]/.test(r.code)) || 'Read the arrays with a variable index, like moods[i].';
        } },
      { short: 'In rhythm', text: 'Hold every move for a moment (the dance takes ≥ 1.5 s)',
        check: function (r, H, m) {
          var s = H.seq(r, m.moves.map(function (mv) { return function (f) { return f.mood === mv[0] && f.eye_color === mv[1]; }; }));
          if (!s.ok) return 'Finish the dance first.';
          var ms = r.frames[s.at[5]].t - r.frames[s.at[0]].t;
          return ms >= 1500 || 'The dance took ' + Math.round(ms) + ' ms. Add sleep_ms(500) inside the loop.';
        } },
      { short: 'Inside the array', final: true, text: 'Never go past the end of an array',
        check: function (r) { return !r.error || 'The program stopped: ' + r.error.message; } }
    ],
    hints: [
      'Fill the zeros with names: move 2 is `MOOD_ANNOYED` + `COLOR_RED`, move 3 is `MOOD_SLEEP` + `COLOR_PURPLE`…',
      'The loop is already written in the comment of TODO 2. Remove the `//` in front of those 5 lines.',
      'moods: `{ MOOD_HAPPY, MOOD_SURPRISED, MOOD_ANNOYED, MOOD_SLEEP, MOOD_HAPPY, MOOD_NEUTRAL }` · colors: `{ COLOR_PINK, COLOR_YELLOW, COLOR_RED, COLOR_PURPLE, COLOR_GREEN, COLOR_CYAN }`'
    ],
    learn: {
      title: 'Arrays: boxes in a row',
      points: [
        'An **array** is N boxes of the same type, side by side in memory. `uint8_t moods[6]` = 6 bytes in a row.',
        '`moods[i]` means: start at `moods` and skip `i` boxes. That’s why the first box is `[0]` and the last is `[5]`.',
        '`moods[6]` doesn’t exist — but C would quietly read the next thing in memory: `colors[0]`. Open the **Memory** tab and look at Globals: the two arrays sit right next to each other.',
        'Data in an array + one loop = a playlist of any length. That’s how music players, animations and games work.'
      ],
      fields: ['mood', 'eye_color']
    },
    quiz: {
      q: '`uint8_t a[6];` — which is the LAST box?',
      options: ['a[6]', 'a[5]', 'a[0]', 'a[-1]'],
      answer: 1,
      why: 'Counting starts at 0, so 6 boxes are a[0] … a[5]. a[6] is already outside the array.'
    }
  },

  // ===== 7 · struct =====
  {
    id: 'backup', topic: 'Structs', title: 'Backup Plan', icon: '⧉',
    brief: [
      'I love my look right now. Pink eyes, a little smile, chin up.',
      'But the engineers want to test **hacker mode** on me for two seconds. Afterwards I want my look back — every single byte of it.',
      '`face` is a **struct**: 8 fields packed into one block of 23 bytes. And a struct can be copied in one go.',
      'Save me before the test. Restore me after it.'
    ],
    goal: 'Copy the whole face into a backup variable, then restore it with one line.',
    intro: { mood: 1, eye_color: 2, look_y: -40, message: 'I am ShifraBot' },
    starter: code(String.raw`
// Mission 7 · Backup Plan
// face is a struct: a block of 23 bytes. Face is its type.
#include <string.h>


int main() {
    // My favourite look:
    strcpy(face.message, "I am ShifraBot");
    face.mood = MOOD_HAPPY;
    face.eye_color = COLOR_PINK;
    face.look_y = -40;
    sleep_ms(1000);

    // TODO 1: save the WHOLE face in a new variable of type Face
    //         (one line:  Face backup = face; )

    // --- the test ---
    face.mood = MOOD_HACKER;
    strcpy(face.message, "TEST MODE");
    face.eye_color = COLOR_GREEN;
    face.look_y = 0;
    sleep_ms(2500);

    // TODO 2: restore everything with ONE line

    // TODO 3: print how many bytes a Face takes:
    //   printf("%d bytes\n", (int)sizeof(Face));
    return 0;
}
`),
    solution: code(String.raw`
#include <stdio.h>
#include <string.h>

int main() {
    strcpy(face.message, "I am ShifraBot");
    face.mood = MOOD_HAPPY;
    face.eye_color = COLOR_PINK;
    face.look_y = -40;
    sleep_ms(1000);
    Face backup = face;
    face.mood = MOOD_HACKER;
    strcpy(face.message, "TEST MODE");
    face.eye_color = COLOR_GREEN;
    face.look_y = 0;
    sleep_ms(2500);
    face = backup;
    printf("%d bytes\n", (int)sizeof(Face));
    return 0;
}
`),
    objectives: [
      { short: 'Test mode', text: 'The hacker test runs',
        check: function (r) { return H.find(r, function (f) { return f.mood === 5; }) >= 0 || 'Keep the test part of the code.'; } },
      { short: 'All 23 bytes back', text: 'Afterwards everything is back — all 23 bytes',
        check: function (r) {
          var h = H.find(r, function (f) { return f.mood === 5; });
          if (h < 1) return 'Run the test first.';
          var fav = r.frames[h - 1].b, now = r.frames[r.frames.length - 1].b, diff = [];
          Face.FIELDS.forEach(function (fd) {
            for (var i = fd.offset; i < fd.offset + fd.size; i++) if (fav[i] !== now[i]) { diff.push(fd.name); break; }
          });
          return !diff.length || 'Still different from before the test: ' + diff.join(', ') + '.';
        } },
      { short: 'One copy', text: 'Restore with ONE struct copy, not field by field',
        check: function (r) {
          if (!/\bFace\s+[A-Za-z_]\w*/.test(r.code)) return 'Make a variable of type Face, like Face backup = face;';
          return /(^|[^.\w>])face\s*=\s*[A-Za-z_]\w*\s*;/.test(r.code) || 'Copy the backup back in one line: face = backup;';
        } },
      { short: 'sizeof = 23', text: 'Print `sizeof(Face)`',
        check: function (r) { return (/sizeof\s*\(\s*(Face|face)\s*\)/.test(r.code) && /\b23\b/.test(r.out)) || 'Print sizeof(Face) — it should say 23.'; } }
    ],
    hints: [
      'A struct variable is declared like any other: `TYPE name = value;` — the type is `Face`, the value is `face`.',
      'Copying back works the same way, the other direction: `face = backup;`',
      'TODO 1: `Face backup = face;` · TODO 2: `face = backup;` · TODO 3: remove the `//` in front of the printf.'
    ],
    learn: {
      title: 'A struct is one block of memory',
      points: [
        'A **struct** groups different variables into one block: `Face` = message (16) + 7 single bytes = **23 bytes**.',
        '`Face backup = face;` copies all 23 bytes at once into a new variable on the **stack**. Find `backup` in the Memory tab, under `main()`.',
        'Changing `face` afterwards doesn’t touch `backup`: they are two separate blocks.',
        '`sizeof(Face)` asks the compiler how many bytes a type takes. Programs use it to copy, send and save structs — ShifraBot sends exactly these 23 bytes over WiFi.'
      ],
      fields: ['message', 'mood', 'look_y', 'eye_color']
    },
    quiz: {
      q: '`Face copy = face;  copy.mood = MOOD_ANNOYED;` — what happens to the robot?',
      options: ['It becomes annoyed', 'Nothing: copy is a separate block of 23 bytes', 'Both face and copy change', 'Compile error'],
      answer: 1,
      why: '`copy` is a new block of memory with the same bytes. Changing it doesn’t touch `face` at 0x1000, which is the only one the robot reads.'
    }
  },

  // ===== 8 · pointers =====
  {
    id: 'surgeon', topic: 'Pointers', title: 'Byte Surgeon', icon: '✚',
    brief: [
      'Bad news, doctor. My field names `.mood` and `.eye_color` are **locked**. Code can’t use them in this mission.',
      'Good news: names are only for humans. The CPU knows each field by its **address**: `face` starts at `0x1000`, `mood` is byte 16, `eye_color` is byte 20.',
      'A **pointer** is a variable that holds an address. With it you can reach any byte.',
      'Operate on me: surprised face, purple eyes — and a wink done by a function that gets my address.'
    ],
    goal: 'Change mood and eye_color through a pointer, and write a function that takes a Face *.',
    intro: { mood: 3, message: 'Operating...' },
    starter: code(String.raw`
// Mission 8 · Byte Surgeon
// RULE: you may NOT write .mood or .eye_color (not even ->mood).
// Reach them through their address.
//
//  face @ 0x1000:  +0..15 message | +16 mood | +17 look_x | +18 look_y
//                  +19 eye_open | +20 eye_color | +21 brightness | +22 effect
#include <stdio.h>
#include <string.h>


void wink(Face *f) {
    // TODO 3: through the pointer f, set the effect field to FX_WINK_L
}

int main() {
    uint8_t *p = (uint8_t *)&face;     // p holds the address of face's first byte
    printf("face lives at %p\n", p);
    strcpy(face.message, "Operating...");
    sleep_ms(1000);

    // TODO 1: make me surprised: mood is byte 16  ->  p[16] = MOOD_SURPRISED;
    // TODO 2: purple eyes: eye_color is byte 20

    sleep_ms(800);
    wink(&face);                       // pass the ADDRESS of face
    return 0;
}
`),
    solution: code(String.raw`
#include <stdio.h>
#include <string.h>

void wink(Face *f) {
    f->effect = FX_WINK_L;
}
int main() {
    uint8_t *p = (uint8_t *)&face;
    printf("face lives at %p\n", p);
    strcpy(face.message, "Operating...");
    sleep_ms(1000);
    p[16] = MOOD_SURPRISED;
    p[20] = COLOR_PURPLE;
    sleep_ms(800);
    wink(&face);
    return 0;
}
`),
    objectives: [
      { short: 'Surprised', text: 'Surprised — through the pointer (byte 16)',
        check: function (r) { var v = H.last(r).mood; return v === 3 || 'mood is ' + H.mood(v) + '. Write MOOD_SURPRISED into byte 16.'; } },
      { short: 'Purple eyes', text: 'Purple eyes — through the pointer (byte 20)',
        check: function (r) { var v = H.last(r).eye_color; return v === 7 || 'eye_color is ' + H.color(v) + '. Write COLOR_PURPLE into byte 20.'; } },
      { short: 'wink(&face)', text: '`wink()` changes the real face through its `Face *` parameter',
        check: function (r) {
          if (!/\b\w+\s*\(\s*(const\s+)?Face\s*\*\s*\w+\s*\)/.test(r.code)) return 'wink must take a Face * parameter.';
          return (H.last(r).effect & 2) !== 0 || 'The left eye isn’t winking. Inside wink, use f->effect.';
        } }
    ],
    rules: [
      { forbid: /(\.|->)\s*(mood|eye_color)\b/, msg: 'Locked: .mood and .eye_color can’t be used in this mission. Use the pointer p.' }
    ],
    hints: [
      '`p` points to byte 0 of face. `p[16]` is the byte 16 places further: that’s mood.',
      'TODO 1: `p[16] = MOOD_SURPRISED;` · TODO 2: same idea with byte 20 and `COLOR_PURPLE`.',
      'Inside wink: `f->effect = FX_WINK_L;` — the arrow follows the pointer to the struct and picks a field.'
    ],
    learn: {
      title: 'Pointers hold addresses',
      points: [
        'A **pointer** is a variable that holds an address. `&face` gives `0x1000`, the address of face’s first byte.',
        '`p[16]` means *the byte 16 places after p*: 0x1000 + 16 = **0x1010** = mood. It’s the same as `*(p + 16)`.',
        '`wink(&face)` gives the function the **address**, so it works on the real face. `f->effect` is short for `(*f).effect`.',
        'Field names are a friendly way to say “offset 16”. The CPU only ever sees addresses.'
      ],
      fields: ['mood', 'eye_color', 'effect']
    },
    quiz: {
      q: 'Why does `wink(&face)` change the robot, while a function `wink2(Face f)` would not?',
      options: ['wink2 gets a copy of the 23 bytes; wink gets the address of the real ones', 'Pointers are faster', 'wink2 is missing a return', 'There is no difference'],
      answer: 0,
      why: 'Passing a struct makes a copy on the stack — changes stay in the copy. Passing its address lets the function reach the original.'
    }
  },

  // ===== 9 · bit operations =====
  {
    id: 'signals', topic: 'Bits', title: 'Secret Signals', icon: '⚑',
    brief: [
      'Psst. I need to send a secret signal to the robot in the next classroom.',
      '`face.effect` is ONE byte, but inside it are **8 switches** — bits. Bit 0 is the blush, bit 1 winks the left eye, bit 2 winks the right eye.',
      'The signal has 3 steps: blush + left wink · blush off but keep the wink · flip the right wink.',
      'Overwriting the whole byte would destroy the other switches. Use the bit tools: `|`, `&`, `~`, `^`.'
    ],
    goal: 'Send 0x03 → 0x02 → 0x06 by changing single bits with |, & ~ and ^.',
    intro: { effect: 3, message: 'Signal...' },
    starter: code(String.raw`
// Mission 9 · Secret Signals
// effect is 8 switches in one byte:
//   FX_BLUSH  = 0x01 = 0000 0001
//   FX_WINK_L = 0x02 = 0000 0010
//   FX_WINK_R = 0x04 = 0000 0100
#include <stdio.h>
#include <string.h>


int main() {
    face.effect = 0;
    strcpy(face.message, "Signal...");
    sleep_ms(600);

    // Step 1: turn ON blush and the left wink  (use |)
    face.effect = face.effect | FX_BLUSH;
    // TODO: also turn on FX_WINK_L
    sleep_ms(1000);

    // Step 2: turn OFF the blush, keep the wink  (use & and ~)
    // TODO
    sleep_ms(1000);

    // Step 3: FLIP the right wink  (use ^)
    // TODO
    sleep_ms(1000);

    printf("effect = 0x%02X\n", face.effect);
    return 0;
}
`),
    solution: code(String.raw`
#include <stdio.h>
#include <string.h>

int main() {
    face.effect = 0;
    strcpy(face.message, "Signal...");
    sleep_ms(600);
    face.effect = face.effect | FX_BLUSH;
    face.effect |= FX_WINK_L;
    sleep_ms(1000);
    face.effect &= ~FX_BLUSH;
    sleep_ms(1000);
    face.effect ^= FX_WINK_R;
    sleep_ms(1000);
    printf("effect = 0x%02X\n", face.effect);
    return 0;
}
`),
    objectives: [
      { short: '0x03', text: 'Signal 1: blush + left wink → `0000 0011`',
        check: function (r) { return H.find(r, function (f) { return f.effect === 3; }) >= 0 || 'effect never became 0x03.'; } },
      { short: '0x02', text: 'Signal 2: blush off, wink kept → `0000 0010`',
        check: function (r) { return H.seq(r, [fx(3), fx(2)]).ok || 'After 0x03, effect never became 0x02.'; } },
      { short: '0x06', text: 'Signal 3: right wink flipped on → `0000 0110`',
        check: function (r) { return (H.seq(r, [fx(3), fx(2), fx(6)]).ok && H.last(r).effect === 6) || 'After 0x02, effect should end as 0x06.'; } },
      { short: 'Bit tools', text: 'Use `|`, `& ~` and `^` — never overwrite the whole byte',
        check: function (r) {
          var bad = overwrite(r.code);
          if (bad) return 'effect = ' + bad + ' overwrites all 8 switches. Change single bits instead.';
          if (!/(^|[^|])\|([^|]|$)/.test(r.code)) return 'Use | to turn a bit on.';
          if (!/&\s*=?\s*~/.test(r.code)) return 'Use & ~ to turn a bit off.';
          return /\^/.test(r.code) || 'Use ^ to flip a bit.';
        } }
    ],
    hints: [
      'Turning on works like the line above it: `face.effect = face.effect | FX_WINK_L;` — or shorter: `face.effect |= FX_WINK_L;`',
      '`~FX_BLUSH` is `1111 1110`: every bit on except the blush. AND-ing with it clears only that bit: `face.effect &= ~FX_BLUSH;`',
      'Step 3: `face.effect ^= FX_WINK_R;` — XOR flips the bit: 0 becomes 1, 1 becomes 0.'
    ],
    learn: {
      title: 'One byte, eight switches',
      points: [
        '`effect` is one byte but 8 on/off switches. `FX_BLUSH` = `0000 0001`, `FX_WINK_L` = `0000 0010`, `FX_WINK_R` = `0000 0100`.',
        '`x |= BIT` turns a bit **on** · `x &= ~BIT` turns it **off** · `x ^= BIT` **flips** it · `if (x & BIT)` **tests** it.',
        'Your signal: `0000 0011` → `0000 0010` → `0000 0110`. The other 5 bits were never touched.',
        'Real hardware works exactly like this: the ESP32 inside ShifraBot is full of registers where each bit switches a pin, a timer or the WiFi radio.'
      ],
      fields: ['effect']
    },
    quiz: {
      q: 'Which line turns OFF only the blush bit and keeps every other bit?',
      options: ['effect = 0;', 'effect &= ~FX_BLUSH;', 'effect |= ~FX_BLUSH;', 'effect ^= 0xFF;'],
      answer: 1,
      why: '~FX_BLUSH is 1111 1110. AND keeps every bit that is 1 in both, so only the blush bit becomes 0.'
    }
  },

  // ===== 10 · buffer overflow =====
  {
    id: 'overflow', topic: 'Buffer overflow', title: 'The Overflow', icon: '☠',
    brief: [
      'Final mission. This one is serious.',
      'My mood is **locked**: your code may not name it. No `mood`, no `MOOD_`, no pointers. Totally safe… right?',
      'But in memory, `message[16]` sits right before `mood`. And `strcpy` copies until it finds a `\\0` — it **never checks** if the text fits.',
      'Break in: put me in hacker mode (mood 5) with nothing but a long text. Then patch the hole so the same attack can’t hurt me again.'
    ],
    goal: 'Overflow face.message to reach mood, then copy the same attack safely.',
    intro: { mood: 5, effect: 0x10, message: 'LOCKED' },
    starter: code(String.raw`
// Mission 10 · The Overflow
// RULE: mood is LOCKED. Your code may not contain the word mood, any MOOD_
//       constant, pointers (*), &face, or face.message[...].
//
//   face:  message[0] ... message[15] | mood | look_x | ...
//          <------- 16 bytes -------->  byte 16
//
// strcpy() copies until the \0 and NEVER checks if the text fits.
// "\x05" inside a string is ONE character with the value 5 (= hacker mode).
#include <stdio.h>
#include <string.h>


int main() {
    char attack[] = "Hello";          // TODO 1: make the attack: 16 characters, then \x05

    // PART 1 — the attack
    strcpy(face.message, attack);
    printf("attack: %d characters\n", (int)strlen(attack));
    sleep_ms(3000);

    // PART 2 — the patch: same attack, safe copy
    face_reset();
    // TODO 2: copy attack into face.message so it can NEVER write past the end:
    //   snprintf(face.message, sizeof(face.message), "%s", attack);

    return 0;
}
`),
    solution: code(String.raw`
#include <stdio.h>
#include <string.h>

int main() {
    char attack[] = "0123456789ABCDEF\x05";
    strcpy(face.message, attack);
    printf("attack: %d characters\n", (int)strlen(attack));
    sleep_ms(3000);
    face_reset();
    snprintf(face.message, sizeof(face.message), "%s", attack);
    return 0;
}
`),
    objectives: [
      { short: 'Break in', text: 'Part 1: reach hacker mode (mood 5) by overflowing `message`',
        check: function (r) {
          if (H.find(r, function (f) { return f.mood === 5; }) >= 0) return true;
          var m = /attack: (\d+)/.exec(r.out);
          return m ? 'Your attack has ' + m[1] + ' characters. Character number 17 lands on mood.' : 'mood never became 5.';
        } },
      { short: 'Patched', text: 'Part 2: the same attack copied again — mood stays 0',
        check: function (r) {
          var h = H.find(r, function (f) { return f.mood === 5; });
          if (h < 0) return 'Break in first.';
          var last = H.last(r);
          return (r.frames.length - 1 > h && last.mood === 0) || 'After the patch, mood is ' + H.mood(last.mood) + '.';
        } },
      { short: '15 + \\0', text: 'The patched message is the first 15 characters + `\\0`',
        check: function (r) {
          var h = H.find(r, function (f) { return f.mood === 5; });
          if (h < 0) return 'Break in first.';
          var want = String.fromCharCode.apply(null, r.frames[h].b.slice(0, 15)), last = H.last(r);
          return (last.message === want && last.mood === 0) || 'The message should be "' + want + '" (the text cut to fit, with room for the \\0).';
        } },
      { short: 'Safe copy', text: 'Use a copy that knows the size: `snprintf` or `strncpy`',
        check: function (r) { return /\b(snprintf|strncpy)\s*\(/.test(r.code) || 'Use snprintf(face.message, sizeof(face.message), "%s", attack);'; } }
    ],
    rules: [
      { forbid: /\bmood\b|MOOD_/, msg: 'Locked: no mood and no MOOD_ constants in this mission.' },
      { forbid: /\*/, msg: 'Locked: no pointers (*) in this mission.' },
      { forbid: /&\s*face\b/, msg: 'Locked: no &face in this mission.' },
      { forbid: /\bface\s*\.\s*message\s*\[/, msg: 'Locked: no face.message[...] — only whole-text copies.' }
    ],
    hints: [
      'Count: message holds characters 1 to 16. Character 17 is written into the next byte — mood.',
      'Write 16 normal characters and then `\\x05`, for example `"0123456789ABCDEF\\x05"`. Watch the Memory tab when it runs!',
      'For the patch, remove the `//` in front of the snprintf line. sizeof(face.message) is 16, so it writes at most 15 characters + the \\0.'
    ],
    learn: {
      title: 'Buffer overflow',
      points: [
        'A **buffer overflow** is writing past the end of an array. C doesn’t check: `strcpy` copies until the `\\0`, wherever that is.',
        'Your 17th character landed on byte 16 of face: `mood`. You changed a variable your code never named. Even the `\\0` landed somewhere: on `look_x`.',
        'Real attacks work exactly like this. In 1988 the Morris worm overflowed a buffer in a network program and spread to thousands of computers.',
        'The fix: always pass the size. `snprintf(dst, sizeof(dst), "%s", src)` cuts the text to fit and always ends it with `\\0`. The neighbours stay safe.'
      ],
      fields: ['message', 'mood', 'look_x']
    },
    quiz: {
      q: '`char message[16];` — what is the longest text strcpy can copy into it safely?',
      options: ['16 characters', '15 characters', '17 characters', 'Any length, C checks it'],
      answer: 1,
      why: 'A C string needs one extra byte for the \\0 at the end. 15 characters + \\0 = 16 bytes. A 16-character text writes its \\0 into the next variable.'
    }
  }
  ];

  // ---- helpers used by the mission data ----
  function bat(v) { return { label: 'battery = ' + v, sensors: { battery: v } }; }
  function batteryRule(f, c) {
    var b = c.sensors.battery, want = b < 20 ? [4, 4] : b < 60 ? [0, 5] : [1, 1];
    if (f.mood === want[0] && f.eye_color === want[1]) return true;
    return c.label + ' → ' + MOODS[f.mood] + ' + ' + COLORS[f.eye_color & 7] + ' eyes. Expected ' + MOODS[want[0]] + ' + ' + COLORS[want[1]] + '.';
  }
  function fx(v) { return function (f) { return f.effect === v; }; }
  // effect = <something that doesn't use effect>, except = 0
  function overwrite(c) {
    var re = /\beffect\s*=(?!=)\s*([^;]*);/g, m;
    while ((m = re.exec(c))) {
      var rhs = m[1].trim();
      if (rhs === '0' || /\beffect\b/.test(rhs)) continue;
      return rhs;
    }
    return null;
  }

  // ---------------- runs ----------------
  // A run is what a program did: frames (every distinct face), touch events, output, errors.
  function makeRun(src) {
    return { src: src, code: strip(src), frames: [], events: [], out: '', err: '', notes: [], finished: false, ended: false, error: null };
  }
  function addFrame(r, bytes, t) {
    var last = r.frames[r.frames.length - 1];
    if (last && sameBytes(last.b, bytes)) return false;
    r.frames.push({ b: new Uint8Array(bytes), f: Face.decode(bytes), t: t });
    if (r.frames.length > 6000) { r.frames.splice(1, 1000); r.events.forEach(function (e) { e.fi = Math.max(1, e.fi - 1000); }); }
    return true;
  }
  function sameBytes(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }

  // Run a program to the end without the screen: virtual clock, fixed sensors, scripted touches.
  function runHeadless(src, opts) {
    opts = opts || {};
    var r = makeRun(src), res = opts.files && SH.Linker && SH.Linker.isMulti(opts.files) ? SH.Linker.build(opts.files, opts.main || 'main.c') : SH.C.compile(src);
    if (opts.files) r.files = opts.files;
    if (!res.ok) { r.compileError = res.errors[0]; r.compileErrors = res.errors; r.ended = true; return r; }
    var clock = 0, sensors = opts.sensors || {}, touches = (opts.touches || []).slice();
    var vm = new SH.VM(res.program, {
      out: function (s, k) { if (k === 'note') { if (r.notes.length < 20) r.notes.push(s); } else if (k === 'stderr') { if (r.err.length < 20000) r.err += s; } else if (r.out.length < 20000) r.out += s; },
      args: opts.args,
      argv0: opts.argv0,
      now: function () { return clock; },
      sensor: function (n) { return sensors[n] != null ? sensors[n] : null; }
    });
    addFrame(r, vm.faceBytes(), 0);
    var g = vm.run(), val, it, steps = 0, max = opts.maxSteps || 2e6;
    try {
      for (;;) {
        it = g.next(val); val = undefined;
        if (vm.faceWritten) { vm.faceWritten = false; addFrame(r, vm.faceBytes(), clock); }
        if (it.done) { r.finished = true; r.ret = it.value; break; }
        if (it.value.t === 'sleep') clock += it.value.ms;
        else if (it.value.t === 'touch') {
          if (!touches.length) { r.waiting = true; break; }
          val = touches.shift();
          r.events.push({ type: 'touch', code: val, fi: r.frames.length, t: clock });
        }
        if (++steps > max || clock > 600000) { r.timeout = true; break; }
      }
    } catch (e) {
      if (!e.shifra) throw e;
      r.error = e;
      var w = res.program.segs && SH.Linker.where(res.program, e.pos);
      if (w) { r.error = Object.create(e); r.error.message = e.message; r.error.hint = e.hint; r.error.file = w.file; r.error.line = w.line; }
    }
    r.ended = true;
    r.vm = vm;
    r.leaks = vm.leaks();
    r.warnings = res.warnings;
    return r;
  }

  // ---------------- checking ----------------
  function norm(v) {
    if (v === true) return { ok: true };
    if (v === false || v == null) return { ok: false, why: '' };
    if (typeof v === 'string') return { ok: false, why: v };
    return { ok: !!v.ok, why: v.why || '' };
  }
  function checkRules(m, code) {
    return (m.rules || []).map(function (rule) {
      var ok = rule.forbid ? !rule.forbid.test(code) : rule.require.test(code);
      return { text: rule.msg, ok: ok, forbid: !!rule.forbid };
    });
  }
  // Re-run the program once per case of every case objective → {objectiveIndex: {ok, why, results[]}}
  function runCases(m, src) {
    var out = {};
    m.objectives.forEach(function (o, i) {
      if (!o.cases) return;
      var results = o.cases.map(function (c) {
        var r = runHeadless(src, { sensors: c.sensors, touches: c.touches });
        if (r.compileError) return { label: c.label, ok: false, why: 'The code doesn’t compile.' };
        if (r.error) return { label: c.label, ok: false, why: c.label + ' → the program stopped: ' + r.error.message };
        var v = norm(o.expect(H.last(r), c, r));
        return { label: c.label, ok: v.ok, why: v.why };
      });
      var bad = results.filter(function (x) { return !x.ok; });
      out[i] = { ok: !bad.length, why: bad.length ? bad[0].why : '', results: results };
    });
    return out;
  }
  // → {items[{text, short, state: ok|fail|pending, why}], rules[], done, passed, total}
  function evaluate(m, r, cases) {
    var rules = checkRules(m, r.code), rulesOk = rules.every(function (x) { return x.ok; });
    var items = m.objectives.map(function (o, i) {
      var it = { text: o.text, short: o.short, cases: !!o.cases };
      if (o.cases) {
        var c = cases && cases[i];
        if (!c) { it.state = 'pending'; it.why = 'Tested with ' + o.cases.length + ' values when your program ends.'; }
        else { it.state = c.ok ? 'ok' : 'fail'; it.why = c.why; it.results = c.results; }
        return it;
      }
      if (!r.frames.length || (o.final && !r.ended)) { it.state = 'pending'; return it; }
      var v;
      try { v = norm(o.check(r, H, m)); } catch (e) { v = { ok: false, why: '' }; if (typeof console !== 'undefined') console.error(e); }
      it.state = v.ok ? 'ok' : 'fail'; it.why = v.why;
      return it;
    });
    var passed = items.filter(function (x) { return x.state === 'ok'; }).length;
    var all = passed === items.length && rulesOk;
    // A normal mission is complete when the program ended cleanly; a live one (while (1)) as soon as everything passed.
    var done = all && (m.live ? true : (r.finished && !r.error));
    return { items: items, rules: rules, rulesOk: rulesOk, passed: passed, total: items.length, done: done };
  }

  SH.Missions = {
    list: MISSIONS, byId: function (id) { return MISSIONS.filter(function (m) { return m.id === id; })[0]; },
    H: H, strip: strip, makeRun: makeRun, addFrame: addFrame, runHeadless: runHeadless, runCases: runCases, evaluate: evaluate,
    hasCases: function (m) { return m.objectives.some(function (o) { return o.cases; }); },
    // ranks: the fraction of all course points (practices + build stages + exercises + mission stars)
    RANKS: [[0, 'Boot Loader'], [0.08, 'Byte Rookie'], [0.25, 'Loop Runner'], [0.45, 'Pointer Pilot'], [0.62, 'Bit Wizard'], [0.8, 'Memory Master'], [1, 'ShifraBot Hacker']]
  };
})();
