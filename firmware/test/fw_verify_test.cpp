// Runs firmware/ShifraBot/fw_verify.h on a PC against manifests signed by tools/fw-release.js (make-fw-vectors.js):
// the robot and the signing tool must agree on every byte of the signed text, and every broken manifest is refused.
// Needs mbedTLS headers (Debian/Ubuntu: libmbedtls-dev).   g++ -I ../ShifraBot fw_verify_test.cpp -lmbedcrypto
#include "fw_verify.h"
#include <string>
#include <fstream>
#include <sstream>
#include <iostream>

static const char* NAMES[] = { "FW_OK", "FW_BAD_JSON", "FW_BAD_FIELD", "FW_BAD_SIG", "FW_NO_KEY", "FW_WRONG_BOARD", "FW_NOT_NEWER", "FW_TOO_BIG" };

int main(int argc, char** argv) {
  std::string dir = argc > 1 ? argv[1] : "/tmp/shifra_fw_vectors";
  std::ifstream kf(dir + "/pubkey.pem"); std::stringstream ks; ks << kf.rdbuf(); std::string key = ks.str();
  std::ifstream vf(dir + "/vectors.txt");
  std::string line; int n = 0, bad = 0;
  while (std::getline(vf, line)) {
    if (line.empty()) continue;
    size_t a = line.find('\t'), b = line.find('\t', a + 1);
    std::string expect = line.substr(0, a), json = line.substr(b + 1);
    uint32_t max = (uint32_t)strtoul(line.substr(a + 1, b - a - 1).c_str(), NULL, 10);
    FwManifest m;
    FwCheck c = fwCheckManifest(json.c_str(), key.c_str(), "wt32-sc01", "1.1.0", max, m);
    n++;
    if (expect != NAMES[c]) { bad++; std::cout << "FAIL vector " << n << ": expected " << expect << ", got " << NAMES[c] << "\n   " << json.substr(0, 160) << "\n"; }
  }
  // no key in the firmware: never installs anything
  { FwManifest m; std::getline(std::ifstream(dir + "/vectors.txt"), line);
    std::string json = line.substr(line.find('\t', line.find('\t') + 1) + 1);
    if (fwCheckManifest(json.c_str(), "", "wt32-sc01", "1.1.0", 0, m) != FW_NO_KEY) { bad++; std::cout << "FAIL: empty key accepted\n"; } n++; }
  // the streamed SHA-256 (as in updInstall) equals the sha256 the tool signed: same bytes as make-fw-vectors.js
  { FwManifest m; std::ifstream f(dir + "/vectors.txt"); std::getline(f, line);
    std::string json = line.substr(line.find('\t', line.find('\t') + 1) + 1);
    fwCheckManifest(json.c_str(), key.c_str(), "wt32-sc01", "1.1.0", 0, m);
    uint8_t bin[4096]; memset(bin, 7, sizeof(bin)); bin[0] = 0xE9;
    fw_sha_ctx c; uint8_t d[32]; char hex[65];
    fwSha256Start(&c);
    for (int i = 0; i < 4096; i += 1000) fwSha256Update(&c, bin + i, (size_t)std::min(1000, 4096 - i));   // in pieces
    fwSha256Finish(&c, d); fwHex(d, 32, hex);
    n++; if (strcmp(hex, m.sha256)) { bad++; std::cout << "FAIL streamed sha256 " << hex << " != " << m.sha256 << "\n"; } }
  if (strcmp(fwCheckText(FW_BAD_SIG), "Signature does not match")) { bad++; } n++;
  // fuzz: 20000 copies of the good manifest with 1-4 random bytes changed. Never a crash, and FW_OK only when
  // every signed field is still exactly the same (a change in spaces or the sig's padding may still verify).
  { FwManifest good; std::ifstream f(dir + "/vectors.txt"); std::getline(f, line);
    std::string json = line.substr(line.find('\t', line.find('\t') + 1) + 1);
    fwCheckManifest(json.c_str(), key.c_str(), "wt32-sc01", "1.1.0", 0, good);
    srand(1234); int forged = 0;
    for (int i = 0; i < 20000; i++) {
      std::string j = json;
      for (int k = 1 + rand() % 4; k > 0; k--) j[rand() % j.size()] = (char)(rand() % 256 ? rand() % 256 : 1);
      FwManifest m;
      if (fwCheckManifest(j.c_str(), key.c_str(), "wt32-sc01", "1.1.0", 0, m) == FW_OK &&
          (strcmp(m.board, good.board) || strcmp(m.version, good.version) || strcmp(m.file, good.file) || m.size != good.size ||
           strcmp(m.sha256, good.sha256) || strcmp(m.notes, good.notes))) forged++;
    }
    n++; if (forged) { bad++; std::cout << "FAIL fuzz: " << forged << " changed manifests accepted\n"; } }
  // versions
  struct { const char *a, *b; int r; } V[] = { {"1.10.0","1.9.9",1}, {"2.0.0","1.99.99",1}, {"1.1.0","1.1.0",0}, {"1.0.9","1.1.0",-1}, {"1.1","1.1.0",-100}, {"1.1.0a","1.1.0",-100}, {"","1.0.0",-100}, {"99999.0.0","1.0.0",-100} };
  for (auto& t : V) { n++; if (fwCompareVersions(t.a, t.b) != t.r) { bad++; std::cout << "FAIL version " << t.a << " vs " << t.b << "\n"; } }
  // image header: magic + chip id
  uint8_t h[24] = { 0xE9 }; n += 3;
  if (!fwImageHeaderOk(h, 24, 0)) { bad++; std::cout << "FAIL header esp32\n"; }
  h[12] = 9; if (fwImageHeaderOk(h, 24, 0) || !fwImageHeaderOk(h, 24, 9)) { bad++; std::cout << "FAIL header chip id\n"; }
  h[0] = 0; if (fwImageHeaderOk(h, 24, 9)) { bad++; std::cout << "FAIL header magic\n"; }
  std::cout << "fw_verify: " << (n - bad) << "/" << n << " ok\n";
  return bad ? 1 : 0;
}
