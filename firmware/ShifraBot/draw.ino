// ShifraBot firmware - drawing the Face struct (normal and hacker look).
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino.

// =====================================================
//  Drawing: reads only the Face struct
// =====================================================
uint32_t eyeColor(const Face& f) { return PALETTE[f.eye_color & 7]; }

void drawEye(int cx, int cy, int w, int h, float open, bool isLeft, Mood m, uint32_t col) {
  if (m == SLEEP) {                       // closed eye
    eyes.fillRoundRect(cx - w / 2, cy + h / 4, w, 8, 4, col);
    return;
  }
  int hh = (int)(h * open);
  if (hh < 8) hh = 8;
  int r = (hh < w ? hh : w) / 4 + 2;
  eyes.fillRoundRect(cx - w / 2, cy - hh / 2, w, hh, r, col);
  if (hh < 20) return;

  if (m == HAPPY) {                       // smiling eyes ^ ^
    eyes.fillEllipse(cx, cy + hh / 2 + 8, (int)(w * 0.62f), (int)(hh * 0.6f), BG);
  } else if (m == ANNOYED) {              // angry brows
    int top = cy - hh / 2 - 2;
    int drop = (int)(hh * 0.45f);
    if (isLeft) eyes.fillTriangle(cx - w/2 - 2, top, cx + w/2 + 2, top, cx + w/2 + 2, top + drop, BG);
    else        eyes.fillTriangle(cx - w/2 - 2, top, cx + w/2 + 2, top, cx - w/2 - 2, top + drop, BG);
  }
}

void drawMouth(Mood m, uint32_t col) {
  mouth.fillScreen(BG);
  switch (m) {
    case HAPPY:     mouth.fillArc(100, 8, 44, 36, 20, 160, col); break;
    case ANNOYED:   mouth.fillArc(100, 58, 30, 23, 215, 325, col); break;
    case SURPRISED: mouth.fillEllipse(100, 30, 15, 19, col);
                    mouth.fillEllipse(100, 30, 8, 12, BG); break;
    case SLEEP:     mouth.fillRoundRect(85, 30, 30, 6, 3, col); break;
    default:        mouth.fillRoundRect(70, 28, 60, 8, 4, col); break;
  }
}

// message text: at most 16 chars, even without a \0 (the overflow lesson)
int faceText(const Face& f, char out[17]) {
  int n = 0;
  for (int i = 0; i < 16 && f.message[i]; i++) {
    char c = f.message[i];
    out[n++] = (c >= 32 && c < 127) ? c : '?';
  }
  out[n] = 0;
  return n;
}

// Top strip: the message (or a HEX ticker in the hacker look)
void drawTopStrip(const Face& f, bool hk, uint32_t now) {
  static char     lastTxt[17] = "";
  static uint32_t lastCol = 0;
  static int      lastHk = -1;
  char txt[17];
  int n = faceText(f, txt);
  uint32_t col = hk ? HK_GREEN : eyeColor(f);
  bool changed = topStripDirty || strcmp(txt, lastTxt) || col != lastCol || (int)hk != lastHk;

  if (changed) {
    topStripDirty = false;
    strcpy(lastTxt, txt); lastCol = col; lastHk = hk;
    if (hk) {
      tft.fillRect(0, 0, 480, 30, BG);
      hkBarNext = 0;
      if (n) {
        tft.setFont(&fonts::FreeMono9pt7b);
        tft.setTextDatum(textdatum_t::middle_left);
        tft.setTextColor(HK_GREEN);
        char b[20]; snprintf(b, sizeof(b), "> %s", txt);
        tft.drawString(b, 8, 15);
      }
    } else {
      tft.fillRect(0, 0, 365, 30, BG);      // 365..480 is kept for the Zzz
      if (n) {
        tft.setClipRect(0, 0, 365, 30);
        tft.setFont(&fonts::FreeSansBold12pt7b);
        tft.setTextDatum(textdatum_t::middle_center);
        tft.setTextColor(col);
        tft.drawString(txt, 182, 15);
        tft.clearClipRect();
      }
    }
  }

  // moving HEX ticker in the hacker look when there is no message
  if (hk && n == 0 && now >= hkBarNext) {
    tft.setFont(&fonts::Font0);
    tft.setTextDatum(textdatum_t::top_left);
    char hex[81];
    for (int i = 0; i < 26; i++) snprintf(hex + i * 3, 4, "%02X ", (int)random(256));
    tft.setTextColor(HK_DIM, BG);
    tft.drawString(hex, 8, 10);
  }
}

// ================= Hacker look =================
void initRain() {
  for (int i = 0; i < RAIN_COLS; i++) {
    rainY[i] = random(-160, 160);
    rainSpeed[i] = random(3, 9);
  }
}

