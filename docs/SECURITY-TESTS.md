# ShifraBot security tests

What we protect, how we attack it, and what must happen. Run the automatic part before every release;
go through the manual part before every release that changes the app's UI, the firmware or the website.

Status: ✅ passed · 🔧 was broken, fixed · ⬜ not tested yet · ⚠️ known risk, accepted for now.
Last full run: **18 December 2026** (app 1.0.0 + audit fixes, site on GitHub Pages). Part 7 (firmware updates):
**21 December 2026**, automatic parts only; the ⬜ rows need a real robot.

Automatic browser check for sections 2, 3.2, 3.3 and 4.2: `python3 tools/build-pages.py && python3 tools/browser-security-check.py`
(Playwright + Chrome; `cd tests && npm install ws` for the fake robot). Firmware: `SANITIZE=1 sh firmware/test/run.sh`.

## What is at risk

| Asset | Who could attack | Worst case |
|---|---|---|
| A visitor's browser (online demo) | a student's own code, a crafted link | script runs on the ShifraBot site (XSS), the tab freezes |
| The downloaded app (`file://`, **no CSP**) | crafted code or file, a fake "robot", a crafted link | XSS without any CSP to stop it |
| The robot on the network | anyone on the same WiFi | controls the face, crashes the firmware |
| The repository and the site | a stolen GitHub login, a bad workflow | defaced site, leaked teacher solutions |
| Firmware updates | anyone on the WiFi, a fake server, a stolen GitHub login | someone else's firmware on every robot |
| The firmware signing key (`~/.shifrabot/`) | malware or a thief on the maker's computer | signed malicious firmware: rotate the key (7.15) |

The student's C code never runs as JavaScript: it is compiled to the VM's own instructions and runs in a
64 KB `Uint8Array`. So "malicious C" can only try to crash or freeze the compiler and the VM, or to put
HTML into the page through what it prints or writes into memory.

## 1. Automatic: `node tests/test-security.js` (runs on every push)

| # | Hostile program | Must | Status |
|---|---|---|---|
| 1.1 | `((((…1…))))` nested 20 000 times | compile error "nested too deeply", no crash | 🔧 crashed the compiler (stack overflow), fixed |
| 1.2 | `{{{{…}}}}` nested 20 000 times | same | 🔧 fixed |
| 1.3 | macro bomb `#define A1 A0 A0` … `A40` (2^40 tokens) | compile error "grow too big" in < 3 s | 🔧 **froze the tab**, fixed (limit 200 000 tokens) |
| 1.4 | `#define X X + 1` | no endless expansion | ✅ |
| 1.5 | `char big[200000]` | "too big for the robot's memory" | ✅ |
| 1.6 | `while (1) {}` | stopped (step limit / pause) | ✅ |
| 1.7 | endless recursion | "more than 200 calls" | ✅ |
| 1.8 | write through `NULL` | runtime error | ✅ |
| 1.9 | write past the whole memory | runtime error, nothing outside the VM | ✅ |
| 1.10 | `malloc(1 GB)`, `malloc(-1)` | returns `NULL` | ✅ |

## 2. Browser: HTML injection (XSS)

Run each program in the app (online **and** downloaded), then check that no element was injected:
DevTools → Console → `document.getElementById('pwn')` must be `null`.

| # | Attack | Status |
|---|---|---|
| 2.1 | `printf("<b id=pwn>x</b><img src=x onerror=alert(1)>")` (output panel) | ✅ shown as text |
| 2.2 | the same HTML inside the source, so it appears in a compile error | ✅ |
| 2.3 | HTML in `face.message` (16 bytes): `<b id=pwn>XSS</b>` → **Memory tab** | 🔧 **was injected** into the Memory tab, fixed (`esc()` in `memview.js`) |
| 2.4 | HTML in the face summary while the face is hidden | ✅ escaped |
| 2.5 | file names in the terminal: `touch "<b id=pwn>x</b>.c"`, `ls`, tabs, `make` errors | ✅ terminal uses `textContent`; the + tab refuses such names. 🔧 stored names in the course output now escaped |
| 2.6 | program arguments with HTML: `./a.out "<b id=pwn>x</b>"` | ✅ |
| 2.7 | URL parameters with HTML or `javascript:`: `?ex=`, `?unit=`, `?mission=`, `?tab=`, `?part=`, `?host=` | ✅ 9 parameters × 4 values, online and downloaded |
| 2.8 | edited `localStorage` (`shifra.*` keys) with HTML or broken JSON: the app must still start | ✅ HTML, broken JSON, `null`, arrays, `__proto__` |
| 2.9 | a fake robot (`tests/mock-robot.js` changed) that sends HTML in `hello` (`host`, `fw`), events and quiz answers | ✅ nothing injected (`tests/evil-robot.js`). 🔧 `null` / arrays / touch without zone threw errors, fixed in `link.js` and `fx.js` |
| 2.10 | memory view with HTML in a **string variable** (not only `face.message`) | ✅ |

