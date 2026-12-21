// ShifraBot firmware - WiFi, mDNS, WebSocket and the JSON protocol with the app.
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino.

// =====================================================
//  WebSocket events (JSON)
// =====================================================
void wsBroadcast(const char* json) {
  if (wsStarted) ws.broadcastTXT(json);
}

void sendMoodEvent(uint8_t m) {
  char b[64];
  snprintf(b, sizeof(b), "{\"type\":\"mood\",\"mood\":%u,\"name\":\"%s\"}",
           m, m <= HACKER ? MOOD_NAMES[m] : "unknown");
  wsBroadcast(b);
}

void sendHackerEvent(bool on) {
  wsBroadcast(on ? "{\"type\":\"hacker\",\"on\":true}" : "{\"type\":\"hacker\",\"on\":false}");
}

void sendTouchEvent(const char* gesture, Zone z, int x, int y) {
  char b[96];
  snprintf(b, sizeof(b), "{\"type\":\"touch\",\"gesture\":\"%s\",\"zone\":\"%s\",\"x\":%d,\"y\":%d}",
           gesture, ZONE_NAMES[z], x, y);
  wsBroadcast(b);
}

void sendModeEvent() {
  wsBroadcast(remoteMode ? "{\"type\":\"mode\",\"mode\":\"remote\"}" : "{\"type\":\"mode\",\"mode\":\"local\"}");
}


// =====================================================
//  Network: WiFi + mDNS + WebSocket
// =====================================================
void startMdns() {
  MDNS.end();
  if (MDNS.begin(ROBOT_HOSTNAME)) {
    MDNS.addService("shifrabot", "tcp", WS_PORT);
    MDNS.addService("ws", "tcp", WS_PORT);
    if (otaState == OTA_WAIT || otaState == OTA_BUSY) MDNS.enableArduino(OTA_PORT, true);   // update window open
  }
}

void loadCandidates() {
  candN = 0;
  prefs.begin("shifra", true);
  String s = prefs.getString("wssid", "");
  String p = prefs.getString("wpass", "");
  prefs.end();
  if (s.length()) { candSsid[candN] = s; candPass[candN] = p; candN++; }        // chosen on the robot (first)
  String fs = WIFI_SSID;
  if (fs.length() && fs != s) { candSsid[candN] = fs; candPass[candN] = WIFI_PASS; candN++; }  // from wifi_secrets.h
}

void beginCandidate() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(candSsid[candIdx].c_str(), candPass[candIdx].c_str());
  netState = NET_CONNECTING;
  netT0 = millis();
  Serial.printf("WiFi: connecting to %s\n", candSsid[candIdx].c_str());
}

void startAP() {
  WiFi.mode(WIFI_AP_STA);   // AP+STA so the robot can still scan for networks
  if (strlen(AP_PASSWORD) >= 8) WiFi.softAP(apName, AP_PASSWORD);
  else                          WiFi.softAP(apName);
  netState = NET_AP;
  startMdns();
  Serial.printf("WiFi: AP %s  IP %s\n", apName, WiFi.softAPIP().toString().c_str());
  setMessage(WiFi.softAPIP().toString().c_str(), 6000);
}

void startNetwork() {
  loadCandidates();
  candIdx = 0;
  if (candN) beginCandidate();
  else startAP();
}

void onOnline() {
  netState = NET_ONLINE;
  startMdns();
  String ip = WiFi.localIP().toString();
  Serial.printf("WiFi: online  IP %s  (%s.local)\n", ip.c_str(), ROBOT_HOSTNAME);
  setMessage(ip.c_str(), 6000);   // show the IP address
}

void netLoop(uint32_t now) {
  if (netState == NET_CONNECTING) {
    if (WiFi.status() == WL_CONNECTED) onOnline();
    else if (now - netT0 > 15000) {
      candIdx++;
      if (candIdx < candN) beginCandidate();
      else startAP();
    }
  }
  if (wsStarted) ws.loop();
}

