// Updates on the firmware, driven like a finger would: WiFi -> Update opens the window (a new random code each
// time), 5 wrong codes close it, an upload from the Arduino IDE plays the face animation, an online update that
// was found is announced once on the face, and a new firmware is kept only after it ran 60 s.
// Screenshots go to test/shots/3xx_*.ppm (shots.py turns them into PNG). The signature check itself is tested
// with real cryptography in fw_verify_test.cpp.
#include <iostream>
extern uint32_t fakeNow;
static int fails = 0;
#define CHECK(c, m) do { if (!(c)) { fails++; std::cout << "FAIL " << m << "\n"; } } while (0)

static void tick(uint32_t ms) { for (uint32_t t = 0; t < ms; t += 20) { fakeNow += 20; loop(); } }
static void tap(int x, int y) { stubTouch.down = true; stubTouch.x = x; stubTouch.y = y; tick(80); stubTouch.down = false; tick(80); }
static void shot(const char* name) { char p[96]; snprintf(p, sizeof(p), "shots/%s.ppm", name); tft.savePPM(p); }
static void tapBtn(const Btn& b) { tap(b.x + b.w / 2, b.y + b.h / 2); }
static void openUpdate() { openSettings(); tapBtn(B_WIFI); tapBtn(B_UPDATE); }

static bool codeOk(const char* c) {
  if (strlen(c) != 6) return false;
  for (const char* p = c; *p; p++) if (!strchr("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", *p)) return false;
  return true;
}

