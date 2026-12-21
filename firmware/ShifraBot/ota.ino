// ShifraBot firmware - the UPDATE screen and local updates (Arduino IDE or a browser on the same network).
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino. Online updates: update.ino.
//
// Open it on the robot: Settings -> WiFi -> Update. That also opens a 10-minute window for local updates:
//   Arduino IDE: Tools -> Port -> network port "shifrabot at 192.168.x.x", then Upload (port 3232).
//   Browser:     http://shifrabot.local (or the address on the screen), user "shifrabot", then choose
//                ShifraBot.ino.bin from Sketch -> Export Compiled Binary.
// Protection: nothing listens outside the window; the window opens only with a finger on the robot; each window has
// a new random code (shown only on the robot's screen); 5 wrong codes close it; the new firmware goes to the
// second app slot and is used only if it arrived whole; a new firmware that does not start is replaced by the
// old one (update.ino). Local updates are not signed: they are for the person standing next to the robot.

const Btn U_LEFT  = {20, 262, 210, 48};     // Check now / Install vX.Y.Z
const Btn U_CLOSE = {250, 262, 210, 48};
const Btn U_YES   = {20, 262, 210, 48};     // confirm screen
const Btn U_NO    = {250, 262, 210, 48};
const char* OTA_USER = "shifrabot";         // user name of the browser page
UpdState otaShownUpd = UPD_IDLE;            // the online state drawn on the screen
bool     otaCloseReq = false;               // close the window at the next tick (not inside a network callback)

// ---------------- drawing ----------------
static String otaIp() {
  if (netState == NET_AP) return WiFi.softAPIP().toString();
  if (netState == NET_ONLINE) return WiFi.localIP().toString();
  return String("-");
}

static void otaLine(int i, const char* label, const String& val, uint32_t col, bool big) {
  int y = 72 + i * 34;
  tft.fillRect(0, y - 16, 480, 32, BG);
  tft.setFont(&fonts::FreeSans12pt7b);
  tft.setTextDatum(textdatum_t::middle_left);
  tft.setTextColor(GREY);
  tft.drawString(label, 20, y);
  tft.setFont(big ? &fonts::FreeMonoBold12pt7b : &fonts::FreeSans12pt7b);
  tft.setTextColor(col);
  tft.setClipRect(130, y - 16, 340, 32);
  tft.drawString(val, 130, y);
  tft.clearClipRect();
}

static String updStatusText(uint32_t* col) {
  *col = WHITE;
  switch (upd.state) {
    case UPD_CHECKING:  return String("Checking GitHub...");
    case UPD_AVAILABLE: *col = PALETTE[1]; return String("v") + upd.m.version + " available";
    case UPD_LATEST:    return String("Up to date");
    case UPD_NOKEY:     *col = GREY; return String("Off (no update key)");
    case UPD_FAILED:    *col = PALETTE[3]; return String(upd.msg);
    default:            *col = GREY; return String(netState == NET_ONLINE ? "Not checked yet" : "Needs WiFi with internet");
  }
}

static void otaDrawOnline() {
  uint32_t col; String t = updStatusText(&col);
  otaLine(1, "Online", t, col, false);
  tft.setFont(&fonts::FreeSansBold12pt7b);
  if (upd.state == UPD_AVAILABLE) drawButton(U_LEFT, (String("Install v") + upd.m.version).c_str(), true);
  else drawButton(U_LEFT, upd.state == UPD_CHECKING ? "Checking..." : "Check now", false);
  otaShownUpd = upd.state;
}

void otaDrawStatus() {                      // the line above the buttons: countdown or result
  tft.fillRect(0, 196, 480, 60, BG);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.setFont(&fonts::FreeSans9pt7b);
  if (otaMsg[0]) { tft.setTextColor(HK_RED); tft.drawString(otaMsg, 240, 212); }
  if (otaState == OTA_WAIT) {
    uint32_t left = (int32_t)(otaUntil - millis()) > 0 ? (otaUntil - millis()) / 1000 : 0;
    char b[64];
    snprintf(b, sizeof(b), "Local update open: Arduino IDE or browser   %u:%02u", (unsigned)(left / 60), (unsigned)(left % 60));
    tft.setTextColor(PALETTE[cfg.colorIdx]);
    tft.drawString(b, 240, 240);
  }
}

