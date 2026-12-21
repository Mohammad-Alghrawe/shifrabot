// ShifraBot firmware - online updates from GitHub Releases, the update animation, and keeping a new firmware.
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino. The UPDATE screen is in ota.ino.
//
// How an online update stays safe:
//   1. The robot only LOOKS: once a day (UPDATE_CHECK_HOURS) a background task downloads
//      https://github.com/<UPDATE_REPO>/releases/latest/download/shifrabot-fw-<BOARD_ID>.json over HTTPS
//      (certificate checked with the ESP32's built-in CA list, never "insecure").
//   2. The manifest must be signed with the maker's key (ECDSA P-256, public half in fw_pubkey.h, private half
//      offline on the maker's computer). Not signed, or for another board, or not newer: ignored. No downgrades.
//   3. It installs only when someone taps Install on the robot itself, twice (UPDATE screen, then the question).
//   4. The URL of the firmware is built here from the signed version and file name, never taken from the network.
//      The download must have exactly the signed size and SHA-256, and start with an ESP32 image header for this
//      chip; otherwise it is thrown away and the old firmware keeps running (it is written to the other app slot).
//   5. After the restart the new firmware has ROLLBACK_OK_MS to prove it runs; if it crashes or is switched off
//      before that, the bootloader starts the old firmware again.

// ---------------- the face while an update arrives (local or online) ----------------
static void updDrawBar(int pct, AnimPhase ph, uint32_t now) {
  const int X = 40, Y = 290, W = 400, H = 14;
  uint32_t col = ph == ANIM_FAIL ? (uint32_t)HK_RED : ph == ANIM_DONE ? PALETTE[1] : PALETTE[cfg.colorIdx];
  int fill = W * constrain(pct, 0, 100) / 100;
  tft.fillRoundRect(X, Y, W, H, 7, BTN_BG);
  if (fill > 0) tft.fillRoundRect(X, Y, max(fill, H), H, 7, col);
  if (ph == ANIM_PROGRESS && fill > 24) {                      // a light that runs along the filled part
    int sx = X + (int)((now / 6) % (uint32_t)(fill - 20));
    tft.fillRoundRect(sx, Y + 3, 20, H - 6, 3, WHITE);
  }
  tft.fillRect(0, Y + H + 2, 480, 12, BG);
  tft.setFont(&fonts::Font0); tft.setTextDatum(textdatum_t::top_center); tft.setTextColor(GREY);
  tft.drawString(ph == ANIM_FAIL ? "the old firmware still runs" : "keep me powered", 240, Y + H + 3);
}

void updAnim(AnimPhase ph, int pct) {
  static uint32_t last = 0, t0 = 0;
  static Face saved;
  uint32_t now = millis();
  if (ph == ANIM_START) {
    saved = face;
    t0 = now;
    tft.fillScreen(BG);
    invalidateFaceCache();
    lastDrawnHacker = 0;                    // no hacker transition in the middle of an update
    tft.setBrightness(cfg.brightness);
  } else if (ph == ANIM_PROGRESS && now - last < 90) {
    return;                                 // ~11 frames a second: the transfer comes first
  }
  last = now;

  memset(face.message, 0, sizeof(face.message));
  face.brightness = cfg.brightness;
  face.eye_color = cfg.colorIdx;
  face.effect = 0;
  char msg[17];
  if (ph == ANIM_DONE) {                    // happy, cheeks red: done
    face.mood = HAPPY; face.eye_open = 100; face.look_x = 0; face.look_y = 0; face.effect = FX_BLUSH;
    snprintf(msg, sizeof(msg), "Done! Restart..");
  } else if (ph == ANIM_FAIL) {             // annoyed, orange eyes
    face.mood = ANNOYED; face.eye_color = 3; face.eye_open = 85; face.look_x = 0; face.look_y = 20;
    snprintf(msg, sizeof(msg), "Update failed");
  } else {                                  // concentrating: the eyes follow the end of the bar, and blink
    face.mood = (now - t0 < 900) ? SURPRISED : NEUTRAL;
    face.look_x = (int8_t)constrain(-100 + 2 * pct, -100, 100);
    face.look_y = 90;
    face.eye_open = ((now - t0) % 2800 < 140) ? 8 : 62;
    if (pct >= 48 && pct <= 52) face.effect = FX_WINK_R;      // half way: a wink
    snprintf(msg, sizeof(msg), "Updating %d%%", constrain(pct, 0, 100));
  }
  memcpy(face.message, msg, strlen(msg));
  renderFace(face, now);
  updDrawBar(pct, ph, now);

  if (ph == ANIM_DONE || ph == ANIM_FAIL) {   // a short moment to show the reaction (the gaze glides back)
    for (int i = 0; i < (ph == ANIM_DONE ? 22 : 45); i++) { delay(40); renderFace(face, millis()); }
    if (ph == ANIM_FAIL) {                  // back to what the face showed before
      face = saved;
      lastDrawnHacker = -1;
      invalidateFaceCache();
      tft.fillScreen(BG);
    }
  }
}