// matrix rain behind the eyes
void drawRain() {
  static const char HEX_CH[] = "0123456789ABCDEF";
  eyes.setFont(&fonts::Font0);
  eyes.setTextDatum(textdatum_t::top_left);
  char s[2] = {0, 0};
  for (int i = 0; i < RAIN_COLS; i++) {
    int x = i * 12 + 2;
    for (int k = 0; k < 7; k++) {
      int y = rainY[i] - k * 10;
      if (y < -10 || y > 160) continue;
      if (k == 0) {
        s[0] = HEX_CH[random(16)];
        eyes.setTextColor(HK_HEAD);
      } else {
        uint32_t hsh = (uint32_t)i * 2654435761u ^ (uint32_t)((y / 10) * 40503);
        s[0] = ((hsh >> 5) % 4 == 0) ? HEX_CH[(hsh >> 9) & 15] : (char)('0' + ((hsh >> 3) & 1));
        eyes.setTextColor(k < 3 ? HK_DIM : HK_DARK);
      }
      eyes.drawString(s, x, y);
    }
    rainY[i] += rainSpeed[i];
    if (rainY[i] - 70 > 160) { rainY[i] = random(-60, 0); rainSpeed[i] = random(3, 9); }
  }
}

// eye with CRT lines, a square pupil and glitches
void drawHackerEye(int cx, int cy, int w, int h, float open, bool glitch, uint32_t col) {
  int hh = (int)(h * 0.62f * open);
  if (hh < 6) hh = 6;
  int top = cy - hh / 2;
  for (int y = 0; y < hh; y += 4) {
    int off = (glitch && random(4) == 0) ? (int)random(-12, 13) : 0;
    eyes.fillRect(cx - w / 2 + off, top + y, w, 3, col);
  }
  if (hh > 20) {
    int px = cx + (int)(lookX * 0.6f) - 9;
    eyes.fillRect(px, top + hh / 4, 18, hh / 2, BG);
  }
}

// mouth = a command line that types by itself
void drawHackerMouth(uint32_t now, uint32_t col, bool denied) {
  mouth.fillScreen(BG);
  mouth.setFont(&fonts::FreeMono9pt7b);
  mouth.setTextDatum(textdatum_t::middle_left);
  if (denied) {
    mouth.setTextColor(HK_RED);
    mouth.drawString("ACCESS DENIED", 8, 30);
    return;
  }
  const char* line = HK_LINES[hkLine];
  int len = strlen(line);
  if (now > hkNext) {
    if (hkChars < len) {
      hkChars++;
      hkNext = now + (hkChars == len ? 1400 : random(40, 110));
    } else {
      hkLine = (hkLine + 1) % HK_LINES_N;
      hkChars = 0;
      hkNext = now + 200;
      line = HK_LINES[hkLine];
    }
  }
  char buf[24];
  snprintf(buf, sizeof(buf), "%.*s", hkChars, line);
  mouth.setTextColor(col);
  mouth.drawString(buf, 8, 30);
  if ((now / 300) % 2) {                       // blinking cursor
    int cx = 8 + mouth.textWidth(buf);
    mouth.fillRect(cx + 2, 22, 10, 16, col);
  }
}

// bottom status bar (the HEX ticker on top is in drawTopStrip)
void drawHackerStatus(uint32_t now) {
  if (now < hkBarNext) return;
  hkBarNext = now + 250;
  const char* net = (netState == NET_ONLINE) ? (WiFi.status() == WL_CONNECTED ? "UP" : "..")
                  : (netState == NET_AP) ? "AP" : "--";
  tft.setFont(&fonts::Font0);
  tft.setTextDatum(textdatum_t::top_left);
  char st[64];
  snprintf(st, sizeof(st), "SHIFRABOT//SEC CPU %2d%%   NET:%s   MODE: H4CK3R",
           (int)random(12, 97), net);
  tft.setTextColor(HK_GREEN, BG);
  tft.drawString(st, 8, 300);
}

void renderHacker(const Face& f, uint32_t now) {
  bool glitch = (f.effect & FX_GLITCH) || random(40) == 0;
  uint32_t col = (glitch && random(3) == 0) ? HK_RED : HK_GREEN;
  float open = min((int)f.eye_open, 100) / 100.0f;

  eyes.fillScreen(BG);
  drawRain();
  int cy = 80 + (int)lookY;
  int lx = 110 + (int)lookX, rx = 330 + (int)lookX;
  float lo = (f.effect & FX_WINK_L) ? 0.1f : open;
  float ro = (f.effect & FX_WINK_R) ? 0.1f : open;
  drawHackerEye(lx, cy, 116, 120, lo, glitch, col);
  drawHackerEye(rx, cy, 116, 120, ro, glitch, col);
  eyes.pushSprite(20, 30);

  drawHackerMouth(now, col, f.effect & FX_DENIED);
  mouth.pushSprite(140, 215);

  drawTopStrip(f, true, now);
  drawHackerStatus(now);
}

