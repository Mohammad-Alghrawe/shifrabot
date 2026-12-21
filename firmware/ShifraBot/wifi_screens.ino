// ShifraBot firmware - WiFi info, network list and on-screen keyboard.
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino.

// =====================================================
//  WiFi screens: info, network list, keyboard
// =====================================================
const Btn B_NETS   = {20, 262, 140, 48};
const Btn B_FORGET = {170, 262, 140, 48};
const Btn B_BACK   = {320, 262, 140, 48};
const Btn B_UPDATE = {368, 8, 102, 38};    // the UPDATE screen (ota.ino): online and local updates
const Btn B_RESCAN = {20, 266, 210, 46};
const Btn B_LBACK  = {250, 266, 210, 46};
const int MAX_NETS = 5;
String   scanSsid[MAX_NETS];
int      scanRssi[MAX_NETS];
bool     scanOpen[MAX_NETS];
int      scanN = 0;
String   kbSsid, kbText;
int      kbLayer = 0;          // 0 lower case, 1 upper case, 2 symbols

Btn netBtn(int i) { return {20, 50 + i * 43, 440, 38}; }

void drawWifiInfoLines() {
  tft.fillRect(0, 56, 480, 196, BG);
  tft.setFont(&fonts::FreeSans12pt7b);
  tft.setTextDatum(textdatum_t::middle_left);
  const char* st;
  String net, ip;
  if (netState == NET_AP) {
    st = "Hotspot (no WiFi)"; net = apName; ip = WiFi.softAPIP().toString();
  } else if (netState == NET_CONNECTING) {
    st = "Connecting..."; net = candSsid[candIdx]; ip = "-";
  } else if (netState == NET_ONLINE && WiFi.status() == WL_CONNECTED) {
    st = "Connected"; net = WiFi.SSID(); ip = WiFi.localIP().toString();
  } else {
    st = "Not connected"; net = WiFi.SSID(); ip = "-";
  }
  const char* labels[5] = { "Status", "Network", "Address", "Name", "Password" };
  String vals[5] = { st, net, ip, String(ROBOT_HOSTNAME) + ".local", AP_PASSWORD };
  int rows = (netState == NET_AP) ? 5 : 4;
  for (int i = 0; i < rows; i++) {
    int y = 76 + i * 38;
    tft.setTextColor(GREY);
    tft.drawString(labels[i], 20, y);
    tft.setTextColor(i == 0 ? PALETTE[cfg.colorIdx] : WHITE);
    tft.drawString(vals[i], 150, y);
  }
}

void openWifiInfo() {
  screen = WIFI_INFO;
  lastActivity = millis();
  drawTitle("WiFi");
  drawWifiInfoLines();
  tft.setFont(&fonts::FreeSansBold12pt7b);
  drawButton(B_NETS, "Networks", true);
  drawButton(B_FORGET, "Forget", false);
  drawButton(B_BACK, "Back", false);
  drawButton(B_UPDATE, updAvailable() ? "Update!" : "Update", updAvailable());
  wifiInfoNext = millis() + 1000;
}

void drawScanList() {
  drawTitle("Networks");
  tft.setFont(&fonts::FreeSans12pt7b);
  if (scanN == 0) {
    tft.setTextColor(GREY);
    tft.setTextDatum(textdatum_t::middle_center);
    tft.drawString("No networks found", 240, 150);
  }
  for (int i = 0; i < scanN; i++) {
    Btn b = netBtn(i);
    tft.fillRoundRect(b.x, b.y, b.w, b.h, 8, BTN_BG);
    tft.setTextColor(WHITE);
    tft.setTextDatum(textdatum_t::middle_left);
    tft.setClipRect(b.x, b.y, b.w - 90, b.h);
    tft.drawString(scanSsid[i], b.x + 12, b.y + b.h / 2);
    tft.clearClipRect();
    // signal strength: 4 bars
    int bars = scanRssi[i] > -55 ? 4 : scanRssi[i] > -67 ? 3 : scanRssi[i] > -78 ? 2 : 1;
    for (int k = 0; k < 4; k++) {
      int bh = 6 + k * 6;
      tft.fillRect(b.x + b.w - 56 + k * 9, b.y + b.h - 6 - bh, 6, bh, k < bars ? PALETTE[cfg.colorIdx] : 0x3A3F4Au);
    }
    if (!scanOpen[i]) {   // small lock
      tft.drawRoundRect(b.x + b.w - 80, b.y + 11, 10, 10, 4, GREY);
      tft.fillRect(b.x + b.w - 82, b.y + 18, 14, 11, GREY);
    }
  }
  tft.setFont(&fonts::FreeSansBold12pt7b);
  drawButton(B_RESCAN, "Rescan", false);
  drawButton(B_LBACK, "Back", false);
}