// ---------------- after a restart ----------------
void updRememberVersion() {                 // the next firmware knows where it came from
  prefs.begin("shifra", false);
  prefs.putString("upd_from", FW_VERSION);
  prefs.end();
}

// We keep a new firmware only once it has run a while (updTick), so the core must not do it at boot.
bool verifyRollbackLater() { return true; }

static void updConfetti(const char* a, const String& b, uint32_t col) {
  for (int f = 0; f < 36; f++) {
    for (int k = 0; k < 6; k++)
      tft.fillCircle(random(0, 480), random(0, 320), random(2, 5), PALETTE[random(0, 8)]);
    if (f % 6 == 0) {
      tft.fillRect(60, 110, 360, 90, BG);
      tft.setTextDatum(textdatum_t::middle_center);
      tft.setFont(&fonts::FreeSansBold18pt7b); tft.setTextColor(col);
      tft.drawString(a, 240, 135);
      tft.setFont(&fonts::FreeSans12pt7b); tft.setTextColor(WHITE);
      tft.drawString(b, 240, 178);
    }
    delay(45);
  }
  tft.fillScreen(BG);
}

void updBootCheck() {
  updBootMs = millis(); updKept = false;
  prefs.begin("shifra", true);
  String from = prefs.getString("upd_from", "");
  prefs.end();
  if (!from.length()) return;
  bool rolledBack = esp_ota_get_last_invalid_partition() != NULL && from == FW_VERSION;
  if (rolledBack) {                         // the new firmware did not start: the bootloader brought this one back
    prefs.begin("shifra", false); prefs.remove("upd_from"); prefs.end();
    centerMsg("Update undone", "The new version did not start", PALETTE[3]);
    delay(2500);
    tft.fillScreen(BG);
    setMood(ANNOYED, 2500);
    setMessage("Old fw restored", 6000);
    return;
  }
  // updated (upd_from stays until updTick keeps this firmware, so a crash before that is reported by the old one)
  updConfetti("Updated!", "v" + from + "  ->  v" + FW_VERSION, PALETTE[1]);
  setMood(HAPPY, 4000);
  char m[17]; snprintf(m, sizeof(m), "Now v%s!", FW_VERSION);
  setMessage(m, 6000);
}

static void updKeepThisFirmware() {
  const esp_partition_t* run = esp_ota_get_running_partition();
  esp_ota_img_states_t st;
  if (run && esp_ota_get_state_partition(run, &st) == ESP_OK && st == ESP_OTA_IMG_PENDING_VERIFY) {
    esp_ota_mark_app_valid_cancel_rollback();
    Serial.println("Update: the new firmware runs fine, keeping it");
  }
  prefs.begin("shifra", false); prefs.remove("upd_from"); prefs.end();
}

// ---------------- online check (background task) ----------------
bool updAvailable() { return upd.state == UPD_AVAILABLE; }

static uint32_t updMaxSize() {
  const esp_partition_t* p = esp_ota_get_next_update_partition(NULL);
  return p ? p->size : 0;
}

