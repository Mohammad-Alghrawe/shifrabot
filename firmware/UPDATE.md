# Updating the ShifraBot firmware

Since firmware **1.1.0** the robot updates itself over WiFi. You need a cable, or wires on the serial pins,
**only once**: to install 1.1.0 with the right partition scheme. After that:

- **Online:** the robot finds new versions on GitHub by itself and installs one when you tap **Install** on it.
- **Local:** you upload your own build from the Arduino IDE or a browser, with a code the robot shows.

| Part | For | |
|---|---|---|
| **A** | everyone, once | Install 1.1.0 by wire: USB, or the **GPIO pins** if the USB port is broken |
| **B** | everyone | Update: online from GitHub, or local from the Arduino IDE / a browser |
| **C** | the maker | Publish a signed update on GitHub |
| **D** | everyone | How the updates are protected, and what to do when something goes wrong |

---

## A. Once, by wire

### A1. With the USB cable
Arduino IDE → **Tools**:
- Board **ESP32 Dev Module** (WT32-SC01) or **ESP32S3 Dev Module** (WT32-SC01 Plus), esp32 boards **3.1 or newer**.
- **Partition Scheme: Minimal SPIFFS (1.9MB APP with OTA/190KB SPIFFS)**. This is the important one: it has
  two app slots, which every later update needs. *(The robot's settings and saved WiFi survive.)*

Then **Upload**. The splash screen shows **v1.1.0**.

### A2. Through the GPIO pins (the USB port is broken)
The ESP32 can always be flashed through its first serial port (UART0). The board's USB port only connects a
USB-to-serial chip to these same pins, so an external **USB-to-serial adapter** does the same job.

**You need**
- A **USB-to-serial adapter with 3.3 V logic**: CP2102, CH340G/CH340C, FT232RL (jumper set to 3.3 V).
  A 5 V-logic adapter can damage the ESP32.
- 4–5 thin wires, a soldering iron, a multimeter, and one extra wire for **IO0** (download mode).

**WT32-SC01** (ESP32-WROVER-B, the default board in `ShifraBot.ino`) has no separate debug header, but its
2 × 20 expansion header (2 mm pitch, on the back) carries almost everything. The board has it twice, once upright
and once sideways, with the same 40 pins. Pin numbers from the WT32-SC01 datasheet: odd pins 1–39 in one row,
even pins 2–40 in the other.

| Signal | Header pin | Goes to |
|---|---|---|
| +5V | 1, 2, 39 or 40 | adapter **5V** (power, see below) |
| GND | 5, 6, 7, 8, 33, 34, 35 or 36 | adapter **GND** |
| TXD (TXD0, GPIO1) | **21** | adapter **RX** |
| IO0 (`IO0/I2S_MCLK`) | **24** | **GND only while you reset** (download mode) |
| ESP32_EN (reset) | **18** | not needed: use the board's **RST** button (or touch pin 18 to GND for a moment) |
| **RXD0 (GPIO3)** | **not on the header** | adapter **TX**: solder one wire to **pad 34** of the ESP32-WROVER-B module |

RXD0 is the only signal you have to take from the module itself: its castellated edge pad **34**, seen from the
top with the antenna up, is on the right side, the 10th pad from the bottom (pins 25–38 run up the right side;
pad 35 next to it is TXD0, pad 38 at the top is GND).

Before you connect anything, check with the multimeter (board unplugged): the header's GND pins beep against the
USB-C shell, and pin 21 beeps against module pad 35 (TXD0). If they don't, your board revision differs: stop and
compare with its datasheet.

**WT32-SC01 Plus** (ESP32-S3) has a 7-pin **debug header** (MX1.25) for this: 1 = +5V, 2 = +3.3V (reference
only, not an input), 3 = TXD0, 4 = RXD0, 5 = EN, 6 = BOOT (GPIO0), 7 = GND. TXD0 → adapter RX, RXD0 → adapter TX,
GND → GND, BOOT → GND while you reset.

```
 USB-to-serial (3.3 V)              WT32-SC01
 ┌─────────────┐
 │         GND ├──────────────────── GND         header pin 6 (or 5, 7, 8)
 │          TX ├──────────────────── RXD0        module pad 34 (soldered)   TX goes to RX,
 │          RX ├──────────────────── TXD0        header pin 21              RX goes to TX
 │          5V ├──────────────────── +5V         header pin 2 (or 1, 39, 40)
 └─────────────┘
                     extra wire:     IO0         header pin 24 ── to GND only while you reset
```

**Power**
- Feed the board through **+5V and GND** (header or pads): from the adapter's **5V** pin (it comes from your computer's
  USB, enough for the board) or from the battery module of the advanced build. **Never both at once.**