void openWifiList() {
  screen = WIFI_LIST;
  drawTitle("Networks");
  tft.setFont(&fonts::FreeSans12pt7b);
  tft.setTextColor(GREY);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.drawString("Scanning...", 240, 150);
  if (WiFi.getMode() == WIFI_MODE_NULL) WiFi.mode(WIFI_STA);
  int n = WiFi.scanNetworks();
  scanN = 0;
  for (int i = 0; i < n && scanN < MAX_NETS; i++) {
    String s = WiFi.SSID(i);
    if (!s.length()) continue;                       // hidden network
    bool dup = false;
    for (int k = 0; k < scanN; k++) if (scanSsid[k] == s) dup = true;
    if (dup) continue;
    scanSsid[scanN] = s;
    scanRssi[scanN] = WiFi.RSSI(i);
    scanOpen[scanN] = (WiFi.encryptionType(i) == WIFI_AUTH_OPEN);
    scanN++;
  }
  WiFi.scanDelete();
  lastActivity = millis();
  drawScanList();
}

// ---------- Keyboard ----------
const char* KB_ROWS[3][4] = {
  { "1234567890", "qwertyuiop", "asdfghjkl-", "zxcvbnm_.@" },
  { "1234567890", "QWERTYUIOP", "ASDFGHJKL-", "ZXCVBNM_.@" },
  { "!@#$%^&*()", "-_=+[]{}\\|", ";:'\",.<>/?", "`~" },
};
const Btn K_SHIFT  = {1,   258, 94,  52};
const Btn K_SYM    = {97,  258, 94,  52};
const Btn K_SPACE  = {193, 258, 142, 52};
const Btn K_DEL    = {337, 258, 70,  52};
const Btn K_OK     = {409, 258, 70,  52};
const Btn K_CANCEL = {388, 4,   88,  28};
Btn keyBtn(int r, int c) { return {1 + c * 48, 64 + r * 48, 46, 44}; }

void drawKbField() {
  tft.fillRect(4, 36, 472, 24, 0x15181Fu);
  tft.setFont(&fonts::FreeMono9pt7b);
  tft.setTextDatum(textdatum_t::middle_left);
  tft.setTextColor(WHITE);
  const int MAXC = 40;
  String shown = kbText.length() > MAXC ? kbText.substring(kbText.length() - MAXC) : kbText;
  tft.drawString(shown + "_", 10, 48);
}

void drawKeyboard() {
  tft.fillScreen(BG);
  tft.setFont(&fonts::FreeSans9pt7b);
  tft.setTextDatum(textdatum_t::middle_left);
  tft.setTextColor(GREY);
  tft.setClipRect(0, 0, 380, 34);
  tft.drawString(String("Password: ") + kbSsid, 8, 18);
  tft.clearClipRect();
  tft.setFont(&fonts::FreeSansBold9pt7b);
  drawButton(K_CANCEL, "Cancel", false);
  drawKbField();
  char lbl[2] = {0, 0};
  for (int r = 0; r < 4; r++) {
    const char* row = KB_ROWS[kbLayer][r];
    for (int c = 0; row[c]; c++) { lbl[0] = row[c]; drawButton(keyBtn(r, c), lbl, false); }
  }
  drawButton(K_SHIFT, "Shift", kbLayer == 1);
  drawButton(K_SYM, kbLayer == 2 ? "abc" : "#+=", false);
  drawButton(K_SPACE, "space", false);
  drawButton(K_DEL, "Del", false);
  drawButton(K_OK, "OK", true);
}

void openKeyboard(const String& ssid) {
  screen = KEYBOARD;
  kbSsid = ssid; kbText = ""; kbLayer = 0;
  drawKeyboard();
}

