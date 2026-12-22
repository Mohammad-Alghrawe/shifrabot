# ShifraBot firmware (WT32-SC01 / ESP32)

`ShifraBot/` is the Arduino sketch of the robot. Its version (`FW_VERSION` in `ShifraBot.ino`) is the app's version;
the robot shows it on its splash screen and the app shows it in its top bar (`fw 1.1.0`).

## Files
The Arduino IDE opens every file of the folder as a tab and joins the `.ino` tabs into one program:
`ShifraBot.ino` first, then the others in alphabetical order.

| File | Contents |
|---|---|
| `ShifraBot.ino` | configuration (board, WiFi, versions), types, global state, `setup()`, `loop()` |
| `board.h` | display, touch and backlight of the two supported boards |
| `fw_pubkey.h` | the maker's **public** key for signed online updates. **Generated** by `node tools/fw-release.js keygen`; empty = online updates off |
| `fw_verify.h` | checks a signed update manifest (plain C++ + mbedTLS, also tested on a PC) |
| `shifrabot_data.h` | 140 quiz questions and 84 cheatsheet cards. **Generated** by `node firmware/tools/gen-data.js` from the app's `quiz-bank.js` and `cheatsheet.js`; don't edit it by hand |
| `behaviour.ino` | what the face does on its own: look around, blink, moods, sleep |
| `draw.ino` | drawing the Face struct (normal and hacker look) |
| `focus_quiz.ino` | Focus timer and Quiz, run by the robot itself |
| `learn.ino` | LEARN menu: quiz and focus setup, the C cheatsheet |
| `network.ino` | WiFi, mDNS, WebSocket and the JSON protocol |
| `ota.ino` | the UPDATE screen; local updates from the Arduino IDE or a browser, with a code shown on the robot |
| `settings.ino` | saved settings and the settings screen |
| `touch.ino` | touch zones, taps, swipes, long press, the secret code |
| `update.ino` | online updates from GitHub Releases, the update animation, keeping or rolling back a new firmware |
| `wifi_screens.ino` | WiFi info, network list, on-screen keyboard |

A global used by several tabs belongs in `ShifraBot.ino`: a tab later in the alphabet is joined after the
code that would use it.

## Upload
1. Copy the whole **`ShifraBot` folder**.
2. Arduino IDE with the **esp32** boards by Espressif, **3.1 or newer** (Boards Manager). Board **ESP32 Dev
   Module** for the WT32-SC01. For the WT32-SC01 Plus choose **ESP32S3 Dev Module** and, at the top of
   `ShifraBot.ino`, use `#define BOARD_WT32_SC01_PLUS` instead of `BOARD_WT32_SC01`.
3. **Tools → Partition Scheme → Minimal SPIFFS (1.9MB APP with OTA/190KB SPIFFS)**. It has two app slots, which
   updates over WiFi need, and room for the firmware (the *Default* scheme is too small since 1.1.0).
4. Libraries (Library Manager): **LovyanGFX**, **WebSockets** by Markus Sattler. (ArduinoOTA, WebServer,
   HTTPClient and Update come with the ESP32 boards.)
5. Optional: a `wifi_secrets.h` next to `ShifraBot.ino`:
   ```c
   #define WIFI_SSID "your network"
   #define WIFI_PASS "your password"
   ```
   Without it, choose the network on the robot: tap a cheek 3 times → Settings → WiFi → Networks.
6. Upload. The splash screen shows `v1.1.0`.

The USB port doesn't work? Upload once through the serial pins with a USB-to-serial adapter:
[UPDATE.md](UPDATE.md), part A.

## Updates
On the robot: **Settings → WiFi → Update**. Full guide, wiring and error messages: [UPDATE.md](UPDATE.md).
- **Online:** once a day the robot looks at the latest GitHub Release. A new version shows on the face
  (`New v1.2.0!`) and as **Install** on the UPDATE screen. It installs only after two taps on the robot, and only
  if it is signed with the maker's key (`fw_pubkey.h`), newer than the running one and made for this board.