static void updHttp(HTTPClient& http, NetworkClientSecure& cli) {
  cli.useBuiltinCACertBundle();             // check the server's certificate; never setInsecure()
  cli.setHandshakeTimeout(20);
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);   // github.com -> release-assets.githubusercontent.com
  http.setRedirectLimit(4);
  http.setTimeout(20000);
  http.setUserAgent("ShifraBot/" FW_VERSION);
}

static void updFail(const char* m) {
  snprintf(upd.msg, sizeof(upd.msg), "%s", m);
  upd.checkedAt = millis();
  upd.state = UPD_FAILED;
  Serial.printf("Update: %s\n", m);
}

static void updCheckTask(void*) {
  static char body[2048];
  {
    NetworkClientSecure cli;
    HTTPClient http;
    updHttp(http, cli);
    String url = String("https://github.com/") + UPDATE_REPO + "/releases/latest/download/shifrabot-fw-" + BOARD_ID + ".json";
    int code = -1, n = 0;
    if (http.begin(cli, url)) {
      code = http.GET();
      if (code == 200) {
        int len = http.getSize();
        if (len > (int)sizeof(body) - 1) code = -2;
        else {
          NetworkClient* s = http.getStreamPtr();
          uint32_t t0 = millis();
          while (n < (int)sizeof(body) - 1 && (len < 0 || n < len) && millis() - t0 < 10000) {
            int a = s->available();
            if (a > 0) n += s->readBytes(body + n, min(a, (int)sizeof(body) - 1 - n));
            else if (!s->connected()) break;
            else delay(10);
          }
          if (len >= 0 && n != len) code = -3;
        }
      }
      http.end();
    }
    body[n] = 0;
    if (code == 404) updFail("No online release for this board");
    else if (code == -2) updFail("Update file too big");
    else if (code != 200) updFail(code < 0 ? "No internet or GitHub not reachable" : "GitHub answered with an error");
    else {
      FwManifest m;
      FwCheck c = fwCheckManifest(body, FW_PUBKEY_PEM, BOARD_ID, FW_VERSION, updMaxSize(), m);
      Serial.printf("Update: online v%s for %s: %s\n", m.version[0] ? m.version : "?", BOARD_ID, fwCheckText(c));
      if (c == FW_OK) { upd.m = m; upd.checkedAt = millis(); upd.state = UPD_AVAILABLE; }
      else if (c == FW_NOT_NEWER) { upd.checkedAt = millis(); upd.state = UPD_LATEST; }
      else updFail(fwCheckText(c));         // a bad signature is reported, never installed
    }
  }
  vTaskDelete(NULL);
}

void updCheckStart() {
  if (upd.state == UPD_CHECKING) return;
  if (!strstr(FW_PUBKEY_PEM, "BEGIN PUBLIC KEY")) { upd.state = UPD_NOKEY; return; }
  if (netState != NET_ONLINE || WiFi.status() != WL_CONNECTED) { updFail("Needs WiFi with internet"); return; }
  upd.state = UPD_CHECKING;
  if (xTaskCreate(updCheckTask, "updcheck", 12288, NULL, 1, NULL) != pdPASS) updFail("Not enough memory");
}

// ---------------- install (on the robot, after two taps) ----------------
static bool updInstallFail(const char* m) {
  Serial.printf("Update: install failed: %s\n", m);
  if (Update.isRunning()) Update.abort();
  updAnim(ANIM_FAIL, otaPct);
  otaState = OTA_OFF;
  otaOpen();                                // back to the UPDATE screen (new window, new code)
  snprintf(otaMsg, sizeof(otaMsg), "%s", m);
  otaDrawStatus();
  return false;
}