void centerMsg(const char* a, const char* b, uint32_t col) {
  tft.fillScreen(BG);
  tft.setFont(&fonts::FreeSansBold12pt7b);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.setTextColor(col);
  tft.drawString(a, 240, 130);
  if (b) { tft.setFont(&fonts::FreeSans12pt7b); tft.setTextColor(WHITE); tft.drawString(b, 240, 175); }
}

// Connect from the robot: wait up to 15 s, save the network on success
void connectFromScreen(const String& ssid, const String& pass) {
  centerMsg("Connecting...", ssid.c_str(), PALETTE[cfg.colorIdx]);
  bool wasAP = (netState == NET_AP);
  WiFi.disconnect();
  if (!wasAP) WiFi.mode(WIFI_STA);
  WiFi.begin(ssid.c_str(), pass.c_str());
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 15000) {
    if (wsStarted) ws.loop();
    delay(50);
    int dots = ((millis() - t0) / 400) % 4;
    tft.fillRect(200, 200, 80, 20, BG);
    for (int i = 0; i < dots; i++) tft.fillCircle(222 + i * 12, 210, 3, GREY);
  }
  lastActivity = millis();
  if (WiFi.status() == WL_CONNECTED) {
    prefs.begin("shifra", false);
    prefs.putString("wssid", ssid);
    prefs.putString("wpass", pass);
    prefs.end();
    if (wasAP) WiFi.softAPdisconnect(true);   // close the AP, stay on the network
    onOnline();
    centerMsg("Connected!", WiFi.localIP().toString().c_str(), PALETTE[1]);
    delay(2500);
    openWifiInfo();
  } else {
    centerMsg("Could not connect", "Check the password", HK_RED);
    delay(2000);
    if (wasAP) { WiFi.disconnect(); }   // the AP stays up
    else startNetwork();                 // back to the previous network
    openKeyboard(ssid);
  }
}

void wifiInfoTap(int x, int y) {
  if (hit(B_NETS, x, y)) openWifiList();
  else if (hit(B_UPDATE, x, y)) otaOpen();
  else if (hit(B_FORGET, x, y)) {
    prefs.begin("shifra", false);
    prefs.remove("wssid"); prefs.remove("wpass");
    prefs.end();
    WiFi.softAPdisconnect(true);
    WiFi.disconnect();
    startNetwork();
    openWifiInfo();
  }
  else if (hit(B_BACK, x, y)) { screen = SETTINGS; drawSettings(true); }
}

void wifiListTap(int x, int y) {
  if (hit(B_RESCAN, x, y)) { openWifiList(); return; }
  if (hit(B_LBACK, x, y))  { openWifiInfo(); return; }
  for (int i = 0; i < scanN; i++) {
    if (hit(netBtn(i), x, y)) {
      if (scanOpen[i]) connectFromScreen(scanSsid[i], "");
      else openKeyboard(scanSsid[i]);
      return;
    }
  }
}

void keyboardTap(int x, int y) {
  if (hit(K_CANCEL, x, y)) { openWifiList(); return; }
  if (hit(K_OK, x, y))     { connectFromScreen(kbSsid, kbText); return; }
  if (hit(K_SHIFT, x, y))  { kbLayer = (kbLayer == 1) ? 0 : 1; drawKeyboard(); return; }
  if (hit(K_SYM, x, y))    { kbLayer = (kbLayer == 2) ? 0 : 2; drawKeyboard(); return; }
  if (hit(K_DEL, x, y))    { if (kbText.length()) kbText.remove(kbText.length() - 1); drawKbField(); return; }
  if (hit(K_SPACE, x, y))  { if (kbText.length() < 63) kbText += ' '; drawKbField(); return; }
  for (int r = 0; r < 4; r++) {
    const char* row = KB_ROWS[kbLayer][r];
    for (int c = 0; row[c]; c++) {
      if (hit(keyBtn(r, c), x, y)) {
        if (kbText.length() < 63) kbText += row[c];
        if (kbLayer == 1) { kbLayer = 0; drawKeyboard(); }   // Shift holds for one letter
        else drawKbField();
        return;
      }
    }
  }
}
