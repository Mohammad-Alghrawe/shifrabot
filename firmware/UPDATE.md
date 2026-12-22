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

### Important notes (read these first)
- **Partition Scheme: Minimal SPIFFS (1.9MB APP with OTA/190KB SPIFFS)**, always, for every upload: by wire, from
  the IDE over WiFi, and for every release. With *Default* the firmware doesn't fit; with *Huge APP* / *No OTA* it
  can never update over WiFi. Since 1.1.0 the build stops with a clear `#error` if the scheme is wrong.
- **Nothing listens for updates until you open the UPDATE screen on the robot** (Settings → WiFi → Update). Every
  local upload needs that screen open and the **code it shows**; the code changes every time.
- **The IDE upload over WiFi needs your PC's firewall to let the robot in.** The robot connects *back* to the PC
  to fetch the firmware. Windows Firewall, ESET and other security suites block that by default: see **B2.1**.
  The **browser upload (B3)** needs no firewall change.
- **Give the robot a fixed IP** in your router (*DHCP reservation* for its MAC address). Firewall rules and the
  browser address then stay valid. The robot's name on the network is `shifrabot.local` (`ROBOT_HOSTNAME`).
- **Keep it powered while an update runs.** If power fails anyway, the old firmware starts: nothing breaks.
- **Online updates install only firmware signed with the maker's key** (`fw_pubkey.h`). Your own builds go through
  the local way (B2, B3).
- **`wifi_secrets.h` stays on your computer** (`.gitignore`). Never show it in a screenshot: it holds your WiFi
  password. Names from SHIFRA 0.x like `SHIFRA_HOSTNAME` are ignored since 1.0: use `ROBOT_HOSTNAME`.
- **The first upload by wire is the only one.** After it, unsolder the wires: every later version goes over WiFi.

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
- A **USB-to-serial adapter with 3.3 V logic**: CP2102, CH340G/CH340C, FT232RL (jumper set to **3.3V**).
  A 5 V-logic adapter can damage the ESP32.
- 4–5 thin wires, a soldering iron, a multimeter, and one extra wire for **IO0** (download mode).

**WT32-SC01** (ESP32-WROVER-B, the default board in `ShifraBot.ino`) has no separate debug header, but its
2 × 20 expansion header (2 mm pitch, on the back) carries almost everything. The board has it twice, once upright
and once sideways, with the same 40 pins. Pin numbers from the WT32-SC01 datasheet: odd pins 1–39 in one row,
even pins 2–40 in the other.

| Signal | Header pin | Goes to |
|---|---|---|
| +5V | 1, 2, 39 or 40 | 5 V power: the adapter's **5V** hole/pad (not its VCC pin) or a USB charger, see *Power* |
| GND | 5, 6, 7, 8, 33, 34, 35 or 36 | adapter **GND** |
| TXD (TXD0, GPIO1) | **21** | adapter **RX** |
| IO0 (`IO0/I2S_MCLK`) | **24** | **GND only while you reset** (download mode) |
| ESP32_EN (reset) | **18** | not needed: use the board's **RST** button (or touch pin 18 to GND for a moment) |
| **RXD0 (GPIO3)** | **not on the header** | adapter **TX**: solder one wire to **pad 34** of the ESP32-WROVER-B module |

RXD0 is the only signal you have to take from the module itself. With the antenna up, count the castellated
pads on the module's **right edge from the top**: 1 GND, 2 IO23, 3 IO22, 4 **TXD0**, 5 **RXD0**. Solder the
adapter's TX wire to the **5th pad** (pad 34 in the datasheet). Pad 4 (TXD0) is the same signal as header pin 21.

Before you connect anything, check with the multimeter (board unplugged): the header's GND pins beep against the
USB-C shell, pin 21 beeps against the 4th pad (TXD0), your wire beeps against the 5th pad and **not** against the
4th or 6th (the pads are 1.27 mm apart: a solder bridge is easy). If pin 21 doesn't beep with the 4th pad, your
board revision differs: stop and compare with its datasheet.

**WT32-SC01 Plus** (ESP32-S3) has a 7-pin **debug header** (MX1.25) for this: 1 = +5V, 2 = +3.3V (reference
only, not an input), 3 = TXD0, 4 = RXD0, 5 = EN, 6 = BOOT (GPIO0), 7 = GND. TXD0 → adapter RX, RXD0 → adapter TX,
GND → GND, BOOT → GND while you reset.

```
 USB-to-serial (3.3 V)              WT32-SC01
 ┌─────────────┐
 │         GND ├──────────────────── GND         header pin 6 (or 5, 7, 8)
 │          TX ├──────────────────── RXD0        module pad 34 (soldered)   TX goes to RX,
 │          RX ├──────────────────── TXD0        header pin 21              RX goes to TX
 │  5V (hole)  ├──────────────────── +5V         header pin 2 (or 1, 39, 40)   not the VCC pin!
 └─────────────┘
                     extra wire:     IO0         header pin 24 ── to GND only while you reset
```

**Power** (this is where most uploads fail)
- The board needs **5 V on +5V** (pin 2). Its regulator makes 3.3 V from that; with less, the ESP32 still talks to
  the PC but **can't write its flash** (`MD5 of file does not match data in flash`).
- On FT232RL-style adapters the voltage jumper sets **both** the VCC pin **and** the signal level of TX/RX:
  jumper on 5V gives 5 V on VCC but also 5 V signals, too high for the ESP32; jumper on 3.3V gives safe signals
  but only 3.3 V (and ~50 mA) on VCC, too little to power the board. So: **jumper on 3.3V, and leave the VCC
  pin unconnected.**
