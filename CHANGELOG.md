# Changelog

All notable changes to ShifraBot (app and firmware, released together with one version number).
The development history before the first public release is in [docs/HISTORY-0.x.md](docs/HISTORY-0.x.md).

## [Unreleased]

### Security (audit of 18 December 2026)
- App: a `?host=` link only fills in the robot's address; the student presses **Connect** (it used to connect by itself).
- App: messages from the robot must be JSON objects with a `type`; a device sending `null`, arrays or a touch
  without a zone no longer throws errors in the app. File names in the course's output are escaped.
- Firmware: Focus times from the app are kept in range (1–120 min work, 1–60 min breaks, 1–10 cycles) and are
  written to flash only when they change, so a flood of commands can't wear the flash.
- Tests: `firmware/test/net_fuzz.cpp` (hostile WebSocket messages, `SANITIZE=1` for AddressSanitizer),
  `tools/browser-security-check.py` + `tests/evil-robot.js` (XSS checks in Chrome, online and downloaded app).
- Repo: `wifi_secrets.h` is ignored by git; Dependabot keeps the workflow's actions up to date.

## [1.0.0] — 2026-12-15 · first public release

### The app
- **Course:** 26 units, 175 cards, 111 guided practice steps, 139 memory movies, a *predict first* question on
  most cards, a printable notebook.
- **64 exercises** with a grader (functions, programs, headers, Makefiles), **10 missions**, and
  **Build your own ShifraBot** in 15 stages.
- **"gcc says"**: under every compile error and warning, the message gcc prints for the same mistake.
- **Toolchain in the browser:** preprocessor, compiler, linker, `make`, terminal, virtual machine with a 64 KB
  memory view. Works from `file://` and online, nothing runs on a server.
- **Focus** timer and **Quiz** on the robot's face, started from the app.

### The robot (firmware 1.0.0)
- The face is a 23-byte struct, driven by the app over WiFi (WebSocket, port 81, protocol 1: [docs/PROTOCOL.md](docs/PROTOCOL.md)).
- **LEARN without a computer:** swipe up on the face for Quiz (140 questions), Focus and a swipeable C
  cheatsheet (84 cards).
- WiFi setup on the robot itself (network list and keyboard), fallback access point, `shifrabot.local`.

### Since 0.14
- **The name is ShifraBot everywhere** (app, course, robot screen, docs, files): firmware folder
  `firmware/ShifraBot/`, robot address `shifrabot.local`, access point `ShifraBot-xxxx` (password `shifrabot`),
  the header `shifrabot.h` (the old `#include "shifra.h"` still compiles). Saved progress and the robot's saved
  settings and WiFi are kept.
- Release layout: `app/` (css, js by role), `firmware/`, `tests/`, `tools/`, `docs/`; MIT license.
- Firmware: English comments only; split into Arduino tabs by topic (behaviour, draw, focus_quiz, learn,
  network, settings, touch, wifi_screens) plus `board.h`. The code is unchanged: a check confirms that the tabs
  contain exactly the lines of the former single file.
- The preprocessor evaluates `#if` with its own parser (C precedence and C integer division) instead of
  `Function()`, so the web edition needs no `'unsafe-eval'`.
- Every built-in example now includes the headers it uses, so the first program a visitor runs has no warning.
- New tests: `test-examples`, `test-preprocessor`. The firmware test joins the tabs exactly like the Arduino IDE.
