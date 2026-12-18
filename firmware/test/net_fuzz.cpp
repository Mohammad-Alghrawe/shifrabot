// Hostile WebSocket messages against the real firmware handlers (SECURITY-TESTS 5.1, 5.2, 5.5, 5.6).
// Built by run.sh. With SANITIZE=1 it is built with AddressSanitizer + UBSan: any read or write out of bounds stops the run.
#include <random>

static int fuzzFails = 0;
#include <string>
#include <vector>
static void fz(const char* name, bool ok) { if (!ok) { printf("FAIL %s\n", name); fuzzFails++; } }
static void txt(const std::string& s) { std::string c = s; wsEvent(0, WStype_TEXT, (uint8_t*)&c[0], c.size()); }
static void bin(const std::vector<uint8_t>& b) { std::vector<uint8_t> c = b; c.push_back(0); wsEvent(0, WStype_BIN, c.data(), b.size()); }

int main() {
  setup();
  auto tick = [&](int n) { for (int i = 0; i < n; i++) { fakeNow += 40; loop(); } };

  // 5.1 binary frames of every awkward size
  for (size_t n : { 0u, 1u, 22u, 24u, 1000u, 65000u }) bin(std::vector<uint8_t>(n, 0xAB));
  tick(5);

  // 5.5 face.message with 16 bytes and no \0, control characters, bytes 128-255; every mood / colour / effect byte
  for (int k = 0; k < 256; k += 3) {
    std::vector<uint8_t> f(sizeof(Face));
    for (int i = 0; i < 16; i++) f[i] = (uint8_t)(k + i * 17);       // never 0 for most k
    for (size_t i = 16; i < f.size(); i++) f[i] = (uint8_t)(k * 31 + i);
    bin(f); tick(1);
  }
  txt("{\"cmd\":\"release\"}"); tick(2);

  // 5.2 broken JSON, huge JSON, wrong types, unknown commands
  const char* bad[] = { "", "{", "}", "\"", "{\"cmd\"", "{\"cmd\":", "{\"cmd\":\"", "{\"cmd\":1}", "{\"cmd\":null}",
    "{\"cmd\":\"\\", "{\"cmd\":\"quiz_q\"", "{\"cmd\":\"quiz_q\",\"i\":", "{\"cmd\":\"quiz_q\",\"o\":[", "{\"cmd\":\"quiz_q\",\"o\":[\"\\",
    "{\"cmd\":\"quiz_q\",\"q\":\"\\", "{\"cmd\":\"focus\",\"work\":", "{\"cmd\":\"focus\",\"action\":", "{\"cmd\":\"nope\"}",
    "{\"cmd\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"}", "[]", "null", "\xff\xfe\x00" };
  for (const char* b : bad) { txt(b); tick(1); }
  txt("{\"cmd\":\"ping\",\"x\":\"" + std::string(100000, 'A') + "\"}");
  txt(std::string(100000, '{'));
  txt("{\"cmd\":\"quiz_q\"," + std::string(5000, ',') + "}");

  // 5.6 quiz / focus with out-of-range numbers
  const char* nums[] = { "-1", "0", "255", "256", "65535", "-2147483648", "2147483647", "99999999999999999999", "1e9", "x" };
  for (const char* n : nums) {
    std::string N = n;
    txt("{\"cmd\":\"focus\",\"work\":" + N + ",\"brk\":" + N + ",\"longBrk\":" + N + ",\"cycles\":" + N + "}"); tick(30);
    fz(("focus clamps work " + N).c_str(), focusSt.workSec >= 60 && focusSt.workSec <= 7200);
    fz(("focus clamps brk " + N).c_str(), focusSt.brkSec >= 60 && focusSt.brkSec <= 3600);
    txt("{\"cmd\":\"focus\",\"action\":\"pause\"}"); txt("{\"cmd\":\"stop\"}"); tick(2);
    txt("{\"cmd\":\"quiz_begin\",\"n\":" + N + "}");
    for (int i = -2; i < 25; i++)
      txt("{\"cmd\":\"quiz_q\",\"i\":" + std::to_string(i) + ",\"a\":" + N + ",\"q\":\"" + std::string(900, 'Q') + "\",\"u\":\"" + std::string(900, 'u') +
          "\",\"o\":[\"" + std::string(300, 'o') + "\",\"b\",\"c\",\"d\",\"e\",\"f\"]}");
    txt("{\"cmd\":\"quiz_q\",\"i\":" + N + ",\"a\":1,\"q\":\"x\",\"o\":[\"a\",\"b\"]}");
    txt("{\"cmd\":\"quiz_start\"}"); tick(60);
    txt("{\"cmd\":\"stop\"}"); tick(2);
  }

  // random garbage, 20 000 messages (also 5.3: the loop must keep running)
  std::mt19937 rng(42);
  const char alpha[] = "{}[]\":,\\ 0123456789-cmdquiz_qfocusworkbrkiaoun\"";
  const char* cmds[] = { "focus", "quiz_begin", "quiz_q", "quiz_start", "stop", "get", "release", "ping", "hello" };
  for (int k = 0; k < 20000; k++) {
    std::string s = "{\"cmd\":\"" + std::string(cmds[rng() % 9]) + "\"";
    int n = rng() % 700;
    for (int i = 0; i < n; i++) s += alpha[rng() % (sizeof(alpha) - 1)];
    txt(s);
    if (k % 1000 == 0) tick(1);
  }
  printf(fuzzFails ? "net_fuzz: %d FAILED\n" : "net_fuzz: all good %d\n", fuzzFails);
  return fuzzFails ? 1 : 0;
}
