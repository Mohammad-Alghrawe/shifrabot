# ShifraBot protocol (version 1)

The app and the robot talk over a WebSocket on **port 81** (`ws://shifrabot.local:81`). Binary frames carry the
face; text frames carry small JSON messages. The robot accepts any number of clients; the last one that sent
a face controls it.

## The face: 23 bytes
| Offset | Field | Type | Values |
|---|---|---|---|
| 0 | `message` | `char[16]` | text on the top strip; up to 16 chars, `\0` optional |
| 16 | `mood` | `uint8_t` | 0 neutral, 1 happy, 2 annoyed, 3 surprised, 4 sleep, 5 hacker |
| 17 | `look_x` | `int8_t` | -100 (left) … 100 (right) |
| 18 | `look_y` | `int8_t` | -100 (up) … 100 (down) |
| 19 | `eye_open` | `uint8_t` | 0 … 100 |
| 20 | `eye_color` | `uint8_t` | 0 cyan, 1 green, 2 pink, 3 orange, 4 red, 5 yellow, 6 white, 7 violet |
| 21 | `brightness` | `uint8_t` | 0 … 255 |
| 22 | `effect` | `uint8_t` | bits: 0x01 blush, 0x02 wink left, 0x04 wink right, 0x08 glitch, 0x10 access denied |

`message` comes right before `mood` on purpose: writing 17 characters into it changes the mood, which is how
the course shows a buffer overflow. The layout is defined once in `app/js/robot/face.js` and checked with
`static_assert` in the firmware.

## App → robot
| Message | Effect |
|---|---|
| binary, exactly 23 bytes | draw this face; the robot enters **remote** mode (its own behaviour pauses) |
| `{"cmd":"hello"}` | the robot answers with `hello` |
| `{"cmd":"get"}` | the robot sends its current face (23 bytes, binary) |
| `{"cmd":"release"}` | back to **local** mode: the robot moves on its own again |
| `{"cmd":"ping"}` | the robot answers `pong` |
| `{"cmd":"focus","work":1500,"brk":300,"longBrk":900,"cycles":4}` | start a Focus session (seconds) |
| `{"cmd":"focus","action":"pause"}` / `"resume"` | pause or resume it |
| `{"cmd":"quiz_begin","n":10}` | a quiz of n questions (at most 20) follows |
| `{"cmd":"quiz_q","i":0,"a":2,"u":"pointers","q":"…","o":["…","…","…","…"]}` | question i, right answer a, unit u |
| `{"cmd":"quiz_start"}` | start the quiz on the robot's screen |
| `{"cmd":"stop"}` | end Focus or Quiz |

Quiz text is ASCII only (the robot's fonts), questions up to 99 characters, answers up to 79. One text frame
holds at most 640 bytes.

## Robot → app
| Message | When |
|---|---|
| `{"type":"hello","name":"ShifraBot","fw":"1.0.0","build":"…","proto":1,"face_size":23,"mode":"local","host":"shifrabot.local","ip":"…"}` | on connect and on `hello` |
| `{"type":"mode","mode":"remote"}` / `"local"` | the owner of the face changed |
| `{"type":"touch","gesture":"tap","zone":"eye_left","x":120,"y":140}` | a touch (zones: face, eye_left, eye_right, cheek_left, cheek_right) |
| `{"type":"mood","mood":1,"name":"happy"}` | the robot changed its own mood |
| `{"type":"settings","open":true}` / `false` | a menu (Settings, LEARN) covers the face |
| `{"type":"secret","code":"LRLR"}` · `{"type":"hacker","on":true}` | the secret code / hacker look |
| `{"type":"focus","phase":"work","cycle":1,"cycles":4,"remaining":1490,"paused":false}` · `{"type":"focus","done":true}` | Focus status (also for a session started on the robot) |
| `{"type":"quiz_answer","q":0,"pick":2,"correct":true,"ms":5300,"score":1}` · `{"type":"quiz","done":true,"score":7,"total":10}` | Quiz progress |
| `{"type":"pong","t":123456}` · `{"type":"stopped"}` | answers |
| `{"type":"error","msg":"bad_json" \| "unknown_cmd" \| "bad_size"}` | a message the robot could not use |

The app reads `fw` from `hello` and shows it in its top bar; it uses the robot's own quiz screen only when
`fw` is 0.12.0 or newer.

## Security
The protocol has no password: anyone on the same network can drive the face. Use the robot on a network you
trust. The online edition (https://mohammad-alghrawe.github.io/shifrabot/app/) cannot reach robots at all: its Content-Security-Policy blocks
WebSocket connections to local addresses.

Firmware updates don't use this protocol. Local updates listen on port 3232 (Arduino IDE) and port 80 (browser)
only while the UPDATE screen is open on the robot, with the code it shows; online updates are fetched by the robot
from GitHub Releases and must be signed. See [../firmware/UPDATE.md](../firmware/UPDATE.md).
