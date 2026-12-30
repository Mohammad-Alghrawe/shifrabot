# Changelog

All notable changes to ShifraBot (app and firmware, released together with one version number).
The development history before the first public release is in [docs/HISTORY-0.x.md](docs/HISTORY-0.x.md).

## [Unreleased]

- **Quiz on Face:** saved quiz settings are checked when they are loaded and never put into the page as HTML.
- **Makefile:** `$(patsubst …)` keeps `$&` and similar characters in a file name as they are, like GNU make.
- `SECURITY.md`: how to report a security problem privately. The four CodeQL code scanning alerts are fixed.

## [1.1.0] — 2026-12-21 · firmware updates over WiFi

### The robot (firmware 1.1.0)
- **Online updates from GitHub Releases.** Once a day the robot looks for a newer version. It says
  `New v1.2.0!` on the face, marks **WiFi \*** in Settings and offers **Install** on the new UPDATE screen
  (Settings → WiFi → Update). It installs only after two taps on the robot.
- **Signed:** a release must carry a manifest signed with the maker's key (ECDSA P-256; public key in
  `firmware/ShifraBot/fw_pubkey.h`, private key offline). The robot checks the signature, the board, that the
  version is newer (no downgrades), then the file's size, SHA-256 and ESP32 image header. HTTPS with
  certificate checks; the download URL is built by the robot, never taken from the network.
- **Safe to fail:** the new firmware goes into the second app slot and is used only if every check passed. It is
  kept only after it ran 60 s; if it crashes before that, the bootloader brings the old one back and the robot
  says *Update undone*.
- **Local updates** from the Arduino IDE (network port) or a browser (`http://shifrabot.local`), only while the
  UPDATE screen is open (10 min), with a new random 6-letter code shown on the robot each time; 5 wrong codes
  close the window. `OTA_PASSWORD` in `wifi_secrets.h` sets a fixed password instead.
- **Update animation:** the face watches a progress bar (eyes follow it, blink, wink half way), smiles when done,
  frowns if it fails; after the restart: *Updated! v1.1.0 → v1.2.0* with confetti, then `Now v1.2.0!`.
- **Partition Scheme is now *Minimal SPIFFS (1.9MB APP with OTA)*** (two app slots; the firmware is ~1.45 MB).
  Install 1.1.0 once by wire; settings and saved WiFi are kept. Without a working USB port:
  [firmware/UPDATE.md](firmware/UPDATE.md) part A shows how to flash through the serial pins.
- Needs the esp32 boards 3.1 or newer (compiled with 3.3.13 and 4.0.0).
- New tabs `ota.ino`, `update.ino`, `fw_verify.h`, `fw_pubkey.h`. Protocol unchanged (1).

### Tools and tests
- `tools/fw-release.js`: `keygen` (private key to `~/.shifrabot/`, with a passphrase), `sign` (checks the `.bin`:
  ESP32 image, chip, `FW_VERSION` inside, size; writes the signed manifest to `dist/`), `verify`.
- `tests/test-fw-sign.js` (on every push): tampered manifests, wrong keys, wrong images, and no private key in
  the repo. `firmware/test/fw_verify_test.cpp`: the robot's C check against the tool's signatures, broken
  manifests and 20 000 random changes. `firmware/test/ota_sim.cpp`: the UPDATE screen, codes, window and animation.
- `.gitignore`: `dist/`, `*.pem`, `*.key`, the Arduino IDE's `build/` folder.
- Build pages (English and Arabic): partition scheme, how to update later, what to do with a broken USB port.
- `firmware/UPDATE.md` after the first real update (22 Dec): important notes; serial wiring and power for
  FT232RL adapters (jumper on 3.3V, 5 V from the 5V pad, RXD0 = 5th pad from the top); the firewall rule the IDE
  upload needs (Windows Defender, ESET: no fixed port); the IDE's error messages (`No response from device`,
  missing *Hash* library, duplicate ArduinoOTA, slow builds); a `#error` for a wrong partition scheme.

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
