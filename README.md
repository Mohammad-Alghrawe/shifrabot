# ShifraBot — learn C by writing into a robot's memory

ShifraBot is a small robot with a face, and a browser app that teaches C from zero. The robot's face is one
23-byte `struct` in memory: every byte your program writes shows up on the robot.

- **26-unit course**, from `write(1, "Hi", 2)` to pointers, the heap, bits, memory safety and Makefiles.
  Every unit has short cards with code you run on the robot, a *predict first* question, guided practice,
  a memory movie that steps through your program byte by byte, and **"gcc says"** under every error.
- **64 exercises** with an automatic grader, **10 missions**, and *Build your own ShifraBot*: one file that grows
  into a real project with headers and a Makefile.
- **A real C toolchain in the browser**: preprocessor, compiler, linker, `make`, a terminal, a virtual machine
  with 64 KB of memory. Nothing is installed, nothing runs on a server.
- **On the robot, without a computer**: a quiz (140 questions), a Focus timer and a swipeable C cheatsheet (84 cards).

Try it online with the virtual robot: **https://mohammad-alghrawe.github.io/shifrabot/app/** · Build the robot: **https://mohammad-alghrawe.github.io/shifrabot/build.html**

## Run the app
Open `app/index.html` in Chrome or Edge. It works straight from the disk (`file://`): no server, no build step.
Choose **Use the virtual robot**, or type your robot's address (`shifrabot.local`) and press **Connect**.

Teacher links: `app/index.html?unlock=1` opens every unit · `?unit=for&part=learn` · `?ex=putnbr/00` ·
`?mission=radar` · `?virtual=1` (see [docs/TEACHERS.md](docs/TEACHERS.md)).

## The robot
A WT32-SC01 board (ESP32, 3.5" 480×320 touch screen) in a 3D-printed head. The firmware is in
[`firmware/ShifraBot`](firmware/ShifraBot): open `ShifraBot.ino` in the Arduino IDE, install **LovyanGFX** and
**WebSockets** (Markus Sattler), choose *ESP32 Dev Module* and upload. Details in [firmware/README.md](firmware/README.md).
The app and the firmware share one version number and are released together.

## Repository
```
app/                 the web app (open app/index.html)
  css/app.css
  js/core/           version
  js/compiler/       preprocessor + compiler (cc.js), virtual machine (vm.js), linker, make, "gcc says"
  js/robot/          the Face struct, drawing, WebSocket link, virtual robot, effects
  js/ui/             app wiring, editor, IDE, terminal, memory view, diagrams, course UI, Focus, Quiz
  js/course/         lessons, exercises, missions, Build-your-own stages, quiz bank, cheatsheet
firmware/
  ShifraBot/            the Arduino sketch (ShifraBot.ino + tabs, board.h, generated shifrabot_data.h)
  tools/gen-data.js  writes shifrabot_data.h from the quiz bank and the cheatsheet
  test/              compiles the firmware on a PC and simulates it, with screenshots
tests/               Node tests for everything in app/
tools/               helpers: run a C file in Node, build the teacher's solutions file
docs/                protocol, teacher notes, development history
```

## Tests (Node 18+)
```
for t in tests/test-*.js; do node "$t" || break; done   # the whole app
sh firmware/test/run.sh                                   # the firmware (needs g++ and python3 with Pillow)
sh tests/gcc/compare.sh                                   # same output as gcc (needs gcc)
```
| Test | Checks |
|---|---|
| `test-engine` | compiler and runtime messages |
| `test-preprocessor` | `#if` arithmetic (C precedence and integer division) |
| `test-lessons` | every card runs as described, every practice step, every memory movie |
| `test-exercises` | every reference solution passes, every starter and known mistake fails |
| `test-missions` / `test-project` | missions and *Build your own ShifraBot* stages |
| `test-linker` | several files: guards, linker errors, file:line mapping |
| `test-gccsay` | the gcc wording shown under ShifraBot's messages |
| `test-focus-quiz` | Focus and Quiz state machines, quiz bank rules, protocol to the robot |
| `test-examples` | the editor's built-in examples compile cleanly and run |

After changing `quiz-bank.js` or `cheatsheet.js`, run `node firmware/tools/gen-data.js`.

## Releasing
1. All tests pass (app and firmware).
2. Bump the version in `VERSION`, `app/js/core/version.js` and `FW_VERSION` in `firmware/ShifraBot/ShifraBot.ino`.
3. `node firmware/tools/gen-data.js`, then add a section at the top of `CHANGELOG.md`.
4. `git tag v<version>` and `git archive --prefix=shifrabot/ -o ShifraBot_v<version>.zip v<version>`.

The teacher's solutions file (`node tools/build-solutions.js` → `teacher/`) is never committed or published.

## License
[MIT](LICENSE) © 2026 Mohammad Alghrawe