- Not from the adapter's 3.3V pin: most adapters cannot give the ~200 mA the screen needs.
- Check with a multimeter that nothing is shorted **before** you plug the adapter in.

**Upload**
1. Tools as in A1 (board, **Minimal SPIFFS**), **Upload Speed 115200** (wires are slower than a cable), and the
   adapter's port (`COM…` on Windows, `/dev/ttyUSB0` or `/dev/cu.usbserial…` on Linux/macOS).
2. Download mode: connect **IO0 to GND**, press and release **RST**, then free IO0 (or leave it until the upload
   has started).
3. **Upload**. The IDE prints `Connecting....`, then `Writing at 0x…`. If it stays at `Connecting...`, repeat
   step 2 while it prints the dots.
4. After `Hard resetting via RTS pin...`: IO0 **not** on GND, press **RST**. The splash screen shows **v1.1.0**.

The **Serial Monitor** works over the same wires (115200 baud, IO0 free): the robot prints its IP address and
every update step there.

| Message | Check |
|---|---|
| `Failed to connect to ESP32: No serial data received` | TX and RX swapped? GND connected? IO0 on GND **during** the reset? |
| `Wrong boot mode` | IO0 was not low during the reset: repeat step 2 |
| `Invalid head of packet`, random errors | Upload Speed 115200, shorter wires |
| Still nothing, wiring checked | The board's own USB-to-serial chip is wired to RXD0 too and may hold the line. Unplug the board's USB cable completely. If it still fails, that chip's TX pin must be separated from RXD0 (cut the trace or lift the pin): ask someone with the schematic of your board revision before cutting anything |

---

## B. Updating (1.1.0 or newer)

Everything starts on the robot: **tap a cheek 3 times → Settings → WiFi → Update.** The UPDATE screen shows:

| Line | |
|---|---|
| Robot | the running version and board |
| Online | what GitHub has: *v1.2.0 available*, *Up to date*, *Checking GitHub…*, or why it could not look |
| Browser | the address for a browser upload |
| Code | the **6-letter code** for local uploads (new every time you open the screen) |

### B1. Online, from GitHub (no computer)
- The robot looks once a day (and when you open the UPDATE screen, or tap **Check now**). It needs WiFi with
  internet; in hotspot mode it can't look.
- When there is a new version, the face says **New v1.2.0!** once, the WiFi button in Settings shows
  **WiFi \***, and the UPDATE screen shows **Install v1.2.0**.
- Tap **Install v1.2.0**, read what is new, tap **Install** again. The face watches the progress bar, the robot
  restarts, shows **Updated! v1.1.0 → v1.2.0** with confetti, and the face says **Now v1.2.0!**
- Keep it powered while the bar runs (about a minute). If the download breaks, nothing changes.

### B2. Local, from the Arduino IDE
1. Open the UPDATE screen on the robot (the window stays open 10 minutes).
2. **Tools → Port**: under *Network ports* choose **shifrabot at 192.168.x.x** (it can take up to a minute to
   appear; the network must not block mDNS).
3. **Upload**. When the IDE asks for a password, type the **code** on the robot's screen.

Keep **Partition Scheme: Minimal SPIFFS** for every upload.

### B3. Local, from a browser (no network port needed)
1. Arduino IDE: **Sketch → Export Compiled Binary**. The files go to `firmware/ShifraBot/build/…/`.
2. Open the UPDATE screen on the robot, then **http://shifrabot.local** (or the `http://192.168…` address it
   shows) in a browser.
