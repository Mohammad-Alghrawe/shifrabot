# ShifraBot firmware (WT32-SC01 / ESP32)

`ShifraBot/` is the Arduino sketch of the robot. Its version (`FW_VERSION` in `ShifraBot.ino`) is the app's version;
the robot shows it on its splash screen and the app shows it in its top bar (`fw 1.0.0`).

## Files
The Arduino IDE opens every file of the folder as a tab and joins the `.ino` tabs into one program:
`ShifraBot.ino` first, then the others in alphabetical order.

| File | Contents |
|---|---|
| `ShifraBot.ino` | configuration (board, WiFi, versions), types, global state, `setup()`, `loop()` |
| `board.h` | display, touch and backlight of the two supported boards |
| `shifrabot_data.h` | 140 quiz questions and 84 cheatsheet cards. **Generated** by `node firmware/tools/gen-data.js` from the app's `quiz-bank.js` and `cheatsheet.js`; don't edit it by hand |
| `behaviour.ino` | what the face does on its own: look around, blink, moods, sleep |
| `draw.ino` | drawing the Face struct (normal and hacker look) |
| `focus_quiz.ino` | Focus timer and Quiz, run by the robot itself |
| `learn.ino` | LEARN menu: quiz and focus setup, the C cheatsheet |
| `network.ino` | WiFi, mDNS, WebSocket and the JSON protocol |
| `settings.ino` | saved settings and the settings screen |
| `touch.ino` | touch zones, taps, swipes, long press, the secret code |
| `wifi_screens.ino` | WiFi info, network list, on-screen keyboard |

A global used by several tabs belongs in `ShifraBot.ino`: a tab later in the alphabet is joined after the
code that would use it.

## Upload
1. Copy the whole **`ShifraBot` folder**.
2. Arduino IDE: board **ESP32 Dev Module** for the WT32-SC01. For the WT32-SC01 Plus choose **ESP32S3 Dev
   Module** and, at the top of `ShifraBot.ino`, use `#define BOARD_WT32_SC01_PLUS` instead of `BOARD_WT32_SC01`.
3. Libraries (Library Manager): **LovyanGFX**, **WebSockets** by Markus Sattler.
4. Optional: a `wifi_secrets.h` next to `ShifraBot.ino`:
   ```c
   #define WIFI_SSID "your network"
   #define WIFI_PASS "your password"
   ```
   Without it, choose the network on the robot: tap a cheek 3 times → Settings → WiFi → Networks.
5. Upload. The splash screen shows `v1.0.0`.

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
- **Flash:** the questions and cards are about 33 KB of `const` data, which stays in flash. With *ESP32 Dev
  Module* the program has 1.25 MB. If the IDE ever reports more than ~90 % of program storage, choose
  *Tools → Partition Scheme → Huge APP (3MB No OTA/1MB SPIFFS)*.
- **RAM:** a card is read from flash while it is drawn; a quiz copies only the questions you chose. PSRAM is
  not needed (*Tools → PSRAM* can stay *Disabled*).

## Protocol
WebSocket on port 81, binary frames for the 23-byte face, JSON for everything else: see
[../docs/PROTOCOL.md](../docs/PROTOCOL.md). There is no password: use the robot on a network you trust.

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

The firmware has not been compiled here for the ESP32 itself: the Arduino IDE prints the real program size
(`Sketch uses … bytes`).
