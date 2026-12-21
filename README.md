<p align="center">
  <img src="docs/img/banner.png" alt="ShifraBot: learn C by writing into a robot's memory" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Mohammad-Alghrawe/shifrabot/releases/latest"><img src="https://img.shields.io/github/v/release/Mohammad-Alghrawe/shifrabot?style=flat-square&color=3DDCC8&label=release" alt="Latest release"></a>
  <a href="https://github.com/Mohammad-Alghrawe/shifrabot/actions/workflows/pages.yml"><img src="https://img.shields.io/github/actions/workflow/status/Mohammad-Alghrawe/shifrabot/pages.yml?branch=main&style=flat-square&label=tests%20%2B%20site" alt="Tests and site"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-7C5CFF?style=flat-square" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/C-from%20zero-00599C?style=flat-square&logo=c&logoColor=white" alt="C from zero">
  <img src="https://img.shields.io/badge/ESP32-WT32--SC01-E7352C?style=flat-square&logo=espressif&logoColor=white" alt="ESP32 WT32-SC01">
  <img src="https://img.shields.io/badge/runs%20in-the%20browser-FF9F1C?style=flat-square&logo=googlechrome&logoColor=white" alt="Runs in the browser">
</p>

<p align="center">
  <a href="https://mohammad-alghrawe.github.io/shifrabot/app/"><img src="https://img.shields.io/badge/Try_it_online-3DDCC8?style=for-the-badge&logo=googlechrome&logoColor=black" alt="Try it online"></a>
  <a href="https://mohammad-alghrawe.github.io/shifrabot/build.html"><img src="https://img.shields.io/badge/Build_the_robot-E7352C?style=for-the-badge&logo=espressif&logoColor=white" alt="Build the robot"></a>
  <a href="https://github.com/Mohammad-Alghrawe/shifrabot/releases/latest"><img src="https://img.shields.io/badge/Download_the_app-7C5CFF?style=for-the-badge&logo=github&logoColor=white" alt="Download the app"></a>
  <a href="https://buymeacoffee.com/mohammadalghrawe"><img src="https://img.shields.io/badge/Support_the_maker-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Support on Buy Me a Coffee"></a>
</p>

<p align="center">
  <a href="https://mohammad-alghrawe.github.io/shifrabot/">Website</a> ·
  <a href="https://mohammad-alghrawe.github.io/shifrabot/ar.html">الموقع بالعربية</a> ·
  <a href="https://mohammad-alghrawe.github.io/shifrabot/build-ar.html">دليل التجميع بالعربية</a>
</p>

---

**ShifraBot** is a small robot with a face, and a browser app that teaches C from zero.
The robot's face is one **23-byte `struct`** in memory: every byte your program writes shows up on the robot.

```c
#include <string.h>

int main(void)
{
    strcpy(face.message, "Hello!");   // bytes 0–15
    face.mood = MOOD_HAPPY;           // byte 16: the robot smiles
    face.eye_color = COLOR_PINK;      // byte 20: pink eyes
    return (0);
}
```

No robot yet? The **virtual robot** in the app does everything the real one does.

<p align="center">
  <img src="docs/img/app.png" alt="The app on a computer and on a phone: code, the robot's face and its memory" width="100%">
</p>

## ✨ What's inside

| Feature | What you get |
|---|---|
| 📚 **26-unit course** | From `write(1, "Hi", 2)` to pointers, the heap, bits, memory safety and Makefiles. 175 short cards with code you run on the robot, a *predict first* question in each unit, 111 guided practice steps. |
| 🎞️ **Memory movies** | 139 of them: step through a program and watch every byte change, with real addresses, the stack and the heap. |
| 🏋️ **64 exercises** | An automatic grader that says what went wrong, plus **10 missions** with up to 3 stars. |
| 🤖 **Build your own ShifraBot** | One file that grows, in 15 stages, into a real project with headers and a Makefile. |
| 🧰 **A C toolchain in the browser** | Preprocessor, compiler, linker, `make`, a terminal, breakpoints, and a virtual machine with 64 KB of memory. Nothing to install, nothing runs on a server. |
| 💬 **"gcc says"** | Every error and warning also shows how `gcc` would say it, so the real compiler feels familiar. |
| 🍅 **On the robot, no computer needed** | A quiz (140 questions), a Focus timer and a swipeable C cheatsheet (84 cards). |
| 📱 **Any screen** | Computer, tablet or phone. |

## 🚀 Quick start