- **Local:** from the Arduino IDE (network port `shifrabot at …`) or a browser (`http://shifrabot.local`), while
  the UPDATE screen is open (10 minutes), with the 6-letter code it shows. The IDE way needs a firewall rule on
  the PC for `espota.exe` (the robot connects back to the PC): [UPDATE.md](UPDATE.md), B2.1. The browser way
  needs none.
- **Safe to fail:** the new firmware goes into the other app slot; it is used only if it arrived whole and
  correct, and kept only after it ran for 60 seconds. If it crashes or is switched off before that, the old
  one starts again.
- **Releasing** a new version (maker only): [UPDATE.md](UPDATE.md), part C.

On the network the robot is `shifrabot.local`. Without WiFi it opens its own access point
`ShifraBot-xxxx` (password `shifrabot`, set by `AP_PASSWORD`).

## On the robot
| Gesture | Does |
|---|---|
| tap an eye | blink, a little annoyed |
| tap a cheek 3 times | Settings (brightness, colour, blink speed, WiFi, Learn) |
| eyes left, right, left, right | the hacker look |
| hold 1.5 s | sleep / wake; stops Focus, Quiz or the hacker look |
| swipe up on the face | **LEARN**: Quiz, Focus, Cheatsheet |

**Quiz:** a unit (or all units) and 5–20 questions; tap the box with your answer, the face reacts.
**Focus:** work minutes, break minutes, rounds; tap a cheek to pause.
**Cheatsheet:** swipe up / down for the next / previous card, left / right for the next / previous unit, **X** to
close; it reopens where you left it, and shows a running Focus timer.

## Memory (WT32-SC01: ESP32-WROVER-B, 4 MB flash, 8 MB PSRAM, 520 KB RAM)
- **Flash:** with *Minimal SPIFFS* each of the two app slots has 1.9 MB; firmware 1.1.0 uses about 1.45 MB of it
  (HTTPS and the update code are ~200 KB). The questions and cards are about 33 KB of `const` data, which stays
  in flash. Don't choose *Huge APP (No OTA)*: it has a single slot, so the robot could only be updated by wire.
- **RAM:** a card is read from flash while it is drawn; a quiz copies only the questions you chose. PSRAM is
  not needed (*Tools → PSRAM* can stay *Disabled*).

## Protocol
WebSocket on port 81, binary frames for the 23-byte face, JSON for everything else: see
[../docs/PROTOCOL.md](../docs/PROTOCOL.md). There is no password: use the robot on a network you trust.
Updates use port 3232 (Arduino IDE) and port 80 (browser) only while the UPDATE screen is open, with its code.

## Test without the robot
```
sh firmware/test/run.sh          # needs g++, python3 (with Pillow for the screenshots) and node
python3 firmware/test/shots.py   # the simulator's screenshots → PNG in firmware/test/shots/
```
`run.sh` regenerates `shifrabot_data.h`, joins the tabs like the Arduino IDE (and places the function
prototypes where it does), and compiles the firmware for the PC. The display is a framebuffer that draws with
the robot's own fonts (`test/stub/fonts`, Adafruit GFX, BSD license); WiFi and WebSocket are stubs. Drawing and
saving settings take time like on the robot, so timing bugs show up here too.
- `quiz_sim`: a 20-question quiz exactly as the app sends it.
- `learn_sim`: the LEARN menu driven through the touch screen (swipes with dropped readings included), and a
  check that every question, answer, card and unit name fits the screen.
- `net_fuzz`: hostile WebSocket messages.
- `ota_sim`: the UPDATE screen, its codes and window, the update animation (screenshots `3xx_*`), keeping a new
  firmware. ArduinoOTA, WebServer, HTTPClient and Update are stubs; there is no internet.
- `fw_verify`: the robot's signature check (`fw_verify.h`) against manifests signed by `tools/fw-release.js`,
  broken ones and 20 000 random changes. Needs the mbedTLS headers (`sudo apt install libmbedtls-dev`).

1.1.0 was compiled for the ESP32 and the ESP32-S3 with the esp32 boards 3.3.13 and 4.0.0 (no warnings in the new
tabs). The Arduino IDE prints the real program size (`Sketch uses … bytes`).