void otaDrawScreen() {
  screen = UPDATE;
  drawTitle("UPDATE");
  if (otaState == OTA_NOROOM) {
    tft.setFont(&fonts::FreeSans12pt7b); tft.setTextDatum(textdatum_t::middle_center);
    tft.setTextColor(HK_RED);  tft.drawString("No room for updates", 240, 90);
    tft.setFont(&fonts::FreeSans9pt7b); tft.setTextColor(WHITE);
    tft.drawString("Upload this firmware once more by wire (cable or", 240, 135);
    tft.drawString("GPIO pins) with Tools -> Partition Scheme:", 240, 160);
    tft.setTextColor(PALETTE[cfg.colorIdx]);
    tft.drawString("Minimal SPIFFS (1.9MB APP with OTA)", 240, 190);
    tft.setFont(&fonts::FreeSansBold12pt7b);
    drawButton(U_CLOSE, "Close", false);
    return;
  }
  otaLine(0, "Robot", String("v") + FW_VERSION + "   " + BOARD_ID, WHITE, false);
  otaLine(2, "Browser", String("http://") + otaIp(), PALETTE[cfg.colorIdx], false);
#ifdef OTA_PASSWORD
  otaLine(3, "Code", String("OTA_PASSWORD (fixed)"), WHITE, false);
#else
  otaLine(3, "Code", String(otaCode), PALETTE[cfg.colorIdx], true);
#endif
  otaDrawStatus();
  otaDrawOnline();
  tft.setFont(&fonts::FreeSansBold12pt7b);
  drawButton(U_CLOSE, "Close", false);
}

static void otaDrawAsk() {
  screen = UPDATE_ASK;
  char t[32]; snprintf(t, sizeof(t), "INSTALL v%s?", upd.m.version);
  drawTitle(t);
  tft.setFont(&fonts::FreeSans12pt7b);
  char lines[2][QZ_BUF]; bool more = false;
  int n = qzWrap(upd.m.notes[0] ? upd.m.notes : "A new ShifraBot firmware", 440, lines, 2, &more);
  tft.setTextDatum(textdatum_t::middle_center); tft.setTextColor(WHITE);
  for (int i = 0; i < n; i++) tft.drawString(lines[i], 240, 76 + i * 28);
  tft.setFont(&fonts::FreeSans9pt7b); tft.setTextColor(GREY);
  char b[64];
  snprintf(b, sizeof(b), "From GitHub, signed by the maker (key %s)", FW_KEY_ID);
  tft.drawString(b, 240, 150);
  snprintf(b, sizeof(b), "%u KB. Keep the robot powered, it restarts by itself.", (unsigned)(upd.m.size / 1024));
  tft.drawString(b, 240, 176);
  tft.drawString("If the new version does not start, the old one comes back.", 240, 202);
  tft.setFont(&fonts::FreeSansBold12pt7b);
  drawButton(U_YES, "Install", true);
  drawButton(U_NO, "Not now", false);
}

// ---------------- the window ----------------
static void otaNewCode() {
#ifdef OTA_PASSWORD
  snprintf(otaCode, sizeof(otaCode), "%s", OTA_PASSWORD);
#else
  static const char A[] = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // no 0/O, 1/I: easy to read off the screen
  for (int i = 0; i < 6; i++) otaCode[i] = A[esp_random() % 32];
  otaCode[6] = 0;
#endif
}

void otaStopListeners() {
  if (otaState == OTA_WAIT || otaState == OTA_BUSY || otaState == OTA_DONE) {
    ArduinoOTA.end();
    web.stop();
    MDNS.disableArduino();
  }
}