- Take the 5 V from the adapter's **5V hole/pad** (it comes straight from USB, whatever the jumper says; on the
  red FT232RL boards it's in the row of holes along the long edge), from a **USB phone charger** on pin 2 / pin 6,
  or from the battery module of the advanced build. **Only one source at a time.** If the board's own USB-C port
  still takes power, a charger there works too.
- Keep **GND** connected between the adapter and the board in every case.
- Before you upload, measure pin 2 against GND: **4.8–5.1 V**. Check that nothing is shorted before you plug in.

**Upload**
1. Tools as in A1 (board, **Minimal SPIFFS**), **Upload Speed 115200** (the IDE may be on 921600: too fast for
   wires), **Flash Mode DIO**, **Flash Frequency 40MHz**, and the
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
| `Download mode successfully detected, but getting no sync reply: The serial TX path seems to be down` | The board → PC direction works, the PC → board one doesn't: the adapter's **TX → 5th pad (RXD0)** wire. Wrong pad (count from the top), a bad joint, or a USB-C cable still in the board (its own USB chip then holds RXD0) |
| `MD5 of file does not match data in flash!` | The data arrives but the flash doesn't keep it: **power** (pin 2 below 4.8 V, e.g. fed from the adapter's VCC at 3.3 V: see *Power*) or **Upload Speed** too high (921600). Use 115200, DIO, 40MHz. A failed try can't brick the board: IO0 + reset always gets you back in |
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

#### B2.1 Let the robot through your PC's firewall (once)
How the IDE upload works: the IDE sends an invitation to the robot (UDP, port 3232), the robot checks the code
(`Authenticating… OK`), then **the robot opens a connection back to your PC** (TCP, a **new random port every
time**) to fetch the firmware. If the firewall blocks that, the IDE says `No response from device` right after
`Authenticating… OK`, and the robot says *Connection failed*.

**Quick test:** pause your firewall for 10 minutes and upload. If it works now, it's the firewall: set it up as
below and switch the firewall back on (never leave it off).

The program that needs the rule is the IDE's upload tool:
```
C:\Users\<you>\AppData\Local\Arduino15\packages\esp32\hardware\esp32\<version>\tools\espota.exe
```
`<version>` is the version of the esp32 boards (e.g. `4.0.0`). **When the boards update, the path changes: update
the rule.**

| Firewall | What to do |
|---|---|
| **Windows Defender Firewall** | Make your WiFi a **private** network (Settings → Network & Internet → Wi‑Fi → your network → *Private*). Windows Security → Firewall & network protection → *Allow an app through firewall* → *Allow another app* → `espota.exe` → tick **Private** only |
| **ESET** (Security / Internet Security / Ultimate) | Set your network to **Privat** in ESET's network profiles. Then *Erweiterte Einstellungen* → search **Regeln** → *Bearbeiten* → *Hinzufügen*: **Allgemein**: Richtung *Eingehend*, Aktion *Zulassen*, Protokoll *TCP* · **Lokal**: Anwendung `espota.exe`, **Port empty** · **Remote**: IP of the robot (e.g. `192.168.1.107`), port empty |
| Other suites (Norton, Kaspersky, Bitdefender …) | The same rule: allow **incoming TCP** for `espota.exe`, **any local port**, from the robot's IP |

**Watch out:** the "unblock" button in ESET's *Fehlerbehebung für den Netzwerkzugriff* window makes a rule for
**the one port** of that try (e.g. `Lokaler Port 42922`). The next upload uses another port and is blocked again.
Open that rule and **empty the local port**.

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
| *Connection failed: the old firmware still runs* (IDE upload) | The robot couldn't connect back to the PC: firewall, see **B2.1** |

| The Arduino IDE says | Meaning / what to do |
|---|---|
| `Partition Scheme -> Minimal SPIFFS … too small` / `… no room for updates over WiFi` | Tools → Partition Scheme → **Minimal SPIFFS** |
| `Sketch too big … Maximum is 1310720 bytes` (firmware before 1.1.0's check) | The same: Minimal SPIFFS, then the maximum is 1966080 bytes |
| `Authenticating (PBKDF2-HMAC-SHA256)... OK` then `No response from device` | Firewall on the PC: **B2.1** (quick test: pause it for 10 minutes) |
| No network port *shifrabot at …* in Tools → Port | UPDATE screen not open, PC and robot on different networks, or the network blocks mDNS: use the browser (B3) |
| `undefined reference to SHA2Builder::…`, `HMACBuilder::…`, `PBKDF2_HMACBuilder::…` | The IDE's saved build is damaged and left out the ESP32's *Hash* library. Close the IDE, delete `C:\Users\<you>\AppData\Local\arduino\sketches\` (all of it is rebuilt), open the IDE, build again |
| `Multiple libraries were found for "ArduinoOTA.h"` | An old ArduinoOTA in `Documents\Arduino\libraries\`. Delete that folder: the ESP32 boards bring their own |
| Builds take minutes every time | Antivirus scanning every build file. Exclude `…\AppData\Local\Arduino15\*`, `…\AppData\Local\arduino\*` and `…\AppData\Local\Temp\arduino\*` (ESET: *Leistungsausschlüsse*; Windows Defender: *Exclusions*). Don't change Tools settings between builds: each change rebuilds everything |

A firmware that starts but has a bug in WiFi or in the UPDATE screen can't be fixed over WiFi, because the
update code lives in the firmware. Then do part A again.
