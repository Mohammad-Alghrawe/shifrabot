// ShifraBot — "Build your own ShifraBot".
// One file, shifrabot_mine.c, that the student grows from an EMPTY file, one stage per unit. Every new idea
// gets a job on the robot at once: variables hold the face state, types make every field one byte, a struct
// puts the 23 bytes in the robot's order, pointers make helpers, bits drive the effects… and in the end the
// robot draws the student's own struct, sent with face_send(&me, sizeof(me)).
// Each stage: What / Why / When / How, a picture, guided steps with checks (same engine as the practice),
// and the model file after the stage (to catch up). No DOM here: tests/test-project.js checks it in Node.
(function () {
  'use strict';
  var SH = window.ShifraBot;
  function code(s) { return s.replace(/^\n/, ''); }
  function lines(r) { return r.out; }
  function last(r, H) { return H.last(r); }
  function noLib(r) { return !/\b(strcpy|strncpy|strlcpy|snprintf|sprintf|memcpy)\s*\(/.test(r.code); }

  // the 23-byte contract, and which stage builds which field
  var FIELDS = [
    { name: 'message', size: 16, by: 'say' }, { name: 'mood', size: 1, by: 'parts' }, { name: 'look_x', size: 1, by: 'types' },
    { name: 'look_y', size: 1, by: 'helpers' }, { name: 'eye_open', size: 1, by: 'parts' }, { name: 'eye_color', size: 1, by: 'struct' },
    { name: 'brightness', size: 1, by: 'brightness' }, { name: 'effect', size: 1, by: 'effects' }
  ];

  var R = {};   // the model file after every stage
  R.boot = code(String.raw`
// shifrabot_mine.c — my own ShifraBot
#include <unistd.h>

int main(void)
{
    write(1, "ShifraBot: booting...\n", 22);
    return (0);
}
`);
  R.contract = code(String.raw`
// shifrabot_mine.c — my own ShifraBot
#include <unistd.h>

int main(void)
{
    write(1, "ShifraBot: booting...\n", 22);
    put_str("face: ");
    put_nbr(sizeof(face));
    put_char('\n');
    face.mood = MOOD_HAPPY;
    return (0);
}
`);
  R.defines = code(String.raw`
// shifrabot_mine.c — my own ShifraBot
#include <unistd.h>

#define FACE_SIZE 23
#define MSG_SIZE  16

int main(void)
{
    write(1, "ShifraBot: booting...\n", 22);
    put_str("face: ");
    put_nbr(sizeof(face));
    put_char('\n');
    put_str("fields: ");
    put_nbr(FACE_SIZE - MSG_SIZE);
    put_char('\n');
    face.mood = MOOD_HAPPY;
    return (0);
}
`);
  R.parts = code(String.raw`
// shifrabot_mine.c — my own ShifraBot
#include <unistd.h>

#define FACE_SIZE 23
#define MSG_SIZE  16

int main(void)
{
    int mood = MOOD_HAPPY;
    int eye_open = 80;
    int look_x = -40;

    write(1, "ShifraBot: booting...\n", 22);
    put_str("face: ");
    put_nbr(sizeof(face));
    put_char('\n');
    put_str("fields: ");
    put_nbr(FACE_SIZE - MSG_SIZE);
    put_char('\n');
    face.mood = mood;
    face.eye_open = eye_open;
    face.look_x = look_x;
    return (0);
}
`);
  R.types = code(String.raw`
// shifrabot_mine.c — my own ShifraBot
#include <unistd.h>
#include <stdint.h>

#define FACE_SIZE 23
#define MSG_SIZE  16

int main(void)
{
    uint8_t mood = MOOD_HAPPY;
    uint8_t eye_open = 80;
    int8_t  look_x = -40;

    write(1, "ShifraBot: booting...\n", 22);
    put_str("face: ");
    put_nbr(sizeof(face));
    put_char('\n');
    put_str("fields: ");
    put_nbr(FACE_SIZE - MSG_SIZE);
    put_char('\n');
    put_str("mood: ");
    put_nbr(sizeof(mood));
    put_char('\n');
    face.mood = mood;
    face.eye_open = eye_open;
    face.look_x = look_x;
    return (0);
}
`);
  R.brightness = R.types.replace(String.raw`    int8_t  look_x = -40;
`, String.raw`    int8_t  look_x = -40;
    int     percent = 70;
    uint8_t brightness = percent * 255 / 100;
`).replace(String.raw`    face.look_x = look_x;
`, String.raw`    face.look_x = look_x;
    face.brightness = brightness;
    put_str("brightness: ");
    put_nbr(brightness);
    put_char('\n');
`);
  R.moods = R.brightness.replace(String.raw`    face.mood = mood;
`, String.raw`    int battery = read_battery();

    if (battery < 20)
        mood = MOOD_SLEEP;
    else if (battery < 50)
        mood = MOOD_ANNOYED;
    else
        mood = MOOD_HAPPY;
    face.mood = mood;
`);
  R.blink = R.moods.replace(String.raw`    return (0);
}`, String.raw`    int o;

    for (o = eye_open; o >= 0; o -= 20)
    {
        face.eye_open = o;
        sleep_ms(30);
    }
    for (o = 0; o <= eye_open; o += 20)
    {
        face.eye_open = o;
        sleep_ms(30);
    }
    return (0);
}`);
  R.helpers = R.moods.replace(String.raw`int main(void)
{`, String.raw`void my_blink(int open)
{
    int o;

    for (o = open; o >= 0; o -= 20)
    {
        face.eye_open = o;
        sleep_ms(30);
    }
    for (o = 0; o <= open; o += 20)
    {
        face.eye_open = o;
        sleep_ms(30);
    }
}

void my_look(int8_t x, int8_t y)
{
    face.look_x = x;
    face.look_y = y;
}

int main(void)
{`).replace(String.raw`    return (0);
}`, String.raw`    my_look(60, -10);
    my_blink(eye_open);
    return (0);
}`);
  R.say = R.helpers.replace(String.raw`int main(void)
{`, String.raw`void my_say(char *text)
{
    int i = 0;

    while (text[i] && i < MSG_SIZE - 1)
    {
        face.message[i] = text[i];
        i++;
    }
    face.message[i] = '\0';
}

int main(void)
{`).replace(String.raw`    my_blink(eye_open);
`, String.raw`    my_blink(eye_open);
    my_say("Hello, I'm mine");
    sleep_ms(500);
    my_say("This text is far too long");
`);
  R.struct = R.say.replace(String.raw`#define MSG_SIZE  16
`, String.raw`#define MSG_SIZE  16

typedef struct s_face
{
    char    message[MSG_SIZE];
    uint8_t mood;
    int8_t  look_x;
    int8_t  look_y;
    uint8_t eye_open;
    uint8_t eye_color;
    uint8_t brightness;
    uint8_t effect;
}   t_face;
`).replace(String.raw`    return (0);
}`, String.raw`    t_face me = {.message = "MINE", .mood = MOOD_HAPPY, .look_x = -30,
                 .eye_open = 90, .eye_color = COLOR_PINK, .brightness = 200};

    put_str("mine: ");
    put_nbr(sizeof(t_face));
    put_char('\n');
    sleep_ms(500);
    face_send(&me, sizeof(me));
    return (0);
}`);
  R.pointers = R.struct.replace(String.raw`int main(void)
{`, String.raw`void my_set_mood(t_face *f, uint8_t mood)
{
    f->mood = mood;
}

void my_look_at(t_face *f, int8_t x, int8_t y)
{
    f->look_x = x;
    f->look_y = y;
}

void my_show(t_face *f)
{
    face_send(f, sizeof(*f));
}

int main(void)
{`).replace(String.raw`    face_send(&me, sizeof(me));
`, String.raw`    face_send(&me, sizeof(me));
    sleep_ms(300);
    my_set_mood(&me, MOOD_SURPRISED);
    my_show(&me);
    sleep_ms(300);
    my_look_at(&me, 50, -20);
    my_show(&me);
`);
  R.effects = R.pointers.replace(String.raw`typedef struct s_face`, String.raw`#define MY_FX_BLUSH  (1 << 0)
#define MY_FX_WINK_L (1 << 1)
#define MY_FX_WINK_R (1 << 2)

typedef struct s_face`).replace(String.raw`void my_show(t_face *f)`, String.raw`void my_fx_on(t_face *f, uint8_t fx)
{
    f->effect |= fx;
}

void my_fx_off(t_face *f, uint8_t fx)
{
    f->effect &= ~fx;
}

void my_show(t_face *f)`).replace(String.raw`    my_look_at(&me, 50, -20);
    my_show(&me);
`, String.raw`    my_look_at(&me, 50, -20);
    my_show(&me);
    sleep_ms(300);
    my_fx_on(&me, MY_FX_BLUSH | MY_FX_WINK_R);
    my_show(&me);
    sleep_ms(500);
    my_fx_off(&me, MY_FX_BLUSH);
    my_show(&me);
`);
  R.safety = R.effects.replace(String.raw`#include <stdint.h>
`, String.raw`#include <stdint.h>
#include <string.h>
`).replace(String.raw`void my_show(t_face *f)`, String.raw`void my_say_in(t_face *f, char *text)
{
    int i = 0;

    while (text[i] && i < MSG_SIZE - 1)
    {
        f->message[i] = text[i];
        i++;
    }
    f->message[i] = '\0';
}

void my_show(t_face *f)`).replace(String.raw`    my_fx_off(&me, MY_FX_BLUSH);
    my_show(&me);
`, String.raw`    my_fx_off(&me, MY_FX_BLUSH);
    my_show(&me);
    sleep_ms(500);
    strcpy(me.message, "0123456789ABCDEF\x05");     // 17 bytes + \0 into 16: hacked!
    my_show(&me);
    sleep_ms(800);
    my_set_mood(&me, MOOD_HAPPY);
    my_say_in(&me, "0123456789ABCDEF\x05");         // the safe way
    my_show(&me);
`);

  var BATTERY = { battery: { label: 'Battery', min: 0, max: 100, value: 80, unit: '%', fn: 'read_battery()' } };

  // stage 15: the same program as a real project — a header, a source of helpers, main alone, a Makefile
  R.project = R.safety.replace(/#include <stdint\.h>\n#include <string\.h>\n[\s\S]*?\nint main\(void\)/, '#include <string.h>\n#include "my_face.h"\n\nint main(void)');
  var HELPERS = R.safety.slice(R.safety.indexOf('void my_blink'), R.safety.indexOf('int main(void)'));
  var PROTOS = HELPERS.split('\n').filter(function (l) { return /^void my_\w+\(.*\)$/.test(l); }).map(function (l) { return l.replace(/^void /, 'void\t') + ';'; }).join('\n');
  var FILES = {};
  FILES.project = {
    'my_face.h': '#ifndef MY_FACE_H\n# define MY_FACE_H\n\n# include <stdint.h>\n\n' +
      R.safety.slice(R.safety.indexOf('#define FACE_SIZE'), R.safety.indexOf('void my_blink')).replace(/#define/g, '# define').trim() + '\n\n' + PROTOS + '\n\n#endif\n',
    'my_face.c': '// my_face.c — the helpers of my ShifraBot\n#include "my_face.h"\n\n' + HELPERS.trim() + '\n',
    'Makefile': 'NAME = shifrabot_mine\nCC = cc\nCFLAGS = -Wall -Wextra -Werror\nSRCS = shifrabot_mine.c my_face.c\nOBJS = $(SRCS:.c=.o)\n\nall: $(NAME)\n\n$(NAME): $(OBJS)\n\t$(CC) $(CFLAGS) $(OBJS) -o $(NAME)\n\n%.o: %.c my_face.h\n\t$(CC) $(CFLAGS) -c $< -o $@\n\nclean:\n\trm -f $(OBJS)\n\nfclean: clean\n\trm -f $(NAME)\n\nre: fclean all\n\n.PHONY: all clean fclean re\n'
  };
  // the end of the program, as stage "safety" left it: the cut message and a happy ShifraBot
  function endsSafe(r, H) { var f = last(r, H); return f.message === '0123456789ABCDE' && f.mood === 1; }
  function defs(src) { return (MSstrip(src || '').match(/\bvoid\s+my_\w+\s*\([^)]*\)\s*\{/g) || []).length; }
  function MSstrip(x) { return SH.Missions.strip(x); }

  var STAGES = [
    { id: 'boot', unit: 'hello', title: 'An empty file',
      intro: 'From now on you build **your own ShifraBot**, in one file that grows with every unit: `shifrabot_mine.c`. Today it is empty. At the end, the robot will draw a face from a struct **you** wrote.',
      w: { what: 'A C file with nothing in it — not even `main`.', why: 'Every real program starts like this. If you can grow a file from zero, you understand every line of it.', when: '`main` is where the system starts your program, so it comes first.', how: '`int main(void) { … return (0); }` and one `write`.' },
      art: '  shifrabot_mine.c\n  ┌──────────────────────────┐\n  │                          │  ← you are here: 0 lines\n  └──────────────────────────┘',
      steps: [
        { short: 'main', text: 'Write the smallest program that compiles: an `int main(void)` that returns 0.', hint: '`int main(void)` then `{`, String.raw`return (0);`, String.raw`}`',
          check: function (r) { return /\bint\s+main\s*\(/.test(r.code) || 'Write int main(void) { return (0); }'; } },
        { short: 'Boot', text: 'Make it say `ShifraBot: booting...` and a new line, with `write`. Count the bytes!', hint: '`write(1, "ShifraBot: booting...\\n", 22);` — 18 characters + 1 for \\n.',
          check: function (r) { return (/(^|\n)ShifraBot: booting\.\.\.\n/.test(lines(r)) && /\bwrite\s*\(/.test(r.code)) || 'The Output should have the line ShifraBot: booting... — printed with write. Check the byte count.'; } },
        { short: 'Name it', text: 'First line of the file: a comment with its name, `// shifrabot_mine.c — my own ShifraBot`.', hint: 'A comment starts with //.',
          check: function (r) { return /^\s*\/\/.*shifrabot_mine\.c/.test(r.src) || 'The very first line should be a comment that contains shifrabot_mine.c'; } }
      ] },

    { id: 'contract', unit: 'robot', title: 'The 23-byte contract',
      intro: 'You will rebuild `face`. First look at what you must copy: 23 bytes in a fixed order. That order is a **contract** between your program and the robot’s firmware.',
      w: { what: '`face` = 23 bytes at address 0x1000: message (16), mood, look_x, look_y, eye_open, eye_color, brightness, effect (1 each).', why: 'The robot only receives bytes over WiFi. It trusts that byte 16 is the mood. Change the order, and it draws nonsense.', when: 'After every statement your program runs, the 23 bytes are sent — about 30 times a second.', how: '`sizeof(face)` tells how many bytes the contract has.' },
      art: '  byte:  0 ………………… 15 │16 │17 │18 │19 │20 │21 │22\n         message[16]       │mood│lx │ly │open│col│brt│fx\n  ──────────── 23 bytes = the contract ────────────',
      steps: [
        { short: 'Measure', text: 'Print `face: ` and the size of `face`, then a new line.', hint: '`put_str("face: "); put_nbr(sizeof(face)); put_char(\'\\n\');`',
          check: function (r) { return (/face: 23\n/.test(lines(r)) && /sizeof\s*\(\s*face\s*\)/.test(r.code)) || 'The Output should have face: 23 — measured with sizeof(face).'; } },
        { short: 'Touch it', text: 'Write one byte of the real face: make ShifraBot happy.', hint: '`face.mood = MOOD_HAPPY;`',
          check: function (r, H) { return last(r, H).mood === 1 || 'ShifraBot should be happy at the end.'; } }
      ] },

    { id: 'defines', unit: 'build', title: 'Names for the sizes',
      intro: '23 and 16 will appear all over your file. Give them names once, at the top.',
      w: { what: '`#define FACE_SIZE 23` — the preprocessor replaces the name with 23 before the compiler reads your code.', why: 'A number written in one place can’t get out of sync. And `MSG_SIZE` tells the reader what 16 means.', when: 'Before compiling: the compiler never sees the name, only 23.', how: '`#define NAME value` at the top, no `=` and no `;`.' },
      steps: [
        { short: '#define', text: 'At the top of the file, define `FACE_SIZE` as 23 and `MSG_SIZE` as 16.', hint: '`#define FACE_SIZE 23` and `#define MSG_SIZE  16` — after the #include line.',
          check: function (r) { return (/#\s*define\s+FACE_SIZE\s+23\b/.test(r.src) && /#\s*define\s+MSG_SIZE\s+16\b/.test(r.src)) || 'Define FACE_SIZE 23 and MSG_SIZE 16.'; } },
        { short: 'Use them', text: 'Print `fields: ` and how many 1-byte fields there are: `FACE_SIZE - MSG_SIZE`.', hint: '`put_str("fields: "); put_nbr(FACE_SIZE - MSG_SIZE); put_char(\'\\n\');`',
          check: function (r) { return (/fields: 7\n/.test(lines(r)) && /FACE_SIZE\s*-\s*MSG_SIZE/.test(r.code)) || 'Print fields: 7, calculated as FACE_SIZE - MSG_SIZE.'; } }
      ] },

    { id: 'parts', unit: 'vars', title: 'Your own state', builds: ['mood', 'eye_open'],
      intro: 'Until now you wrote straight into the robot. A real program keeps its **own** state in variables, and only then sends it.',
      w: { what: 'Variables `mood`, String.raw`eye_open`, String.raw`look_x` in main — your copy of the face.', why: 'Your program decides with its own values (if, loops…) and sends the result once. The robot just displays.', when: 'Declared at the top of main, sent at the end.', how: '`int mood = MOOD_HAPPY;` … then `face.mood = mood;`' },
      art: '   your variables            the robot\n   mood     = 1   ──copy──▶  face.mood\n   eye_open = 80  ──copy──▶  face.eye_open\n   look_x   = -40 ──copy──▶  face.look_x',
      steps: [
        { short: 'Declare', text: 'At the top of main, declare `mood` (MOOD_HAPPY) and `eye_open` (80).', hint: '`int mood = MOOD_HAPPY;` and `int eye_open = 80;`',
          check: function (r) { return (/\b(int|char|short|uint8_t|int8_t)\s+mood\s*=/.test(r.code) && /\b(int|char|short|uint8_t|int8_t)\s+eye_open\s*=/.test(r.code)) || 'Declare the variables mood and eye_open, with a value.'; } },
        { short: 'Send', text: 'At the end of main, copy them into the face: `face.mood = mood;` and the same for eye_open.', hint: '`face.eye_open = eye_open;`',
          check: function (r, H) { return (/face\.eye_open\s*=\s*eye_open/.test(r.code) && last(r, H).eye_open === 80) || 'The face should get eye_open 80 — from your variable.'; } },
        { short: 'look_x', text: 'Add `look_x` = −40 the same way: declare it, send it.', hint: '`int look_x = -40;` … `face.look_x = look_x;`',
          check: function (r, H) { return (last(r, H).look_x === -40 && /face\.look_x\s*=\s*look_x/.test(r.code)) || 'ShifraBot should look left (−40), from your variable look_x.'; } }
      ] },

    { id: 'types', unit: 'types', title: 'One byte each', builds: ['look_x'],
      intro: 'Your variables are `int`: 4 bytes each. The contract says 1 byte per field. Pick the right types.',
      w: { what: '`uint8_t` = 1 byte, 0…255. `int8_t` = 1 byte, −128…127.', why: 'mood and eye_open are never negative → unsigned. look_x goes left (negative) and right → signed. With int, 7 fields would take 28 bytes, not 7.', when: 'Whenever a value has a known range and goes into memory others read: files, networks, hardware.', how: '`#include <stdint.h>`, then `uint8_t mood = …;` `int8_t look_x = …;`' },
      art: '  int     mood  [··][··][··][··]   4 bytes\n  uint8_t mood  [··]               1 byte  ✓ the contract',
      steps: [
        { short: 'uint8_t', text: 'Make `mood` and `eye_open` `uint8_t` (and add `#include <stdint.h>`).', hint: '`uint8_t mood = MOOD_HAPPY;` `uint8_t eye_open = 80;`',
          check: function (r) { return (/\buint8_t\s+mood\b/.test(r.code) && /\buint8_t\s+eye_open\b/.test(r.code)) || 'Declare mood and eye_open as uint8_t.'; } },
        { short: 'int8_t', text: 'Make `look_x` an `int8_t` — it must still reach the face as −40.', hint: 'Why not uint8_t? −40 in a uint8_t becomes 216.',
          check: function (r, H) { return (/\bint8_t\s+look_x\b/.test(r.code) && last(r, H).look_x === -40) || 'look_x should be an int8_t, and ShifraBot should still look left (−40).'; } },
        { short: 'Prove it', text: 'Print `mood: ` and `sizeof(mood)`.', hint: '`put_str("mood: "); put_nbr(sizeof(mood)); put_char(\'\\n\');`',
          check: function (r) { return /mood: 1\n/.test(lines(r)) || 'The Output should say mood: 1 — one byte.'; } }
      ] },

    { id: 'brightness', unit: 'casts', title: 'From percent to a byte', builds: ['brightness'],
      intro: 'People think in percent; the screen wants 0…255. Convert — and mind the order of the maths.',
      w: { what: '`brightness = percent * 255 / 100` — 70 % → 178.', why: 'In integer maths `percent / 100` is 0 for anything under 100 %. Multiply first, divide last.', when: 'Every time two scales meet: percent ↔ byte, cm ↔ pixels, °C ↔ a colour.', how: 'Keep the calculation in int, store the result in a `uint8_t`.' },
      art: '  percent / 100 * 255  →  70 / 100 = 0  →  0 * 255 = 0      ✗\n  percent * 255 / 100  →  70 * 255 = 17850 → / 100 = 178  ✓',
      steps: [
        { short: 'Convert', text: 'Add `int percent = 70;` and a `uint8_t brightness` calculated from it, and send it to `face.brightness`.', hint: '`uint8_t brightness = percent * 255 / 100;` — multiply first!',
          check: function (r, H) {
            var b = last(r, H).brightness;
            if (b === 0) return 'brightness is 0: percent / 100 is 0 in integer maths. Multiply by 255 first.';
            return (b === 178 && /percent/.test(r.code)) || 'brightness should be 178 (70 % of 255), calculated from percent.';
          } },
        { short: 'Print', text: 'Print `brightness: ` and the value.', hint: '`put_str("brightness: "); put_nbr(brightness); put_char(\'\\n\');`',
          check: function (r) { return /brightness: 178\n/.test(lines(r)) || 'The Output should say brightness: 178.'; } }
      ] },

    { id: 'moods', unit: 'decide', title: 'A mood that decides itself', sensors: BATTERY,
      intro: 'ShifraBot’s mood should come from its battery. Your program decides — move the Battery slider and run again.',
      w: { what: 'An if / else if / else chain that sets `mood` from `read_battery()`.', why: 'This is where your own state pays off: the decision changes your variable, and the robot just shows the result.', when: 'Every run reads the battery once, before sending the face.', how: 'Under 20 % → sleep · under 50 % → annoyed · otherwise → happy. Test the borders: 20 and 50.' },
      art: '  battery:  0 ──── 19 │ 20 ──── 49 │ 50 ──── 100\n  mood:       SLEEP   │   ANNOYED  │    HAPPY',
      steps: [
        { short: 'Low', text: 'Read the battery. Under 20 %, `mood` becomes `MOOD_SLEEP`. (Do it **before** `face.mood = mood;`.)', hint: '`int battery = read_battery();` then `if (battery < 20) mood = MOOD_SLEEP;`',
          check: function (r, H, X) { return X.lastOf(X.run(r, { battery: 10 })).mood === 4 || 'With 10 % battery, ShifraBot should sleep.'; } },
        { short: 'Middle', text: 'From 20 to 49 %: `MOOD_ANNOYED`.', hint: '`else if (battery < 50) mood = MOOD_ANNOYED;`',
          check: function (r, H, X) {
            var bad = [20, 35, 49].filter(function (b) { return X.lastOf(X.run(r, { battery: b })).mood !== 2; });
            return !bad.length || 'With ' + bad[0] + ' % battery, ShifraBot should be annoyed.';
          } },
        { short: 'High', text: '50 % and more: `MOOD_HAPPY`. Check all the borders.', hint: '`else mood = MOOD_HAPPY;`',
          check: function (r, H, X) {
            var bad = [50, 80, 100].filter(function (b) { return X.lastOf(X.run(r, { battery: b })).mood !== 1; });
            return !bad.length || 'With ' + bad[0] + ' % battery, ShifraBot should be happy.';
          } }
      ] },

    { id: 'blink', unit: 'for', title: 'Your own blink',
      intro: '`blink()` from shifrabot.h isn’t magic: it is a loop that changes `eye_open` and waits a little. Build it.',
      w: { what: 'Two for loops: eye_open from 80 down to 0, then back up to 80.', why: 'Animation = the same byte changing over time. The robot redraws after every change.', when: '`sleep_ms(30)` between the steps, or the change is too fast to see.', how: '`for (o = eye_open; o >= 0; o -= 20) { face.eye_open = o; sleep_ms(30); }`' },
      art: '  eye_open: 80 → 60 → 40 → 20 → 0 → 20 → 40 → 60 → 80\n            ‾‾‾‾‾‾‾‾ closing ‾‾‾‾‾‾‾‾   ‾‾‾‾‾‾‾ opening ‾‾‾‾‾‾‾',
      steps: [
        { short: 'Close', text: 'At the end of main, a for loop that closes the eyes: eye_open 80, 60 … 0, with `sleep_ms(30)` each step. No `blink()`!', hint: '`for (o = eye_open; o >= 0; o -= 20) { face.eye_open = o; sleep_ms(30); }`',
          check: function (r) {
            if (/\bblink\s*\(/.test(r.code)) return 'Build it yourself — no blink().';
            return (r.frames.some(function (f) { return f.f.eye_open === 0; }) && /\bfor\s*\(/.test(r.code)) || 'The eyes should close completely (eye_open 0), in a for loop.';
          } },
        { short: 'Open', text: 'A second loop opens them again, back to 80.', hint: '`for (o = 0; o <= eye_open; o += 20) { … }`',
          check: function (r, H) {
            var i0 = -1; r.frames.forEach(function (f, i) { if (f.f.eye_open === 0 && i0 < 0) i0 = i; });
            return (i0 >= 0 && last(r, H).eye_open === 80 && r.frames.slice(i0).some(function (f) { return f.f.eye_open === 40; })) || 'After closing, the eyes should open step by step back to 80.';
          } }
      ] },

    { id: 'helpers', unit: 'func', title: 'Your own helpers', builds: ['look_y'],
      intro: 'main is getting long. Move each job into a function with a name — exactly what shifrabot.h does for you.',
      w: { what: '`void my_blink(int open)` and `void my_look(int8_t x, int8_t y)` — your first helpers.', why: 'A name explains the code, and a helper is written once and used everywhere. That’s all a library is.', when: 'As soon as a piece of code does one clear job — or you need it twice.', how: 'Move the two loops into my_blink; my_look sets look_x and look_y. main just calls them.' },
      art: '  main ──▶ my_look(60, -10) ──▶ face.look_x, face.look_y\n       └─▶ my_blink(eye_open) ──▶ face.eye_open … 0 … back',
      steps: [
        { short: 'my_blink', text: 'Move your two loops into `void my_blink(int open)` (above main) and call it from main.', hint: 'Inside, use `open` instead of `eye_open`. In main: `my_blink(eye_open);`',
          check: function (r) {
            if (!/void\s+my_blink\s*\(\s*int\s+\w+\s*\)/.test(r.code)) return 'Define void my_blink(int open).';
            return (/\bmy_blink\s*\(\s*[a-z_0-9]+\s*\)\s*;/.test(r.code) && r.frames.some(function (f) { return f.f.eye_open === 0; })) || 'Call my_blink from main — the eyes should still close and open.';
          } },
        { short: 'my_look', text: 'Write `void my_look(int8_t x, int8_t y)` that sets look_x and look_y, and call `my_look(60, -10);` before my_blink.', hint: '`face.look_x = x; face.look_y = y;`',
          check: function (r, H) { var f = last(r, H); return (/void\s+my_look\s*\(/.test(r.code) && f.look_x === 60 && f.look_y === -10) || 'ShifraBot should end up looking at (60, −10), through my_look.'; } }
      ] },

    { id: 'say', unit: 'strings', title: 'Your own message', builds: ['message'],
      intro: 'The message is 16 bytes. Write `my_say` — a copy that can **never** write past them. No library allowed.',
      w: { what: '`void my_say(char *text)` copies text into face.message, at most MSG_SIZE − 1 letters, then a `\\0`.', why: 'strcpy doesn’t know the size: a long text runs into mood. Your version knows the limit — that’s what “safe” means in C.', when: 'Every time text goes into a fixed-size array.', how: 'A while loop: stop at the end of the text **or** at 15 letters, whichever comes first. Then write the `\\0`.' },
      art: '  message[16]:  H e l l o , _ I ' + "'" + ' m _ m i n e \\0\n  index:        0 1 2 3 4 5 6 7 8 9 …           14 15\n  15 letters max + \\0 → mood (byte 16) is never touched',
      steps: [
        { short: 'my_say', text: 'Write `my_say` (no strcpy!) and call `my_say("Hello, I\'m mine");`', hint: '`while (text[i] && i < MSG_SIZE - 1) { face.message[i] = text[i]; i++; } face.message[i] = \'\\0\';`',
          check: function (r) {
            if (!noLib(r)) return 'Write the copy yourself — no strcpy, strncpy, snprintf or memcpy.';
            return r.frames.some(function (f) { return f.f.message === "Hello, I'm mine"; }) || 'The face should show Hello, I\'m mine.';
          } },
        { short: 'Too long', text: 'Last thing in main: `my_say("This text is far too long");` — it must be cut to 15 letters, and the mood must not change.', hint: 'The limit `i < MSG_SIZE - 1` does it.',
          check: function (r, H) {
            var f = last(r, H);
            if (f.message !== 'This text is fa') return 'The last message should be cut to "This text is fa" (15 letters).';
            return (f.mood !== 0x20 && f.mood !== 0x6c && f.mood !== 0x6f) || 'The text reached mood! Stop at MSG_SIZE − 1.';
          } }
      ] },

    { id: 'struct', unit: 'structs', title: 'Your own struct', builds: ['eye_color'],
      intro: 'The big moment: put your 8 fields into **one** struct, in the contract’s order, and send it. If it is right, the robot draws **your** bytes.',
      w: { what: '`typedef struct s_face { … } t_face;` — 8 fields, 23 bytes — and `face_send(&me, sizeof(me))`.', why: 'One variable for the whole face: copy it, pass it, send it in one go. And the order of the fields **is** the order of the bytes.', when: 'Whenever values belong together — and always when bytes must follow a format (files, networks, hardware).', how: 'message[MSG_SIZE], mood, look_x, look_y, eye_open, eye_color, brightness, effect — the exact order of the contract.' },
      art: '  t_face me:  [message ×16][mood][lx][ly][open][col][brt][fx]\n                   │ face_send(&me, 23)\n                   ▼\n  the robot:   byte 0 … 22  →  draws YOUR struct',
      viz: 'struct',
      steps: [
        { short: 't_face', text: 'Above your functions, define `t_face` with the 8 fields in the contract’s order. Print `mine: ` and `sizeof(t_face)`.', hint: 'message is `char message[MSG_SIZE];`, then the 7 one-byte fields with the types from the types stage.',
          check: function (r) {
            if (!/typedef\s+struct/.test(r.code) || !/\bt_face\b/.test(r.code)) return 'Define typedef struct s_face { … } t_face;';
            var m = /mine: (\d+)\n/.exec(lines(r));
            if (!m) return 'Print mine: and sizeof(t_face).';
            return m[1] === '23' || 'Your struct is ' + m[1] + ' bytes, the contract is 23. Check the types: every field except message is one byte.';
          } },
        { short: 'Send it', text: 'At the end of main, fill a `t_face me` **by field name** — message "MINE", mood happy, look_x −30, eye_open 90, eye_color pink, brightness 200 (the rest 0) — and send it: `face_send(&me, sizeof(me));`', hint: '`t_face me = {.message = "MINE", .mood = MOOD_HAPPY, .look_x = -30, .eye_open = 90, .eye_color = COLOR_PINK, .brightness = 200};` — fields you don’t name become 0.',
          check: function (r, H) {
            if (!/face_send\s*\(/.test(r.code)) return 'Send your struct with face_send(&me, sizeof(me));';
            var f = last(r, H), want = { message: 'MINE', mood: 1, look_x: -30, look_y: 0, eye_open: 90, eye_color: 2, brightness: 200, effect: 0 }, bad = [];
            for (var k in want) if (f[k] !== want[k]) bad.push(k + ' is ' + JSON.stringify(f[k]) + ' (expected ' + JSON.stringify(want[k]) + ')');
            return !bad.length || 'The robot read: ' + bad.join(', ') + '. Is the order of your fields exactly the contract’s?';
          } }
      ] },

    { id: 'pointers', unit: 'pointers', title: 'Helpers that change your face',
      intro: 'Your helpers still write to the real `face`. Make them work on **your** struct — through a pointer.',
      w: { what: '`void my_set_mood(t_face *f, uint8_t mood)` — a helper that changes the struct it is given.', why: 'A struct passed by value is a copy: changes vanish at return. A pointer gives the function the address of **your** `me`.', when: 'Every function that must change a struct (or must not copy a big one).', how: '`f->mood = mood;` · call with `my_set_mood(&me, …)` · `my_show(&me)` sends it.' },
      art: '  main:  t_face me  @0xFFD0 ◀──────────┐\n  my_set_mood(t_face *f = 0xFFD0, …)    │\n           f->mood = 3  ─────────────────┘  writes into me',
      steps: [
        { short: 'my_show', text: 'Write `my_set_mood(t_face *f, uint8_t mood)` and `my_show(t_face *f)` (it calls face_send). At the end: `my_set_mood(&me, MOOD_SURPRISED); my_show(&me);`', hint: '`f->mood = mood;` and `face_send(f, sizeof(*f));`',
          check: function (r, H) { return (/t_face\s*\*\s*f/.test(r.code) && /my_show\s*\(\s*&\s*me\s*\)/.test(r.code) && last(r, H).mood === 3) || 'ShifraBot should end up surprised, through my_set_mood(&me, …) and my_show(&me).'; } },
        { short: 'my_look_at', text: 'Write `my_look_at(t_face *f, int8_t x, int8_t y)` and end with `my_look_at(&me, 50, -20); my_show(&me);`', hint: '`f->look_x = x; f->look_y = y;`',
          check: function (r, H) { var f = last(r, H); return (/void\s+my_look_at\s*\(\s*t_face\s*\*/.test(r.code) && f.look_x === 50 && f.look_y === -20) || 'ShifraBot should end up looking at (50, −20), through my_look_at.'; } }
      ] },

    { id: 'effects', unit: 'bits', title: 'Effects as bits', builds: ['effect'],
      intro: 'One byte, eight switches: blush, wink left, wink right… Each effect is one bit of `effect`.',
      w: { what: '`#define MY_FX_BLUSH (1 << 0)` … and `my_fx_on` / `my_fx_off` with `|=` and `&= ~`.', why: 'Eight on/off switches in one byte — the contract has room for exactly one byte of effects.', when: 'Flags everywhere: file modes, hardware registers, game states.', how: 'on: `f->effect |= fx;` · off: `f->effect &= ~fx;` · both: `MY_FX_BLUSH | MY_FX_WINK_R`.' },
      art: '  effect:  bit 7 6 5 4 3 2 1 0\n                       │ │ └ BLUSH   (1 << 0)\n                       │ └── WINK_L  (1 << 1)\n                       └──── WINK_R  (1 << 2)',
      steps: [
        { short: 'On', text: 'Define the three flags, write `my_fx_on`, and turn on blush **and** wink right at once (then my_show).', hint: '`my_fx_on(&me, MY_FX_BLUSH | MY_FX_WINK_R);` → effect = 0b101 = 5',
          check: function (r) { return (/\|=/.test(r.code) && /<</.test(r.code) && r.frames.some(function (f) { return f.f.effect === 5; })) || 'effect should become 5 (blush + wink right), with |= and flags made with <<.'; } },
        { short: 'Off', text: 'Write `my_fx_off` and turn the blush off again (wink stays). Show it.', hint: '`f->effect &= ~fx;` → 5 & ~1 = 4',
          check: function (r, H) { return (/&=\s*~/.test(r.code) && last(r, H).effect === 4) || 'At the end effect should be 4 (only wink right), turned off with &= ~.'; } }
      ] },

    { id: 'safety', unit: 'memory', title: 'Hack your ShifraBot, then fix it',
      intro: 'Your message sits right before mood — because the contract says so. Use that to hack your own struct, then make it impossible.',
      w: { what: '`strcpy` of a 17-byte text into `me.message` writes byte 16 — which is `me.mood`.', why: 'This is a buffer overflow: the most famous bug in C. Your struct’s layout decides what gets overwritten.', when: 'Whenever text from outside (a user, a network) goes into a fixed buffer without a size check.', how: 'Attack: `strcpy(me.message, "0123456789ABCDEF\\x05");` · Defence: `my_say_in(&me, …)` that stops at 15 letters.' },
      art: '  me.message[16]                                   me.mood\n  0 1 2 3 4 5 6 7 8 9 A B C D E F               \\x05 → MOOD_HACKER\n  └───────────── 16 bytes ─────────────┘  byte 16 ─┘',
      steps: [
        { short: 'Hack', text: 'Copy `"0123456789ABCDEF\\x05"` into `me.message` with `strcpy` (needs `<string.h>`) and show it. Watch the mood.', hint: '`strcpy(me.message, "0123456789ABCDEF\\x05"); my_show(&me);`',
          check: function (r) { return r.frames.some(function (f) { return f.f.mood === 5; }) || 'ShifraBot should turn into a hacker (mood 5) — the 17th byte of the text lands in mood.'; } },
        { short: 'Fix', text: 'Write `my_say_in(t_face *f, char *text)` — your my_say, but for a struct. After the hack: set the mood back to happy, `my_say_in` the same text, and show it.', hint: 'Copy my_say and write into `f->message`. Then: `my_set_mood(&me, MOOD_HAPPY); my_say_in(&me, "0123456789ABCDEF\\x05"); my_show(&me);`',
          check: function (r, H) {
            var f = last(r, H);
            if (!/void\s+my_say_in\s*\(\s*t_face\s*\*/.test(r.code)) return 'Write void my_say_in(t_face *f, char *text).';
            return (f.message === '0123456789ABCDE' && f.mood === 1) || 'At the end: message 0123456789ABCDE (cut) and mood happy — the 17th byte must not reach mood.';
          } }
      ] },

    { id: 'project', unit: 'files', title: 'A real project', refLaunch: { argv0: './shifrabot_mine', byMake: true, name: 'shifrabot_mine' },
      intro: 'Your ShifraBot works — but it is one long file. Turn it into a project the way professionals ship C: a header, a file of helpers, main alone, and a Makefile.',
      w: { what: '`my_face.h` (promises: the defines, `t_face`, the prototypes) · `my_face.c` (the helpers) · `shifrabot_mine.c` (only main) · `Makefile`.', why: 'Each file has one job: you find things fast, only changed files are compiled again, and `my_face.c` can be reused by any other program that includes `my_face.h`.', when: 'As soon as a program has more than a handful of functions, and in every project you hand in.', how: 'Move, don’t rewrite: cut the parts into the new files, `#include "my_face.h"` where they are needed, and let `make` build it.' },
      art: '        my_face.h  guard · defines · t_face · prototypes\n         ▲ #include              ▲ #include\n  shifrabot_mine.c (main)     my_face.c (helpers)\n         └──────── make ────────┘\n                    ▼\n              ./shifrabot_mine',
      steps: [
        { short: 'my_face.h', text: 'Click **+**, create `my_face.h`. Inside its guard: `# include <stdint.h>`, your `#define`s, the `typedef struct s_face … t_face;`, and the **prototype** of every `my_` helper. Remove the defines and the typedef from shifrabot_mine.c and write `#include "my_face.h"` there instead. ▶ Run: ShifraBot must do exactly what it did before.',
          hint: 'A prototype is the first line of the function plus `;`, like `void\tmy_show(t_face *f);`. Keep the helper bodies in shifrabot_mine.c for now.',
          check: function (r, H) {
            var h = r.files && r.files['my_face.h'];
            if (h == null) return 'Create the file my_face.h with the + button above the editor.';
            if (!/#\s*ifndef\s+MY_FACE_H/.test(h) || !/#\s*define\s+MY_FACE_H/.test(h) || !/#\s*endif/.test(h)) return 'Give my_face.h an include guard: #ifndef MY_FACE_H / # define MY_FACE_H / … / #endif.';
            if (!/\bt_face\s*;/.test(MSstrip(h))) return 'Move typedef struct s_face { … } t_face; into my_face.h.';
            if (/typedef\s+struct/.test(r.code)) return 'The typedef is still in shifrabot_mine.c too: keep it only in the header.';
            if (!/#include\s+"my_face\.h"/.test(r.src)) return 'shifrabot_mine.c needs #include "my_face.h".';
            if (/\)\s*\{/.test(MSstrip(h))) return 'No function bodies in a header: only prototypes ending with ;';
            var miss = ['my_show', 'my_set_mood', 'my_say_in'].filter(function (n) { return !new RegExp('\\b' + n + '\\s*\\([^)]*\\)\\s*;').test(h); });
            if (miss.length) return 'my_face.h needs the prototype of ' + miss[0] + ' (and of every other my_ helper).';
            if (r.compileErrors) return 'Fix the error first: ' + r.compileErrors[0].message;
            return endsSafe(r, H) || 'ShifraBot should end like before: message 0123456789ABCDE and a happy mood.';
          } },
        { short: 'my_face.c', text: 'Create `my_face.c`: `#include "my_face.h"`, then **move** every `my_` helper body into it. shifrabot_mine.c keeps only `main`. ▶ Run: the same show, from two `.c` files.',
          hint: 'Cut from `void my_blink` down to the end of `my_show`, paste it under the #include in my_face.c. If the linker says undefined reference, a helper got lost on the way.',
          check: function (r, H) {
            var c = r.files && r.files['my_face.c'];
            if (c == null) return 'Create the file my_face.c with the + button.';
            if (!/#include\s+"my_face\.h"/.test(c)) return 'my_face.c needs #include "my_face.h" (the types and defines live there now).';
            if (defs(r.code)) return 'shifrabot_mine.c still defines ' + defs(r.code) + ' helper(s): move every my_ body to my_face.c.';
            if (defs(c) < 5) return 'Move all your my_ helpers into my_face.c.';
            if (r.compileErrors) return (r.compileErrors[0].kind === 'link' ? 'The linker failed: ' : 'Fix the error first: ') + r.compileErrors[0].message;
            return endsSafe(r, H) || 'ShifraBot should end like before: message 0123456789ABCDE and a happy mood.';
          } },
        { short: 'Makefile', text: 'Add a **Makefile**: `NAME = shifrabot_mine`, `-Wall -Wextra -Werror`, `SRCS = shifrabot_mine.c my_face.c`, and the rules all, $(NAME), clean, fclean, re, .PHONY. Make the `.o` files depend on `my_face.h` too, so a change in the header rebuilds them. ▶ Run.',
          hint: 'Start from the Makefile of the "make: build with one word" card. The pattern rule: `%.o: %.c my_face.h`, then a TAB and `$(CC) $(CFLAGS) -c $< -o $@`.',
          check: function (r) {
            var t = r.files && r.files.Makefile;
            if (t == null) return 'Create a file named Makefile.';
            var M;
            try { M = SH.Make.parse(t, 'Makefile'); } catch (e) { return e.message + (e.hint ? ' ' + e.hint : ''); }
            var V = function (x) { return SH.Make.expand(x, M.vars, {}, Object.keys(r.files)).trim(); };
            if (V('$(NAME)') !== 'shifrabot_mine') return 'Set NAME = shifrabot_mine.';
            if (!/-Wall/.test(V('$(CFLAGS)')) || !/-Werror/.test(V('$(CFLAGS)')) || !/-Wextra/.test(V('$(CFLAGS)'))) return 'CFLAGS should be -Wall -Wextra -Werror.';
            var has = function (n) { return M.rules.some(function (x) { return V(x.targets.join(' ')).split(/\s+/).indexOf(n) >= 0; }); };
            var miss = ['all', 'shifrabot_mine', 'clean', 'fclean', 're'].filter(function (n) { return !has(n); });
            if (miss.length) return 'Missing rule: ' + (miss[0] === 'shifrabot_mine' ? '$(NAME)' : miss[0]) + '.';
            if (M.first !== 'all') return 'all: $(NAME) must be the first rule.';
            if (!/my_face\.h/.test(t)) return 'Make the .o files depend on my_face.h too (%.o: %.c my_face.h): a change in the header must rebuild them.';
            return true;
          } },
        { short: 'make', text: 'Open **>_ Terminal**: `make`, then `./shifrabot_mine`. Then try `touch my_face.h` and `make` again: watch which files are compiled again. Your ShifraBot is a real C project now.',
          hint: 'If make says missing separator, a command line starts with spaces: use the Tab key.',
          check: function (r, H) {
            if (!r.launch) return 'Run it from the >_ Terminal: make, then ./shifrabot_mine';
            if (!r.launch.byMake || r.launch.name !== 'shifrabot_mine') return 'Build it with make, then run ./shifrabot_mine';
            return endsSafe(r, H) || 'ShifraBot should end like before: message 0123456789ABCDE and a happy mood.';
          } }
      ] }
  ];

  STAGES.forEach(function (s, i) {
    s.n = i + 1; s.ref = R[s.id]; s.prev = i ? STAGES[i - 1].ref : ''; s.builds = s.builds || [];
    s.refFiles = FILES[s.id] || (i ? STAGES[i - 1].refFiles : null); s.prevFiles = i ? STAGES[i - 1].refFiles : null;
  });

  SH.Project = {
    stages: STAGES, fields: FIELDS, file: 'shifrabot_mine.c',
    of: function (unit) { return STAGES.filter(function (s) { return s.unit === unit; })[0] || null; },
    byId: function (id) { return STAGES.filter(function (s) { return s.id === id; })[0] || null; },
    // fields built when these stages are done → which of the 23 bytes light up in the blueprint
    built: function (doneIds) { return FIELDS.filter(function (f) { return doneIds.indexOf(f.by) >= 0; }); }
  };
})();