Rule for the code: everything that came from the student, a file, the URL, `localStorage` or the robot goes
through `textContent` or `esc()`. Never through `innerHTML` as it is.

## 3. Online demo (GitHub Pages)

| # | Test | Must | Status |
|---|---|---|---|
| 3.1 | open `/app/` | virtual robot, no connect screen, "Online demo" badge | ✅ |
| 3.2 | Console: `new WebSocket('ws://shifrabot.local:81')` | refused (CSP + https) | ✅ |
| 3.3 | Console: `fetch('https://example.com')` | refused by CSP | ✅ (inline scripts refused too) |
| 3.4 | DevTools → Network while using the app | requests only to the site itself | ✅ enforced by `connect-src 'self'` (see 3.3) |
| 3.5 | `/teacher/`, `/tests/`, `/firmware/`, `/tools/`, `/docs/`, `*.md` | 404 | ✅ checked live 18-12 |
| 3.6 | the site inside an `<iframe>` on another site | ⚠️ works: GitHub Pages can't send `frame-ancestors`. Low risk (no login, no buttons that do anything outside the page) |
| 3.7 | security headers (securityheaders.com) | ⚠️ weaker than on a VPS: no HSTS / headers on GitHub Pages |

## 4. Downloaded app (`file://`)

| # | Test | Must | Status |
|---|---|---|---|
| 4.1 | all of section 2 again in the downloaded app | same results (there is **no CSP** here) | ✅ |
| 4.2 | `index.html?host=evil.example` | only fills in the address, connects after a click | 🔧 connected by itself, fixed |
| 4.3 | Chrome "local network access" prompt when connecting to `shifrabot.local` | documented for users | ⬜ |

## 5. Robot (firmware)

Use `tests/mock-robot.js` as a template for a small attacker script, on a network you own.

| # | Attack | Must | Status |
|---|---|---|---|
| 5.1 | binary frames of 0, 1, 22, 24, 1000, 65 000 bytes | ignored, no reboot | ✅ `net_fuzz` |
| 5.2 | broken JSON, huge JSON (100 KB), JSON with wrong types, unknown commands | ignored, no reboot | ✅ `net_fuzz` + 20 000 random messages, AddressSanitizer clean |
| 5.3 | 1000 messages a second for a minute | stays responsive, touch still works | ⬜ |
| 5.4 | 10 clients at the same time | no crash | ⬜ |
| 5.5 | `face.message` with 16 bytes and no `\0`, control characters, bytes 128–255 | drawn safely, no read past 16 bytes | ✅ `net_fuzz` (every byte value) |
| 5.6 | quiz / focus commands with out-of-range numbers (negative, 0, 255, 65 535) | clamped | 🔧 focus times were not clamped and every command wrote the flash; fixed |
| 5.7 | anyone on the WiFi can control the face | ⚠️ no password on the WebSocket, and no `Origin` check: a web page open on a computer on the same WiFi can also talk to `ws://shifrabot.local:81` (Chrome now asks before letting public sites reach the local network). Worst case: someone changes the face, starts a quiz or a timer. Nothing can be read from the robot (no WiFi password, no files). Planned: a pairing code shown on the robot |
| 5.8 | fallback access point `ShifraBot-xxxx` / `shifrabot` | ⚠️ same password on every robot. Planned: random per robot, shown on screen |

## 6. Repository and publishing