static void otaClose(const char* why) {
  otaStopListeners();
  otaState = OTA_OFF;
  otaMsg[0] = 0;
  memset(otaCode, 0, sizeof(otaCode));
  Serial.println("OTA: window closed");
  if (why) { centerMsg("Update window closed", why, HK_RED); delay(2500); }
  openWifiInfo();
}

static void otaWrongCode() {
  otaFails++;
  Serial.printf("OTA: wrong code (%u)\n", otaFails);
  snprintf(otaMsg, sizeof(otaMsg), "Wrong code (%u of %u)", otaFails, OTA_MAX_FAILS);
  if (otaFails >= OTA_MAX_FAILS) otaCloseReq = true;
  else if (screen == UPDATE) otaDrawStatus();
}

// ---------------- Arduino IDE (espota, UDP 3232) ----------------
static void otaSetupArduino() {
  static bool done = false;
  if (done) return;
  done = true;
  ArduinoOTA.setHostname(ROBOT_HOSTNAME);
  ArduinoOTA.setPort(OTA_PORT);
  ArduinoOTA.setMdnsEnabled(false);         // our own mDNS (network.ino) announces the port
  ArduinoOTA.onStart([]() {
    otaState = OTA_BUSY; otaPct = 0; otaMsg[0] = 0;
    if (wsStarted) ws.disconnect();         // the app reconnects after the restart
    updAnim(ANIM_START, 0);
  });
  ArduinoOTA.onProgress([](unsigned int done, unsigned int total) {
    otaPct = total ? (int)((uint64_t)done * 100 / total) : 0;
    updAnim(ANIM_PROGRESS, otaPct);
  });
  ArduinoOTA.onEnd([]() {
    otaState = OTA_DONE;
    updRememberVersion();
    updAnim(ANIM_DONE, 100);                // ArduinoOTA restarts the robot right after this
  });
  ArduinoOTA.onError([](ota_error_t e) {
    if (e == OTA_AUTH_ERROR) { otaWrongCode(); return; }
    const char* m = e == OTA_BEGIN_ERROR ? "Not enough room" : e == OTA_CONNECT_ERROR ? "Connection failed"
                  : e == OTA_RECEIVE_ERROR ? "Transfer broken" : "Update failed";
    snprintf(otaMsg, sizeof(otaMsg), "%s: the old firmware still runs", m);
    if (otaState == OTA_BUSY) updAnim(ANIM_FAIL, otaPct);
    otaState = OTA_WAIT; otaPct = -1;
    otaUntil = millis() + OTA_WINDOW_MS;
    Serial.printf("OTA: %s\n", otaMsg);
    otaDrawScreen();
  });
}