void sendHello(uint8_t num) {
  char b[200];
  String ip = (netState == NET_AP) ? WiFi.softAPIP().toString() : WiFi.localIP().toString();
  snprintf(b, sizeof(b),
    "{\"type\":\"hello\",\"name\":\"ShifraBot\",\"fw\":\"" FW_VERSION "\",\"build\":\"" FW_BUILD "\","
    "\"proto\":%d,\"face_size\":%u,"
    "\"mode\":\"%s\",\"host\":\"%s.local\",\"ip\":\"%s\"}",
    PROTO_VERSION, (unsigned)sizeof(Face), remoteMode ? "remote" : "local",
    ROBOT_HOSTNAME, ip.c_str());
  ws.sendTXT(num, b);
}

// tiny JSON reader: no library needed for these small messages
bool readCmd(const char* json, char* out, size_t outLen) {
  const char* p = strstr(json, "\"cmd\"");
  if (!p) return false;
  p = strchr(p + 5, ':');
  if (!p) return false;
  p++;
  while (*p == ' ' || *p == '\t') p++;
  if (*p != '"') return false;
  p++;
  size_t i = 0;
  while (*p && *p != '"' && i + 1 < outLen) out[i++] = *p++;
  out[i] = 0;
  return true;
}

void handleCommand(uint8_t num, const char* json) {
  char cmd[16];
  if (!readCmd(json, cmd, sizeof(cmd))) {
    ws.sendTXT(num, "{\"type\":\"error\",\"msg\":\"bad_json\"}");
    return;
  }
  if (!strcmp(cmd, "get")) {
    ws.sendBIN(num, (const uint8_t*)&face, sizeof(Face));
  } else if (!strcmp(cmd, "release")) {
    setRemote(false);
  } else if (!strcmp(cmd, "ping")) {
    char b[48]; snprintf(b, sizeof(b), "{\"type\":\"pong\",\"t\":%lu}", (unsigned long)millis());
    ws.sendTXT(num, b);
  } else if (!strcmp(cmd, "hello")) {
    sendHello(num);
  } else if (!strcmp(cmd, "focus")) {
    handleFocusCmd(json);
  } else if (!strcmp(cmd, "quiz_begin")) {
    handleQuizBegin(json);
  } else if (!strcmp(cmd, "quiz_q")) {
    handleQuizQ(json);
  } else if (!strcmp(cmd, "quiz_start")) {
    handleQuizStart();
  } else if (!strcmp(cmd, "stop")) {
    fqStopAll(false);
    ws.sendTXT(num, "{\"type\":\"stopped\"}");
  } else {
    ws.sendTXT(num, "{\"type\":\"error\",\"msg\":\"unknown_cmd\"}");
  }
}

void wsEvent(uint8_t num, WStype_t type, uint8_t* payload, size_t len) {
  if (otaState == OTA_BUSY && (type == WStype_BIN || type == WStype_TEXT)) return;   // an update owns the screen
  switch (type) {
    case WStype_CONNECTED:
      Serial.printf("WS: client %u connected\n", num);
      sendHello(num);
      ws.sendBIN(num, (const uint8_t*)&face, sizeof(Face));
      break;
    case WStype_DISCONNECTED:
      Serial.printf("WS: client %u disconnected\n", num);
      if (remoteMode && (int)num == controllerNum) setRemote(false);
      break;
    case WStype_BIN:
      if (len == sizeof(Face)) {
        memcpy(&face, payload, sizeof(Face));
        controllerNum = num;
        if (!remoteMode) setRemote(true);
      } else {
        char b[80];
        snprintf(b, sizeof(b), "{\"type\":\"error\",\"msg\":\"bad_size\",\"expected\":%u,\"got\":%u}",
                 (unsigned)sizeof(Face), (unsigned)len);
        ws.sendTXT(num, b);
      }
      break;
    case WStype_TEXT: {
      static char buf[640];   // one quiz question (~350 bytes) must fit
      size_t n = len < sizeof(buf) - 1 ? len : sizeof(buf) - 1;
      memcpy(buf, payload, n); buf[n] = 0;
      handleCommand(num, buf);
      break;
    }
    default: break;
  }
}