bool updInstall() {
  if (upd.state != UPD_AVAILABLE) return false;
  const FwManifest m = upd.m;               // signed and checked by updCheckTask
  otaStopListeners();                       // one update at a time
  otaState = OTA_BUSY; otaPct = 0; otaMsg[0] = 0;
  if (wsStarted) ws.disconnect();
  updAnim(ANIM_START, 0);
  if (m.size > updMaxSize()) return updInstallFail("Too big for this robot");

  static uint8_t buf[4096];
  NetworkClientSecure cli;
  HTTPClient http;
  updHttp(http, cli);
  String url = String("https://github.com/") + UPDATE_REPO + "/releases/download/v" + m.version + "/" + m.file;
  if (!http.begin(cli, url)) return updInstallFail("Could not start the download");
  int code = http.GET();
  if (code != 200) { http.end(); return updInstallFail(code == 404 ? "The firmware file is missing" : "Download failed"); }
  if (http.getSize() != (int)m.size) { http.end(); return updInstallFail("Size differs from the signed one"); }
  if (!Update.begin(m.size, U_FLASH)) { http.end(); return updInstallFail("Not enough room"); }

  fw_sha_ctx sha;
  fwSha256Start(&sha);
  NetworkClient* s = http.getStreamPtr();
  uint32_t got = 0, lastData = millis();
  bool ok = true;
  while (got < m.size) {
    int a = s->available();
    if (a <= 0) {
      if (!s->connected() || millis() - lastData > 20000) { ok = false; break; }
      updAnim(ANIM_PROGRESS, otaPct);
      delay(5);
      continue;
    }
    size_t want = min((size_t)a, sizeof(buf));
    if (want > m.size - got) want = m.size - got;
    int n = s->readBytes(buf, want);
    if (n <= 0) continue;
    if (got == 0 && !fwImageHeaderOk(buf, n, CHIP_ID)) { ok = false; break; }
    fwSha256Update(&sha, buf, n);
    if (Update.write(buf, n) != (size_t)n) { ok = false; break; }
    got += n; lastData = millis();
    otaPct = (int)((uint64_t)got * 100 / m.size);
    updAnim(ANIM_PROGRESS, otaPct);
  }
  http.end();
  uint8_t digest[32]; char hex[65];
  fwSha256Finish(&sha, digest);
  if (!ok || got != m.size) return updInstallFail(got ? "Download broken" : "Not a firmware for this board");
  fwHex(digest, 32, hex);
  if (strcmp(hex, m.sha256)) return updInstallFail("File does not match the signature");
  if (!Update.end(true)) return updInstallFail("The file is damaged");
  otaState = OTA_DONE;
  updRememberVersion();
  Serial.printf("Update: v%s installed, restarting\n", m.version);
  updAnim(ANIM_DONE, 100);
  ESP.restart();
  return true;
}

// ---------------- every loop ----------------
void updTick(uint32_t now) {
  if (!updKept && now - updBootMs > ROLLBACK_OK_MS) { updKept = true; updKeepThisFirmware(); }

  // automatic check: a minute after going online, then every UPDATE_CHECK_HOURS
  if (UPDATE_CHECK_HOURS > 0 && netState == NET_ONLINE && strstr(FW_PUBKEY_PEM, "BEGIN PUBLIC KEY")) {
    if (updNextCheck == 0) updNextCheck = now + 60000;
    else if ((int32_t)(now - updNextCheck) >= 0) {
      updNextCheck = now + UPDATE_CHECK_HOURS * 3600000UL;
      if (otaState != OTA_BUSY) updCheckStart();
    }
  }

  // say it once per new version, on the face, when nobody is busy with it
  if (upd.state == UPD_AVAILABLE && !updAnnounced && screen == FACE && activeMode == AM_NONE && !remoteMode &&
      face.mood != SLEEP && !isHacker()) {
    updAnnounced = true;
    prefs.begin("shifra", false);
    bool seen = prefs.getString("upd_seen", "") == String(upd.m.version);
    if (!seen) prefs.putString("upd_seen", upd.m.version);
    prefs.end();
    if (!seen) {
      char b[17]; snprintf(b, sizeof(b), "New v%.10s!", upd.m.version);
      setMood(SURPRISED, 1500);
      setMessage(b, 8000);
    }
  }
}
