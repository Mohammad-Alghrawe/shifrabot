// ShifraBot firmware - saved settings and the settings screen.
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino.

void loadSettings() {
  prefs.begin("shifra", true);
  cfg.brightness = prefs.getInt("bright", 180);
  cfg.colorIdx   = prefs.getInt("color", 0);
  cfg.blinkMode  = prefs.getInt("blink", 1);
  prefs.end();
}
void saveSettings() {
  prefs.begin("shifra", false);
  prefs.putInt("bright", cfg.brightness);
  prefs.putInt("color", cfg.colorIdx);
  prefs.putInt("blink", cfg.blinkMode);
  prefs.end();
}


// =====================================================
//  Settings screen
// =====================================================
const Btn B_MINUS = {250, 62, 56, 46};
const Btn B_PLUS  = {404, 62, 56, 46};
const Btn B_DONE  = {250, 262, 210, 48};
const Btn B_LEARN = {20, 262, 210, 48};
const Btn B_HACK  = {378, 8, 92, 38};
const Btn B_WIFI  = {10, 8, 92, 38};
Btn swatchBtn(int i) { return {230 + i * 60, 128, 48, 48}; }
Btn blinkBtn(int i)  { return {160 + i * 104, 196, 96, 46}; }
const char* BLINK_NAMES[3] = {"Slow", "Normal", "Fast"};

bool hit(const Btn& b, int x, int y) {
  return x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
}

void drawButton(const Btn& b, const char* label, bool active) {
  tft.fillRoundRect(b.x, b.y, b.w, b.h, 10, active ? PALETTE[cfg.colorIdx] : BTN_BG);
  tft.setTextColor(active ? BG : WHITE);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.drawString(label, b.x + b.w / 2, b.y + b.h / 2);
}

void drawTitle(const char* t) {
  tft.fillScreen(BG);
  tft.setFont(&fonts::FreeSansBold18pt7b);
  tft.setTextColor(WHITE);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.drawString(t, 240, 26);
}

void drawSettings(bool full) {
  if (full) {
    drawTitle("SETTINGS");
    tft.setFont(&fonts::FreeSansBold12pt7b);
    tft.setTextDatum(textdatum_t::middle_left);
    tft.drawString("Brightness", 20, 85);
    tft.drawString("Eye color", 20, 152);
    tft.drawString("Blink", 20, 219);
  }
  tft.setFont(&fonts::FreeSansBold12pt7b);

  drawButton(B_MINUS, "-", false);
  drawButton(B_PLUS,  "+", false);
  tft.fillRect(308, 62, 94, 46, BG);
  char buf[12];
  snprintf(buf, sizeof(buf), "%d%%", cfg.brightness * 100 / 255);
  tft.setTextColor(WHITE);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.drawString(buf, 355, 85);

  for (int i = 0; i < 4; i++) {
    Btn s = swatchBtn(i);
    tft.fillRoundRect(s.x - 4, s.y - 4, s.w + 8, s.h + 8, 12, i == cfg.colorIdx ? WHITE : BG);
    tft.fillRoundRect(s.x, s.y, s.w, s.h, 10, PALETTE[i]);
  }
  for (int i = 0; i < 3; i++) drawButton(blinkBtn(i), BLINK_NAMES[i], i == cfg.blinkMode);

  drawButton(B_LEARN, "Learn", true);
  drawButton(B_DONE, "Done", false);
  drawButton(B_HACK, "H4CK", isHacker());
  drawButton(B_WIFI, updAvailable() ? "WiFi *" : "WiFi", updAvailable());   // * = a new version is ready
}

void openSettings() {
  screen = SETTINGS;
  tft.setBrightness(cfg.brightness);
  drawSettings(true);
  wsBroadcast("{\"type\":\"settings\",\"open\":true}");
}

void cheatSave();   // LEARN section

void closeSettings() {
  if (screen == CHEAT) cheatSave();
  saveSettings();
  screen = FACE;
  tft.fillScreen(BG);
  invalidateFaceCache();
  if (!remoteMode && !isHacker()) setMood(HAPPY, 1200);
  wsBroadcast("{\"type\":\"settings\",\"open\":false}");
}

void openWifiInfo();

void settingsTap(int x, int y) {
  if (hit(B_MINUS, x, y)) {
    cfg.brightness = constrain(cfg.brightness - 25, 20, 255);
    face.brightness = cfg.brightness;
    tft.setBrightness(cfg.brightness);
  } else if (hit(B_PLUS, x, y)) {
    cfg.brightness = constrain(cfg.brightness + 25, 20, 255);
    face.brightness = cfg.brightness;
    tft.setBrightness(cfg.brightness);
  } else if (hit(B_DONE, x, y)) {
    closeSettings();
    return;
  } else if (hit(B_LEARN, x, y)) {
    saveSettings();
    openLearn();
    return;
  } else if (hit(B_HACK, x, y)) {
    setHacker(!isHacker());
  } else if (hit(B_WIFI, x, y)) {
    openWifiInfo();
    return;
  } else {
    bool changed = false;
    for (int i = 0; i < 4; i++) if (hit(swatchBtn(i), x, y)) { cfg.colorIdx = i; face.eye_color = i; changed = true; }
    for (int i = 0; i < 3; i++) if (hit(blinkBtn(i), x, y))  { cfg.blinkMode = i; changed = true; }
    if (!changed) return;
  }
  drawSettings(false);
}
