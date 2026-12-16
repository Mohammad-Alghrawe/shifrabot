# ShifraBot security tests

What we protect, how we attack it, and what must happen. Run the automatic part before every release;
go through the manual part before every release that changes the app's UI, the firmware or the website.

Status: ✅ passed · 🔧 was broken, fixed · ⬜ not tested yet · ⚠️ known risk, accepted for now.
Last full run: **16 December 2026** (app 1.0.0, site on GitHub Pages).

## What is at risk

| Asset | Who could attack | Worst case |
|---|---|---|
| A visitor's browser (online demo) | a student's own code, a crafted link | script runs on the ShifraBot site (XSS), the tab freezes |
| The downloaded app (`file://`, **no CSP**) | crafted code or file, a fake "robot", a crafted link | XSS without any CSP to stop it |
| The robot on the network | anyone on the same WiFi | controls the face, crashes the firmware |
| The repository and the site | a stolen GitHub login, a bad workflow | defaced site, leaked teacher solutions |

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
| 2.5 | file names in the terminal: `touch "<b id=pwn>x</b>.c"`, `ls`, tabs, `make` errors | ⬜ |
| 2.6 | program arguments with HTML: `./a.out "<b id=pwn>x</b>"` | ⬜ |
| 2.7 | URL parameters with HTML or `javascript:`: `?ex=`, `?unit=`, `?mission=`, `?tab=`, `?part=`, `?host=` | ⬜ |
| 2.8 | edited `localStorage` (`shifra.*` keys) with HTML or broken JSON: the app must still start | ⬜ |
| 2.9 | a fake robot (`tests/mock-robot.js` changed) that sends HTML in `hello` (`host`, `fw`), events and quiz answers | ⬜ |
| 2.10 | memory view with HTML in a **string variable** (not only `face.message`) | ⬜ (values use `esc()`, confirm) |

Rule for the code: everything that came from the student, a file, the URL, `localStorage` or the robot goes
through `textContent` or `esc()`. Never through `innerHTML` as it is.

## 3. Online demo (GitHub Pages)

| # | Test | Must | Status |
|---|---|---|---|
| 3.1 | open `/app/` | virtual robot, no connect screen, "Online demo" badge | ✅ |
| 3.2 | Console: `new WebSocket('ws://shifrabot.local:81')` | refused (CSP + https) | ⬜ |
| 3.3 | Console: `fetch('https://example.com')` | refused by CSP | ⬜ |
| 3.4 | DevTools → Network while using the app | requests only to the site itself | ⬜ |
| 3.5 | `/teacher/`, `/tests/`, `/firmware/`, `/tools/`, `/docs/`, `*.md` | 404 | ⬜ (build-pages.py checks it, confirm live) |
| 3.6 | the site inside an `<iframe>` on another site | ⚠️ works: GitHub Pages can't send `frame-ancestors`. Low risk (no login, no buttons that do anything outside the page) |
| 3.7 | security headers (securityheaders.com) | ⚠️ weaker than on a VPS: no HSTS / headers on GitHub Pages |

## 4. Downloaded app (`file://`)

| # | Test | Must | Status |
|---|---|---|---|
| 4.1 | all of section 2 again in the downloaded app | same results (there is **no CSP** here) | ⬜ |
| 4.2 | `index.html?host=evil.example` | ⚠️ connects to that host by itself. Better: only fill in the address, connect after a click | ⬜ |
| 4.3 | Chrome "local network access" prompt when connecting to `shifrabot.local` | documented for users | ⬜ |

## 5. Robot (firmware)

Use `tests/mock-robot.js` as a template for a small attacker script, on a network you own.

| # | Attack | Must | Status |
|---|---|---|---|
| 5.1 | binary frames of 0, 1, 22, 24, 1000, 65 000 bytes | ignored, no reboot | ⬜ |
| 5.2 | broken JSON, huge JSON (100 KB), JSON with wrong types, unknown commands | ignored, no reboot | ⬜ |
| 5.3 | 1000 messages a second for a minute | stays responsive, touch still works | ⬜ |
| 5.4 | 10 clients at the same time | no crash | ⬜ |
| 5.5 | `face.message` with 16 bytes and no `\0`, control characters, bytes 128–255 | drawn safely, no read past 16 bytes | ⬜ |
| 5.6 | quiz / focus commands with out-of-range numbers (negative, 0, 255, 65 535) | clamped | ⬜ |
| 5.7 | anyone on the WiFi can control the face | ⚠️ no password on the WebSocket. Planned: a pairing code shown on the robot |
| 5.8 | fallback access point `ShifraBot-xxxx` / `shifrabot` | ⚠️ same password on every robot. Planned: random per robot, shown on screen |

## 6. Repository and publishing

| # | Check | Status |
|---|---|---|
| 6.1 | no solutions file in the history: `git log --all --name-only \| grep -i solution` is empty | ✅ (new repo, `.gitignore` blocks `teacher/`) |
| 6.2 | 2FA on the GitHub account | ⬜ |
| 6.3 | Settings → Code security: **Secret scanning** and **Push protection** on | ⬜ |
| 6.4 | Settings → Branches: protect `main` (no force push, no deletion) | ⬜ |
| 6.5 | Dependabot for GitHub Actions (`.github/dependabot.yml`), or pin actions to a commit SHA | ⬜ |
| 6.6 | the workflow only has `contents: read`, `pages: write`, `id-token: write`, and never `pull_request_target` | ✅ |
| 6.7 | Settings → Actions → "Fork pull request workflows": require approval | ⬜ |

## How to add a case

- A hostile C program: add a line to `cases` in `tests/test-security.js`.
- A browser or robot case: add a row here, test it, and write the date of the run at the top.
