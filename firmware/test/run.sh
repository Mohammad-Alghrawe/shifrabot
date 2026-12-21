#!/bin/sh
# Firmware check without the robot. Compiles ShifraBot/ShifraBot.ino for this computer — the display is a real software
# framebuffer with the robot's fonts (stub/), WiFi and WebSocket are stubs — and runs two simulations:
#   quiz_sim   the quiz exactly as the app drives it (its real messages)
#   learn_sim  the LEARN menu driven through the touch screen: Quiz, Focus, Cheatsheet; every question and card
#              is checked to fit the screen; screenshots go to test/shots/ (PNG with: python3 shots.py)
#   net_fuzz   hostile WebSocket messages (SECURITY-TESTS 5.1, 5.2, 5.5, 5.6); SANITIZE=1 adds AddressSanitizer + UBSan (slower)
#   ota_sim    the UPDATE screen, update window and codes, the update animation, keeping a new firmware (shots 3xx)
#   fw_verify  the robot's signature check against manifests signed by tools/fw-release.js (SECURITY-TESTS 7);
#              needs the mbedTLS headers (Debian/Ubuntu: sudo apt install libmbedtls-dev), skipped without them
# Needs g++, python3 and node.     sh firmware/test/run.sh
set -e
cd "$(dirname "$0")"
node ../tools/gen-data.js
node make-msgs.js
python3 build.py ../ShifraBot/ShifraBot.ino > /tmp/shifra_fw_base.cpp
CXX="g++ -std=gnu++17 -O1 -Wall -Wno-unused-variable -Wno-unused-function -Wno-sign-compare -Wno-unused-but-set-variable -I stub -I ../ShifraBot"
cat /tmp/shifra_fw_base.cpp quiz_sim.cpp  > /tmp/shifra_quiz.cpp  && $CXX -o /tmp/shifra_quiz  /tmp/shifra_quiz.cpp
cat /tmp/shifra_fw_base.cpp learn_sim.cpp > /tmp/shifra_learn.cpp && $CXX -o /tmp/shifra_learn /tmp/shifra_learn.cpp
SAN=""; [ "${SANITIZE:-0}" = 1 ] && SAN="-g -fsanitize=address,undefined -fno-sanitize-recover=undefined"
cat /tmp/shifra_fw_base.cpp net_fuzz.cpp > /tmp/shifra_fuzz.cpp && $CXX $SAN -o /tmp/shifra_fuzz /tmp/shifra_fuzz.cpp
cat /tmp/shifra_fw_base.cpp ota_sim.cpp > /tmp/shifra_ota.cpp && $CXX -o /tmp/shifra_ota /tmp/shifra_ota.cpp
mkdir -p shots/cards
echo "--- quiz_sim";  /tmp/shifra_quiz
echo "--- learn_sim"; /tmp/shifra_learn
echo "--- net_fuzz";  /tmp/shifra_fuzz
echo "--- ota_sim";   /tmp/shifra_ota
echo "--- fw_verify"
if echo '#include <mbedtls/pk.h>' | g++ -x c++ -fsyntax-only - 2>/dev/null; then
  node make-fw-vectors.js /tmp/shifra_fw_vectors >/dev/null
  g++ -std=gnu++17 -O1 -Wall -Wno-unused-function -I ../ShifraBot -o /tmp/shifra_fw_verify fw_verify_test.cpp -lmbedcrypto
  /tmp/shifra_fw_verify /tmp/shifra_fw_vectors
else
  echo "skipped: no mbedTLS headers (sudo apt install libmbedtls-dev)"
fi
rm -f msgs.txt