// ---------------- browser (HTTP, port 80) ----------------
static const char OTA_PAGE[] PROGMEM = R"HTML(<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>ShifraBot update</title>
<style>body{font-family:system-ui,sans-serif;background:#0d1117;color:#e6edf3;max-width:520px;margin:40px auto;padding:0 16px}
h1{color:#00e5ff;font-size:24px}code{background:#161b22;padding:2px 5px;border-radius:4px}
form{background:#161b22;padding:18px;border-radius:10px}button{margin-top:14px;padding:10px 18px;font-size:16px;
background:#00e5ff;border:0;border-radius:8px;cursor:pointer}progress{width:100%;margin-top:14px}#m{margin-top:12px}</style>
</head><body><h1>ShifraBot update</h1><p>Running firmware: <b>v%FW%</b> (%BOARD%)</p>
<p>In the Arduino IDE: <i>Sketch &rarr; Export Compiled Binary</i>, then choose <code>ShifraBot.ino.bin</code>
from the <code>build</code> folder (not <i>bootloader</i>, <i>partitions</i> or <i>merged</i>).</p>
<form id="f"><input type="file" id="b" accept=".bin" required><br><button>Upload</button>
<progress id="p" max="100" value="0" hidden></progress><div id="m"></div></form>
<script>
document.getElementById('f').onsubmit=function(e){e.preventDefault();
var file=document.getElementById('b').files[0];if(!file)return;
var fd=new FormData();fd.append('firmware',file,file.name);
var x=new XMLHttpRequest(),p=document.getElementById('p'),m=document.getElementById('m');
p.hidden=false;m.textContent='Uploading...';
x.upload.onprogress=function(ev){if(ev.lengthComputable)p.value=ev.loaded*100/ev.total;};
x.onload=function(){m.textContent=x.responseText;};
x.onerror=function(){m.textContent='Connection lost. If the robot shows "Restarting", the update worked.';};
x.open('POST','/update');x.send(fd);};
</script></body></html>)HTML";

static bool otaAuth() {
  if (web.authenticate(OTA_USER, otaCode)) return true;
  if (web.hasHeader("Authorization")) otaWrongCode();   // a wrong try (the first request has no header)
  if (otaState != OTA_OFF) web.requestAuthentication(BASIC_AUTH, "ShifraBot update (code on the robot's screen)");
  return false;
}

static void otaWebFail(const char* m) {
  if (otaWebOk && Update.isRunning()) Update.abort();
  otaWebOk = false;
  snprintf(otaMsg, sizeof(otaMsg), "%s", m);
}

static void otaSetupWeb() {
  static bool done = false;
  if (done) return;
  done = true;
  const char* keys[] = { "Authorization" };
  web.collectHeaders(keys, 1);

  web.on("/", HTTP_GET, []() {
    if (!otaAuth()) return;
    String page = FPSTR(OTA_PAGE);
    page.replace("%FW%", FW_VERSION);
    page.replace("%BOARD%", BOARD_ID);
    web.sendHeader("Cache-Control", "no-store");
    web.sendHeader("X-Frame-Options", "DENY");
    web.send(200, "text/html", page);
  });

  web.on("/update", HTTP_POST,
    []() {                                   // after the whole upload
      if (!otaAuth()) return;
      if (!otaWebOk || otaState != OTA_DONE) {
        web.send(400, "text/plain", String("Update failed: ") + otaMsg + ". The old firmware still runs.");
        if (otaState == OTA_BUSY || otaState == OTA_DONE) updAnim(ANIM_FAIL, otaPct);
        otaState = OTA_WAIT; otaPct = -1; otaUntil = millis() + OTA_WINDOW_MS;
        otaDrawScreen();
        return;
      }
      web.sendHeader("Connection", "close");
      web.send(200, "text/plain", "Update done. ShifraBot restarts now.");
      updRememberVersion();
      updAnim(ANIM_DONE, 100);
      delay(600);
      ESP.restart();
    },
    []() {                                   // each piece of the file
      HTTPUpload& up = web.upload();
      if (up.status == UPLOAD_FILE_START) {
        otaMsg[0] = 0;
        otaWebOk = web.authenticate(OTA_USER, otaCode);
        if (!otaWebOk) return;               // the final handler counts the wrong code
        String n = up.filename; n.toLowerCase();
        if (n.indexOf("bootloader") >= 0 || n.indexOf("partitions") >= 0 || n.indexOf("merged") >= 0 || !n.endsWith(".bin")) {
          otaWebFail("Wrong file: choose ShifraBot.ino.bin"); return;
        }
        if (wsStarted) ws.disconnect();
        otaState = OTA_BUSY; otaPct = 0;
        updAnim(ANIM_START, 0);
        if (!Update.begin(UPDATE_SIZE_UNKNOWN, U_FLASH)) { otaWebFail("Not enough room"); return; }
        Serial.printf("OTA: browser upload %s\n", up.filename.c_str());
      } else if (up.status == UPLOAD_FILE_WRITE) {
        if (!otaWebOk) return;
        if (up.totalSize == up.currentSize && !fwImageHeaderOk(up.buf, up.currentSize, CHIP_ID)) {   // first piece
          otaWebFail("Not a ShifraBot firmware for this board"); return;
        }
        if (Update.write(up.buf, up.currentSize) != up.currentSize) { otaWebFail("Not a ShifraBot firmware file"); return; }
        size_t total = web.clientContentLength();
        int p = total ? (int)((uint64_t)up.totalSize * 100 / total) : 0;
        otaPct = p > 99 ? 99 : p;
        updAnim(ANIM_PROGRESS, otaPct);
      } else if (up.status == UPLOAD_FILE_END) {
        if (!otaWebOk) return;
        if (Update.end(true)) { otaState = OTA_DONE; otaPct = 100; Serial.printf("OTA: %u bytes ok\n", (unsigned)up.totalSize); }
        else otaWebFail("The file is damaged or incomplete");
      } else if (up.status == UPLOAD_FILE_ABORTED) {
        otaWebFail("Transfer broken");
      }
    });

  web.onNotFound([]() { web.send(404, "text/plain", "Not found"); });
}

// ---------------- open / tap / tick ----------------
void otaOpen() {
  if (activeMode != AM_NONE) fqStopAll(false);   // an update restarts the robot anyway
  lastActivity = millis();
  tft.setBrightness(cfg.brightness);
  otaMsg[0] = 0; otaPct = -1; otaFails = 0; otaCloseReq = false;
  if (esp_ota_get_next_update_partition(NULL) == NULL) {   // "Huge APP (No OTA)" or similar
    otaState = OTA_NOROOM;
    otaDrawScreen();
    return;
  }
  if (otaState == OTA_OFF) {
    otaNewCode();
    otaSetupArduino();
    otaSetupWeb();
    ArduinoOTA.setPassword(otaCode);
    ArduinoOTA.begin();
    web.begin();
    MDNS.enableArduino(OTA_PORT, true);     // the Arduino IDE lists the robot as a network port
    Serial.printf("OTA: window open for %lu s at %s\n", OTA_WINDOW_MS / 1000, otaIp().c_str());
  }
  otaState = OTA_WAIT;
  otaUntil = millis() + OTA_WINDOW_MS;
  if (netState == NET_CONNECTING || netState == NET_IDLE)
    snprintf(otaMsg, sizeof(otaMsg), "Not on a network yet: wait, or pick one in WiFi");
  wsBroadcast("{\"type\":\"settings\",\"open\":true}");
  otaDrawScreen();
  // look online too, unless we did a moment ago
  if (upd.state != UPD_CHECKING && (upd.state == UPD_IDLE || upd.state == UPD_FAILED || millis() - upd.checkedAt > 600000UL))
    updCheckStart();
}

void otaTap(int x, int y) {
  if (otaState == OTA_BUSY || otaState == OTA_DONE) return;   // never stop a transfer half way
  lastActivity = millis();
  if (screen == UPDATE_ASK) {
    if (hit(U_YES, x, y)) updInstall();
    else if (hit(U_NO, x, y)) otaDrawScreen();
    return;
  }
  if (hit(U_CLOSE, x, y)) {
    if (otaState == OTA_NOROOM) { otaState = OTA_OFF; openWifiInfo(); }
    else otaClose(NULL);
  } else if (hit(U_LEFT, x, y) && otaState != OTA_NOROOM) {
    if (upd.state == UPD_AVAILABLE) otaDrawAsk();
    else if (upd.state != UPD_CHECKING) { updCheckStart(); otaDrawOnline(); }
  }
}

void otaTick(uint32_t now) {
  if (otaState == OTA_NOROOM) {
    if ((int32_t)(now - lastActivity) > 90000) { otaState = OTA_OFF; closeSettings(); }
    return;
  }
  ArduinoOTA.handle();
  web.handleClient();
  if (otaCloseReq) { otaCloseReq = false; otaClose("Too many wrong codes"); return; }
  if (otaState != OTA_WAIT) return;
  static uint32_t nextDraw = 0;
  if ((int32_t)(now - otaUntil) >= 0) { otaClose(NULL); return; }
  if (screen == UPDATE && (int32_t)(now - nextDraw) >= 0) {
    otaDrawStatus();
    nextDraw = now + 1000;
    if (otaShownUpd != upd.state) otaDrawOnline();
  }
  if (screen == UPDATE_ASK && upd.state != UPD_AVAILABLE) otaDrawScreen();
}