// delay that keeps serving the network
void pumpDelay(uint32_t ms) {
  uint32_t t0 = millis();
  while (millis() - t0 < ms) {
    if (wsStarted) ws.loop();
    delay(5);
  }
}

// glitch transition + a message typed letter by letter
void glitchTransition(const char* msg, uint32_t col) {
  uint32_t t0 = millis();
  for (int fr = 0; fr < 12; fr++) {
    for (int b = 0; b < 8; b++) {
      int y = random(0, 320), h = random(2, 18);
      uint32_t c = (random(3) == 0) ? HK_RED : (random(2) ? col : BG);
      tft.fillRect(random(-40, 40), y, 480, h, c);
    }
    pumpDelay(30);
  }
  tft.fillScreen(BG);
  tft.setFont(&fonts::FreeMonoBold12pt7b);
  tft.setTextDatum(textdatum_t::middle_left);
  tft.setTextColor(col);
  int len = strlen(msg);
  int x0 = 240 - tft.textWidth(msg) / 2;
  char buf[32];
  for (int i = 1; i <= len; i++) {
    snprintf(buf, sizeof(buf), "%.*s", i, msg);
    tft.drawString(buf, x0, 160);
    pumpDelay(45);
  }
  pumpDelay(700);
  tft.fillScreen(BG);
  if (moodUntil) moodUntil += millis() - t0;   // timers don't count the transition
}

void invalidateFaceCache() {
  lastBlushState = -1;
  zzzShown = false;
  topStripDirty = true;
  lastBright = -1;
  hkBarNext = 0;
}

// ================= Face =================
void renderFace(const Face& f, uint32_t now) {
  bool hk = (f.mood == HACKER);

  // entering / leaving the hacker look = transition
  if (lastDrawnHacker != -1 && (int)hk != lastDrawnHacker) {
    if (hk) {
      initRain();
      hkLine = 0; hkChars = 0; hkNext = 0;
      glitchTransition("ACCESS GRANTED", HK_GREEN);
    } else {
      glitchTransition("LOGOUT", eyeColor(f));
    }
    invalidateFaceCache();
  }
  if (lastDrawnHacker == -1 && hk) initRain();
  lastDrawnHacker = hk;

  Mood m = (f.mood <= HACKER) ? (Mood)f.mood : NEUTRAL;

  // brightness (dimmed while asleep)
  int eb = (m == SLEEP) ? f.brightness / 5 : f.brightness;
  if (eb != lastBright) { tft.setBrightness(eb); lastBright = eb; }

  // smooth the gaze
  float tx = constrain((int)f.look_x, -100, 100) * 0.35f;
  float ty = constrain((int)f.look_y, -100, 100) * 0.15f;
  lookX += (tx - lookX) * 0.25f;
  lookY += (ty - lookY) * 0.25f;

  if (hk) { renderHacker(f, now); return; }

  uint32_t col = eyeColor(f);
  float open = min((int)f.eye_open, 100) / 100.0f;
  int w = 110, h = 120;
  if (m == SURPRISED) { w = 124; h = 140; }

  eyes.fillScreen(BG);
  int cy = 80 + (int)lookY;
  int lx = 110 + (int)lookX, rx = 330 + (int)lookX;
  float lo = (f.effect & FX_WINK_L) ? 0.08f : open;
  float ro = (f.effect & FX_WINK_R) ? 0.08f : open;
  drawEye(lx, cy, w, h, lo, true,  m, col);
  drawEye(rx, cy, w, h, ro, false, m, col);
  eyes.pushSprite(20, 30);

  drawMouth(m, col);
  mouth.pushSprite(140, 215);

  // red cheeks
  int blush = (m == HAPPY || (f.effect & FX_BLUSH)) ? 1 : 0;
  if (blush != lastBlushState) {
    uint32_t c = blush ? BLUSH : BG;
    tft.fillEllipse(60, 255, 34, 16, c);
    tft.fillEllipse(420, 255, 34, 16, c);
    lastBlushState = blush;
  }

  // Zzz while asleep
  bool z = (m == SLEEP);
  if (z != zzzShown) {
    tft.fillRect(370, 0, 110, 30, BG);
    if (z) {
      tft.setFont(&fonts::FreeSansBold12pt7b);
      tft.setTextDatum(textdatum_t::top_left);
      tft.setTextColor(col);
      tft.drawString("z Z z", 390, 4);
    }
    zzzShown = z;
  }

  drawTopStrip(f, false, now);
}