| | How | Robot? |
|---|---|---|
| **1. Online** | Open **[the online app](https://mohammad-alghrawe.github.io/shifrabot/app/)** and press **▶ Run**. | Virtual only |
| **2. Downloaded** | Get the zip from **[Releases](https://github.com/Mohammad-Alghrawe/shifrabot/releases/latest)**, unzip it, open `app/index.html` in Chrome or Edge. Works straight from the disk. | Virtual or real |
| **3. With your robot** | Upload the firmware (below), then in the downloaded app type `shifrabot.local` and press **Connect**. | Real |

The online app never connects to a robot or to anything on your network: that is on purpose. To use a real robot, use the downloaded app.

## 🔧 The robot

<img src="hardware/preview/04_exploded.png" alt="The ShifraBot case, exploded view" width="300" align="right">

A **WT32-SC01** board (ESP32 with a 3.5" 480×320 touch screen) in a 3D-printed head.
The basic build needs **no soldering** and costs about **28–55 €**.

- 📖 **[Assembly guide](https://mohammad-alghrawe.github.io/shifrabot/build.html)** · **[بالعربية](https://mohammad-alghrawe.github.io/shifrabot/build-ar.html)**: parts, budget, power, 9 steps, troubleshooting.
- 🧩 **[Case files](hardware/)**: STL files you can print. GitHub shows them in 3D.
- 💾 **[Firmware](firmware/)**: open `firmware/ShifraBot/ShifraBot.ino` in the Arduino IDE, install **LovyanGFX** and **WebSockets** (Markus Sattler), choose *ESP32 Dev Module* and the partition scheme *Minimal SPIFFS (1.9MB APP with OTA)*, and upload. After that, new versions install over WiFi (Settings → WiFi → Update). Details in [firmware/README.md](firmware/README.md) and [firmware/UPDATE.md](firmware/UPDATE.md).

The app and the firmware share one version number and are released together.

<br clear="right">

## 👩‍🏫 For teachers

Links that open the app where you want it (add them to `app/index.html` or to the online address):

| Link | Opens |
|---|---|
| `?unlock=1` | every unit, without the order |
| `?unit=for&part=learn` | one unit, one part |
| `?ex=putnbr/00` | one exercise |
| `?mission=radar` | one mission |
| `?virtual=1` | straight on the virtual robot |

More in [docs/TEACHERS.md](docs/TEACHERS.md).

## 🔒 Safe by design

- Student code runs in the browser, inside the app's own virtual machine. It never runs as JavaScript and never reaches a server.
- Programs, progress and settings stay in the browser. No accounts, no cookies, no tracking.
- The online app cannot reach any robot or device on your network: its Content-Security-Policy only allows the site itself.
- Hostile programs (macro bombs, endless recursion, writing past memory…) are tested on every push. See [docs/SECURITY-TESTS.md](docs/SECURITY-TESTS.md).
- The robot installs an online update only after a tap on its own screen, and only if the firmware is signed with the maker's key (kept offline, never on GitHub). If the new version doesn't start, the old one comes back.
- The robot has no password on its WebSocket yet: use it on a network you trust.

## ☕ Support

ShifraBot is free and open source. If it helps you or your students, you can support the maker on
**[Buy Me a Coffee](https://buymeacoffee.com/mohammadalghrawe)**. It buys time for new lessons, add-ons and ideas.

---

<details>
<summary><b>🛠️ For developers: repository, tests, releasing</b></summary>

### Repository
```
app/                 the web app (open app/index.html)
  css/app.css
  js/core/           version
  js/compiler/       preprocessor + compiler (cc.js), virtual machine (vm.js), linker, make, "gcc says"
  js/robot/          the Face struct, drawing, WebSocket link, virtual robot, effects
  js/ui/             app wiring, editor, IDE, terminal, memory view, diagrams, course UI, Focus, Quiz
  js/course/         lessons, exercises, missions, Build-your-own stages, quiz bank, cheatsheet
firmware/
  ShifraBot/         the Arduino sketch (ShifraBot.ino + tabs, board.h, generated shifrabot_data.h)
  tools/gen-data.js  writes shifrabot_data.h from the quiz bank and the cheatsheet
  test/              compiles the firmware on a PC and simulates it, with screenshots
hardware/            the 3D-printable case: STL files and previews
site/                the website around the app: landing page (English, Arabic), build pages, web edition
tests/               Node tests for everything in app/
tools/               helpers: run a C file in Node, build the website, build the teacher's solutions file
docs/                protocol, teacher notes, security tests, development history
```

### Tests (Node 18+)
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
| `test-security` | 11 hostile programs are refused or stopped, never crash or freeze the page |

After changing `quiz-bank.js` or `cheatsheet.js`, run `node firmware/tools/gen-data.js`.

### Website
Every push to `main` runs the tests, builds the site with `python3 tools/build-pages.py` and publishes it on
GitHub Pages (`.github/workflows/pages.yml`). The build stops if teacher solutions, tests or firmware would be
published, if a link is broken, or if a page has JavaScript or inline styles where the CSP forbids them.

### Releasing
1. All tests pass (app and firmware).
2. Bump the version in `VERSION`, `app/js/core/version.js` and `FW_VERSION` in `firmware/ShifraBot/ShifraBot.ino`.
3. `node firmware/tools/gen-data.js`, then add a section at the top of `CHANGELOG.md`.
4. `git tag v<version>` and `git archive --prefix=shifrabot/ -o ShifraBot_v<version>.zip v<version>`.
5. On GitHub: **Releases → Draft a new release**, attach the zip, label **None** (not Pre-release).

The teacher's solutions file (`node tools/build-solutions.js` → `teacher/`) is never committed or published.

</details>

## 📄 License

[MIT](LICENSE) © 2026 Mohammad Alghrawe · Fonts on the website: SIL Open Font License (see `site/fonts/`).