3. Log in: user **shifrabot**, password = the **code** on the robot's screen.
4. Choose **`ShifraBot.ino.bin`** (not `…bootloader.bin`, `…partitions.bin` or `…merged.bin`: the robot refuses
   them) and press **Upload**.

If the robot is in hotspot mode (`ShifraBot-xxxx`), connect the computer to that hotspot and use `192.168.4.1`.

**A fixed password instead of the code:** `#define OTA_PASSWORD "…"` in `wifi_secrets.h`. Only do this on a
network you trust: the code is safer because it changes every time and only someone at the robot can read it.

---

## C. Publishing a signed update (the maker)

Robots install an online update only if its manifest is signed with **your private key**. The public half is
compiled into the firmware (`fw_pubkey.h`). Robots with a firmware whose `fw_pubkey.h` is empty have online
updates off.

### C1. Once: make the signing key
```
node tools/fw-release.js keygen
```
- It asks for a **passphrase** (use one), writes the **private** key to `~/.shifrabot/fw-signing-key.pem`
  (`C:\Users\<you>\.shifrabot\` on Windows) and the **public** key to `firmware/ShifraBot/fw_pubkey.h`.
- Made the key without a passphrase? Add one: `node tools/fw-release.js protect` (the key and its id stay the
  same, so nothing changes on the robots).
- **Back up the private key** (USB stick, password manager). If you lose it, robots can't be updated online any
  more until they get a firmware with a new key by wire or local upload.
- **Never** commit it, email it or put it in GitHub (not even in Actions secrets): whoever has it can update every
  robot. `.gitignore` blocks `*.pem`, and `tests/test-fw-sign.js` fails if a private key is in the repo.
- Commit `fw_pubkey.h`. Robots learn the key with the next firmware you install by wire or local upload (part A/B2).

### C2. Each release (for example 1.2.0)
1. Version everywhere: `VERSION`, `app/js/core/version.js`, `FW_VERSION` (and `FW_BUILD`) in `ShifraBot.ino`,
   `CHANGELOG.md`. Commit and push.
2. Arduino IDE, **Minimal SPIFFS**: **Sketch → Export Compiled Binary**
   - WT32-SC01: board *ESP32 Dev Module* → `firmware/ShifraBot/build/esp32.esp32.esp32/ShifraBot.ino.bin`
   - WT32-SC01 Plus: `#define BOARD_WT32_SC01_PLUS`, board *ESP32S3 Dev Module* →
     `firmware/ShifraBot/build/esp32.esp32.esp32s3/ShifraBot.ino.bin` (switch the `#define` back afterwards)
3. Sign each (it asks for the passphrase):
   ```
   node tools/fw-release.js sign --board wt32-sc01 --bin firmware/ShifraBot/build/esp32.esp32.esp32/ShifraBot.ino.bin --notes "New faces and a faster quiz"
   node tools/fw-release.js sign --board wt32-sc01-plus --bin firmware/ShifraBot/build/esp32.esp32.esp32s3/ShifraBot.ino.bin --notes "New faces and a faster quiz"
   ```
   It refuses a wrong file (bootloader, merged), the wrong chip, a `.bin` without the new `FW_VERSION`, one that
   is too big, and a key that doesn't match `fw_pubkey.h`. The notes (max. 63 plain ASCII characters, no `"`)
   appear on the robot. Everything goes to `dist/` (ignored by git).
4. Check: `node tools/fw-release.js verify dist/shifrabot-fw-wt32-sc01.json` → `OK … (file checked)`.
5. Tag and release, as for 1.0.0 (`claude/SHIFRA_Deploy_GitHub_Pages.md`, step 7): `git tag v1.2.0`,
   `git push origin v1.2.0`, **Draft a new release** for `v1.2.0`, and attach **all of these**:
   - `ShifraBot_v1.2.0.zip` (app + firmware, as always)
   - `dist/shifrabot-fw-wt32-sc01-1.2.0.bin` and `dist/shifrabot-fw-wt32-sc01.json`
   - `dist/shifrabot-fw-wt32-sc01-plus-1.2.0.bin` and `dist/shifrabot-fw-wt32-sc01-plus.json`
6. Release label **None** (not *Pre-release*): robots read `releases/latest`, which skips pre-releases.
   **Publish release.** Robots see it within a day, or right away with **Check now**.

The file names must stay exactly as the tool writes them: the robot asks GitHub for
`releases/latest/download/shifrabot-fw-<board>.json`, and then for the `.bin` named in that signed manifest.

### C3. GitHub settings that protect the releases
| Setting | Why |
|---|---|
| **2FA** on the account | a stolen password alone can't publish anything |
| Settings → General → Releases → **Enable release immutability** | a published release's files and tag can't be changed or swapped afterwards (create it as a draft, attach every file, then publish) |
| Settings → Rules → a tag ruleset for `v*` (no deletion, no update) | nobody moves a version tag to other code |
| Secret scanning + Push protection | blocks a key or token in a push |

Even with a stolen GitHub login, nobody can push firmware to the robots without the private key: a release
with a manifest that isn't signed by it is shown on the robot as *Signature does not match* and never installed.

---

## D. How the updates are protected

| Threat | Protection |
|---|---|
| Someone on the WiFi uploads a firmware | Nothing listens for updates until someone opens the UPDATE screen **on the robot**; the window closes after 10 minutes, on **Close**, or after an update |
| They guess the password | A new random 6-letter code for every window, shown only on the robot's screen (32⁶ ≈ 1 billion); **5 wrong codes close the window**. The Arduino IDE never sends the code itself (challenge-response) |
| A fake GitHub / a man in the middle | HTTPS with the server certificate checked against the ESP32's built-in list of certificate authorities, never "insecure"; and even a fake server can't sign |
| A changed or foreign firmware on GitHub | The manifest is signed (ECDSA P-256) over board, version, file name, size, SHA-256 and notes; the robot checks the signature with the public key in its firmware, then the downloaded file's size and **SHA-256**, then the ESP32 image header for its chip |
| An old version with a known bug (downgrade) | Only a **newer** version than the running one is offered or installed |
| The wrong board's firmware | The board is in the signed manifest, and the image header has the chip id |
| A download that breaks, or power that fails | The new firmware goes into the other app slot; the robot switches only after the whole file passed every check. Until then the old firmware stays and runs |
| A new firmware that crashes at start | It is kept only after it ran 60 seconds. If it crashes or is switched off before that, the bootloader starts the old firmware again, and the robot says *Update undone* |
| Installing without asking | Online updates install only after two taps on the robot. The app can't start an update |
| The URL in a manifest leads elsewhere | The robot builds the download URL itself from the signed version and file name (`github.com/<UPDATE_REPO>/releases/download/v…/…`) |

Local uploads (B2, B3) are **not** signed: they are for the person standing at the robot, who can read the code.

### When something goes wrong
| The robot says | Meaning / what to do |
|---|---|
| *No room for updates* | The running firmware was uploaded with a scheme without OTA (*Huge APP*). Do **A** once more with *Minimal SPIFFS* |
| *Off (no update key)* | This firmware has no public key: online updates are off. Local updates still work |
| *Needs WiFi with internet* | Hotspot mode, or no network yet |
| *No internet or GitHub not reachable* | The network blocks GitHub, or no internet; try **Check now** later |
| *No online release for this board* | The latest release has no `shifrabot-fw-<board>.json` (part C2, step 5) |
| *Signature does not match* | The manifest isn't signed with the key in this firmware. **Not installed.** If you made a new key, install the firmware with the new `fw_pubkey.h` by wire or local upload first |
| *Made for another board* / *Too big for this robot* | The release has no file for this robot, or it doesn't fit |
| *File does not match the signature* | The download was changed or damaged: nothing installed, try again |
| *Wrong code (n of 5)* | Type the code shown on the robot. After 5 the window closes; open it again for a new code |
| *Update undone* | The new firmware didn't start; the old one runs again. Report it |
| Frozen on a new version | Unplug and plug in again: if 60 seconds hadn't passed, the old firmware comes back |

A firmware that starts but has a bug in WiFi or in the UPDATE screen can't be fixed over WiFi, because the
update code lives in the firmware. Then do part A again.