int main() {
  setup();
  tick(500);
  Preferences pr;

  // ---- the UPDATE screen opens from WiFi, with a fresh code, and listens only now
  CHECK(!ArduinoOTA.running, "nothing listens for updates before the window is opened");
  openSettings(); shot("300_settings");
  tapBtn(B_WIFI); shot("301_wifi");
  CHECK(screen == WIFI_INFO, "WiFi screen");
  tapBtn(B_UPDATE);
  CHECK(screen == UPDATE && otaState == OTA_WAIT, "Update opens the window");
  CHECK(ArduinoOTA.running, "the IDE port listens during the window");
  CHECK(codeOk(otaCode), "6-letter code without 0/O/1/I: " << otaCode);
  CHECK(ArduinoOTA.password == otaCode, "the IDE uses the code on the screen");
  if (strstr(FW_PUBKEY_PEM, "BEGIN PUBLIC KEY"))      // with the maker's key: the simulator has no internet
    CHECK(upd.state == UPD_FAILED && strstr(upd.msg, "WiFi"), "with a key but no internet: says it needs WiFi (" << upd.msg << ")");
  else
    CHECK(upd.state == UPD_NOKEY, "no update key in this build: online off");
  std::string code1 = otaCode;
  shot("302_update_nokey");

  // ---- Close, open again: another code
  tapBtn(U_CLOSE);
  CHECK(screen == WIFI_INFO && otaState == OTA_OFF && !ArduinoOTA.running, "Close stops listening");
  CHECK(otaCode[0] == 0, "the code is forgotten when the window closes");
  tapBtn(B_UPDATE);
  CHECK(otaCode != code1, "each window has a new code");

  // ---- 5 wrong codes from the IDE close the window
  for (int i = 0; i < 4; i++) ArduinoOTA.error(OTA_AUTH_ERROR);
  tick(100);
  CHECK(otaState == OTA_WAIT, "4 wrong codes: still open");
  shot("303_update_wrong_code");
  ArduinoOTA.error(OTA_AUTH_ERROR);
  tick(100);
  CHECK(otaState == OTA_OFF && !ArduinoOTA.running && screen == WIFI_INFO, "5 wrong codes close the window");

  // ---- the window closes by itself after 10 minutes
  tapBtn(B_UPDATE);
  for (int i = 0; i < 61; i++) { tick(10000); lastActivity = fakeNow; }
  CHECK(otaState == OTA_OFF && !ArduinoOTA.running, "the window closes after 10 minutes");

  // ---- an online update was found (as the check task would leave it): button, ask, animation
  tapBtn(B_UPDATE);
  snprintf(upd.m.board, sizeof(upd.m.board), "%s", BOARD_ID);
  snprintf(upd.m.version, sizeof(upd.m.version), "1.2.0");
  snprintf(upd.m.file, sizeof(upd.m.file), "shifrabot-fw-wt32-sc01-1.2.0.bin");
  snprintf(upd.m.notes, sizeof(upd.m.notes), "New faces and a faster quiz");
  upd.m.size = 1490000;
  upd.state = UPD_AVAILABLE;
  tick(1100);
  shot("304_update_available");
  tapBtn(U_LEFT);
  CHECK(screen == UPDATE_ASK, "Install asks first");
  shot("305_update_ask");
  tapBtn(U_NO);
  CHECK(screen == UPDATE && upd.state == UPD_AVAILABLE, "Not now goes back, nothing installed");

  // ---- an upload from the Arduino IDE: the face follows the bar
  struct { int pct; const char* name; } frames[] = { {0, "306_anim_000"}, {18, "307_anim_018"}, {50, "308_anim_050"}, {83, "309_anim_083"} };
  ArduinoOTA.start();
  CHECK(otaState == OTA_BUSY, "upload started");
  tap(240, 160);
  CHECK(otaState == OTA_BUSY && screen == UPDATE, "a tap never stops a transfer");
  uint8_t before[23]; memcpy(before, &face, 23);
  wsEvent(0, WStype_BIN, before, 23);
  for (auto& f : frames) { fakeNow += 200; ArduinoOTA.progress(f.pct * 1000, 100000); shot(f.name); }
  CHECK(strncmp(face.message, "Updating 83%", 16) == 0, "message shows the progress: " << std::string(face.message, 16));
  CHECK(face.look_x > 50 && face.look_y > 50, "eyes look at the end of the bar");
  ArduinoOTA.error(OTA_RECEIVE_ERROR);
  shot("310_anim_failed_back");
  CHECK(otaState == OTA_WAIT && screen == UPDATE, "a broken upload goes back to the window");
  CHECK(strstr(otaMsg, "old firmware still runs"), "says the old firmware still runs: " << otaMsg);
  ArduinoOTA.start();
  ArduinoOTA.progress(100000, 100000);
  ArduinoOTA.finish();
  shot("311_anim_done");
  pr.begin("shifra", true);
  CHECK(pr.getString("upd_from", "") == String(FW_VERSION), "remembers the version it came from");
  pr.end();

  // ---- after the restart: celebration, then the firmware is kept after 60 s
  otaState = OTA_OFF; otaStopListeners();
  upd.state = UPD_IDLE; updAnnounced = false;          // a fresh start knows nothing yet
  screen = FACE; tft.fillScreen(BG); invalidateFaceCache();
  updBootCheck();
  tick(400);
  CHECK(strncmp(face.message, "Now v" FW_VERSION "!", 16) == 0, "the face says the new version: " << std::string(face.message, 16));
  shot("312_after_update");
  pr.begin("shifra", true);
  CHECK(pr.getString("upd_from", "").length() > 0, "not kept yet: a crash now would bring the old one back");
  pr.end();
  tick(61000);
  pr.begin("shifra", true);
  CHECK(pr.getString("upd_from", "").length() == 0, "kept after 60 s");
  pr.end();

  // ---- "New v1.2.0!" once on the face, the WiFi button marked
  upd.state = UPD_AVAILABLE;                           // the daily check found v1.2.0
  screen = FACE; face.mood = NEUTRAL; lastActivity = fakeNow;
  tick(200);
  CHECK(strncmp(face.message, "New v1.2.0!", 16) == 0, "announced on the face: " << std::string(face.message, 16));
  shot("313_face_new_version");
  openSettings(); shot("314_settings_marked");
  closeSettings();
  updAnnounced = false; memset(face.message, 0, 16); messageUntil = 0;
  tick(200);
  CHECK(face.message[0] == 0, "announced only once per version");

  std::cout << (fails ? "ota_sim: FAILED\n" : "ota_sim: ok\n");
  return fails ? 1 : 0;
}