| # | Check | Status |
|---|---|---|
| 6.1 | no solutions file in the history: `git log --all --name-only \| grep -i solution` is empty | ✅ (new repo, `.gitignore` blocks `teacher/`) |
| 6.2 | 2FA on the GitHub account | ⬜ |
| 6.3 | Settings → Code security: **Secret scanning** and **Push protection** on | ⬜ |
| 6.4 | Settings → Branches: protect `main` (no force push, no deletion) | ⬜ |
| 6.5 | Dependabot for GitHub Actions (`.github/dependabot.yml`), or pin actions to a commit SHA | ✅ Dependabot added |
| 6.6 | the workflow only has `contents: read`, `pages: write`, `id-token: write`, and never `pull_request_target` | ✅ |
| 6.7 | Settings → Actions → "Fork pull request workflows": require approval | ⬜ |
| 6.8 | `wifi_secrets.h` (your WiFi password) can't be committed | ✅ in `.gitignore` |
| 6.9 | no tokens, keys or passwords in the whole git history | ✅ 18-12 |
| 6.10 | Code scanning (CodeQL default setup: actions, C/C++, JavaScript, Python) has no open alerts | 🔧 30-12: 4 alerts, fixed (quiz settings put into HTML, `patsubst` in `make.js`, `tools/build-solutions.js`, `tools/build-pages.py`) |
| 6.11 | people can report a problem privately: `SECURITY.md` + private vulnerability reporting | ✅ 30-12 |

## 7. Firmware updates (1.1.0)

Automatic: `node tests/test-fw-sign.js` (every push), and in `sh firmware/test/run.sh` the parts `ota_sim` and
`fw_verify` (`SANITIZE=1` for AddressSanitizer + UBSan; `fw_verify` needs `libmbedtls-dev`).

| # | Attack | Must | Status |
|---|---|---|---|
| 7.1 | upload from the IDE or a browser while no UPDATE screen is open | nothing listens on 3232 or 80 | ✅ `ota_sim` (listeners start only with the screen) |
| 7.2 | guess the code: 5 wrong codes from the IDE or the browser | window closes; reopening gives a new code | ✅ `ota_sim` |
| 7.3 | the same code in two windows | never: 6 random letters per window, forgotten on close | ✅ `ota_sim` |
| 7.4 | window left open | closes by itself after 10 minutes | ✅ `ota_sim` |
| 7.5 | manifest changed after signing (version, board, file, size, sha256, notes) | *Signature does not match*, nothing installed | ✅ `fw_verify` + `test-fw-sign` |
| 7.6 | manifest signed by another key, a cut or garbled signature, no signature | refused | ✅ same |
| 7.7 | the same key twice in the JSON, `\n` or quotes in a field, `../` in the file name, version `1.2` | refused before the signature is even checked | ✅ `fw_verify` |
| 7.8 | 20 000 manifests with 1–4 random bytes changed | never a crash, never accepted with a changed field | ✅ `fw_verify` (AddressSanitizer clean) |
| 7.9 | an older or the same version, correctly signed (downgrade / replay) | *Up to date*, not offered | ✅ `fw_verify` |
| 7.10 | a correctly signed firmware for the other board | *Made for another board*; the image's chip id is checked too | ✅ `fw_verify` + `test-fw-sign` |
| 7.11 | the downloaded file differs from the signed SHA-256 or size | thrown away, old firmware stays | ✅ hash path in `fw_verify`; ⬜ on a robot (swap the `.bin` of a test release) |
| 7.12 | a fake server or a TLS man in the middle (e.g. mitmproxy with its own CA) | HTTPS fails (certificate), nothing installed | ⬜ on a robot |
| 7.13 | pull the power half way through a download | the old firmware starts | ⬜ on a robot |
| 7.14 | a new firmware that crashes at boot (e.g. `abort()` in `setup()`), installed online | the old firmware comes back after the crash, *Update undone* | ⬜ on a robot |
| 7.15 | the private key is lost or stolen | ⚠️ make a new key (`keygen` after deleting the old one), install the firmware with the new `fw_pubkey.h` by wire or local upload on every robot. Until then the old key could sign updates for robots that still have it |
| 7.16 | a private key committed to the repo | `test-fw-sign.js` fails the push; `.gitignore` blocks `*.pem` | ✅ |
| 7.17 | GitHub: release immutability, tag ruleset `v*`, 2FA (`firmware/UPDATE.md`, C3) | ⬜ settings |
| 7.18 | the browser upload sends the code with HTTP Basic auth, in clear on the WiFi | ⚠️ accepted: the code is valid for one 10-minute window only. The IDE upload uses challenge-response |

## How to add a case

- A hostile C program: add a line to `cases` in `tests/test-security.js`.
- A browser or robot case: add a row here, test it, and write the date of the run at the top.
- An update / signature case: a line in `firmware/test/make-fw-vectors.js` (robot side) or `tests/test-fw-sign.js` (tool side).
