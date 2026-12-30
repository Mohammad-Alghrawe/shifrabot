# Security policy

## Supported versions

Only the [latest release](https://github.com/Mohammad-Alghrawe/shifrabot/releases/latest) and the online app get
security fixes. Please check that the problem is still there in the latest version.

## Report a vulnerability

**Please don't open a public issue.** Report it privately here:

**[Report a vulnerability](https://github.com/Mohammad-Alghrawe/shifrabot/security/advisories/new)**
(or: *Security and quality* tab → *Advisories* → *Report a vulnerability*)

Please write:

- which part: the app (online or downloaded), the robot's firmware, the firmware updates, or this repository
- the version (top bar of the app, or the Update screen of the robot)
- the steps to repeat it, and what an attacker could do with it
- the C program, message or link that causes it, if there is one

ShifraBot is made by one person, so an answer can take some days. Please give me time to publish a fix before you
write about it in public. If you want, I'll name you in the changelog.

Test only on your own robot, your own network and your own copy of the app.

## Most useful to know about

- C code, a link or a file that runs JavaScript in the page, or freezes the browser in a way *Stop* can't end
- a message from the network that crashes the robot, or makes it read or write outside its memory
- any way to install firmware that isn't signed with the maker's key, or to use an Update window without its code
- a key, token or password in this repository or its history

## Already known

These are accepted for now, so there is no need to report them:

- **The robot's WebSocket has no password.** Anyone on the same WiFi can change its face or start a quiz or a timer.
  Use the robot on a network you trust. Planned: a pairing code shown on the robot.
- **The fallback WiFi network has the same password on every robot.** Planned: a random one per robot.
- **A browser upload on the Update screen sends its code unencrypted over the WiFi.** The code works for one
  10-minute window only.

What is tested, and how: [docs/SECURITY-TESTS.md](docs/SECURITY-TESTS.md).
