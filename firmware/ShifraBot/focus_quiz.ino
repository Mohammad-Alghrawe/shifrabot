// ShifraBot firmware - Focus timer and Quiz, run by the robot itself.
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino.

// =====================================================
//  Focus and Quiz
// =====================================================
void fqStopAll(bool silent) {
  if (activeMode == AM_NONE) return;
  ActiveMode was = activeMode;
  activeMode = AM_NONE;
  if (quizScreenShown) { tft.fillScreen(BG); invalidateFaceCache(); quizScreenShown = false; }
  if (!silent) wsBroadcast(was == AM_FOCUS ? "{\"type\":\"focus\",\"done\":true}"
                                           : "{\"type\":\"quiz\",\"done\":true,\"stopped\":true}");
  resetLocalFace();
}

static void fqSetMsg(const char* s) {
  memset(face.message, 0, sizeof(face.message));
  for (int i = 0; i < 16 && s[i]; i++) face.message[i] = s[i];
}

static void fmtMMSS(char* out, uint32_t sec) {
  if (sec > 5999) sec = 5999;
  snprintf(out, 6, "%02u:%02u", (unsigned)(sec / 60), (unsigned)(sec % 60));
}

void fqDrawFace() {
  face.brightness = cfg.brightness;
  face.look_x = 0; face.look_y = 0;
  face.eye_open = 85;
  face.effect = 0;
  if (activeMode == AM_FOCUS) {
    char mm[6]; fmtMMSS(mm, focusSt.remain);
    char buf[17]; buf[16] = 0;
    if (focusSt.done) {
      face.mood = HAPPY; face.eye_color = 2; face.effect = FX_BLUSH;
      snprintf(buf, 17, "Done %u/%u", focusSt.cycle, focusSt.cycles);
    } else if (focusSt.phaseBreak) {
      face.mood = HAPPY; face.eye_color = 1; face.eye_open = 100;
      snprintf(buf, 17, "Break %s", mm);
      if (focusSt.remain <= 30) face.brightness = (focusSt.remain & 1) ? 240 : 160;
    } else {
      face.mood = focusSt.paused ? ANNOYED : NEUTRAL;
      face.eye_color = 0; face.eye_open = focusSt.paused ? 60 : 70;
      snprintf(buf, 17, focusSt.paused ? "Paused %s" : "Focus %s", mm);
      if (focusSt.remain <= 30) face.brightness = (focusSt.remain & 1) ? 240 : 180;
    }
    fqSetMsg(buf);
  } else if (activeMode == AM_QUIZ) {
    static const char* PRAISE[5] = { "Great job!", "Correct!", "You got it!", "Well done!", "Brilliant!" };
    uint32_t el = millis() - quizSt.faceAt;
    if (quizSt.phase == 3) {
      QuizQ& q = quizSt.qs[quizSt.i];
      bool ok = (quizSt.picks[quizSt.i] == q.a);
      char b[17];
      if (ok) {                                         // smile and cheer
        face.mood = HAPPY; face.eye_color = 1; face.eye_open = 100; face.effect = FX_BLUSH;
        if (el > 600 && el < 900) face.effect |= FX_WINK_R;
        fqSetMsg(PRAISE[quizSt.praise % 5]);
      } else {                                          // ask to correct it and study
        face.mood = ANNOYED; face.eye_color = 3; face.eye_open = 80; face.look_y = 25;
        if (el < 1700) snprintf(b, 17, "Answer: %c", (char)('A' + q.a));
        else if (q.u[0]) snprintf(b, 17, "Review: %.8s", q.u);
        else snprintf(b, 17, "Study it again");
        fqSetMsg(b);
      }
    } else {                                            // final score
      uint8_t pct = quizSt.n ? (quizSt.score * 100 / quizSt.n) : 0;
      face.mood = (pct >= 70) ? HAPPY : (pct >= 40) ? NEUTRAL : ANNOYED;
      face.eye_color = (pct >= 70) ? 1 : (pct >= 40) ? 0 : 3;
      face.eye_open = 100;
      if (pct >= 70) face.effect = FX_BLUSH;
      char b[17];
      if ((el / 2000) % 2 == 0) snprintf(b, 17, "Score %u/%u", quizSt.score, quizSt.n);
      else snprintf(b, 17, "%s", pct >= 70 ? "Excellent!" : pct >= 40 ? "Good, keep going" : "Study & retry");
      fqSetMsg(b);
    }
  }
}

// ---------------- Focus ----------------
void focusBroadcast() {
  char b[128];
  snprintf(b, sizeof(b),
    "{\"type\":\"focus\",\"phase\":\"%s\",\"cycle\":%u,\"cycles\":%u,\"remaining\":%u,\"paused\":%s}",
    focusSt.phaseBreak ? "break" : "work",
    focusSt.cycle, focusSt.cycles, focusSt.remain, focusSt.paused ? "true" : "false");
  wsBroadcast(b);
}

void focusAdvance() {
  if (!focusSt.phaseBreak) {
    // work ended
    if (focusSt.cycle >= focusSt.cycles) {
      focusSt.done = true;
      wsBroadcast("{\"type\":\"focus\",\"done\":true}");
      // leave the celebration up for 10 seconds, then stop
      return;
    }
    focusSt.phaseBreak = true;
    bool isLong = (focusSt.cycle % focusSt.cycles == 0);
    focusSt.remain = isLong ? focusSt.longBrkSec : focusSt.brkSec;
  } else {
    focusSt.phaseBreak = false;
    focusSt.cycle++;
    focusSt.remain = focusSt.workSec;
  }
  focusBroadcast();
}

void focusTick(uint32_t now) {
  if (focusSt.done) {
    if (now - focusSt.lastTickMs > 10000) fqStopAll(false);
    return;
  }
  if (focusSt.paused) { focusSt.lastTickMs = now; return; }
  if (now - focusSt.lastTickMs < 1000) return;
  focusSt.lastTickMs = now;
  if (focusSt.remain > 0) focusSt.remain--;
  // broadcast every 10 s and on phase change
  if (focusSt.remain == 0) focusAdvance();
  else if (focusSt.remain % 10 == 0 || focusSt.remain <= 5) focusBroadcast();
}

// Simple JSON number reader for "key":NUMBER
static long readNum(const char* json, const char* key, long def) {
  const char* p = strstr(json, key); if (!p) return def;
  p = strchr(p, ':'); if (!p) return def; p++;
  while (*p == ' ') p++;
  char* end; long v = strtol(p, &end, 10);
  return end == p ? def : v;
}
// the same, kept inside [lo, hi]: anything on the WiFi can send these numbers
static long readNumIn(const char* json, const char* key, long def, long lo, long hi) {
  long v = readNum(json, key, def);
  return v < lo ? lo : v > hi ? hi : v;
}

void handleFocusCmd(const char* json) {
  // actions: pause, resume (we always restart on a config change)
  const char* a = strstr(json, "\"action\"");
  if (a) {
    if (strstr(a, "pause"))  { if (activeMode == AM_FOCUS) { focusSt.paused = true;  focusBroadcast(); } return; }
    if (strstr(a, "resume")) { if (activeMode == AM_FOCUS) { focusSt.paused = false; focusSt.lastTickMs = millis(); focusBroadcast(); } return; }
  }
  focusStart((uint32_t)readNumIn(json, "\"work\"", 1500, 60, 7200), (uint32_t)readNumIn(json, "\"brk\"", 300, 60, 3600),
             (uint32_t)readNumIn(json, "\"longBrk\"", 900, 60, 3600), (uint8_t)readNumIn(json, "\"cycles\"", 4, 1, 10));
}

// start a new focus session (from the app's command or from the robot's FOCUS menu)
void focusStart(uint32_t work, uint32_t brk, uint32_t longBrk, uint8_t cycles) {
  if (activeMode != AM_NONE) fqStopAll(true);
  focusSt.workSec = work; focusSt.brkSec = brk; focusSt.longBrkSec = longBrk; focusSt.cycles = cycles;
  if (focusSt.cycles < 1) focusSt.cycles = 1;
  if (focusSt.cycles > 10) focusSt.cycles = 10;
  focusSt.cycle = 1; focusSt.phaseBreak = false; focusSt.paused = false; focusSt.done = false;
  focusSt.remain = focusSt.workSec;
  focusSt.startedAtMs = focusSt.lastTickMs = millis();
  activeMode = AM_FOCUS;
  // persist, so a reset doesn't lose a session. Only when something changed: a flood of focus
  // commands from the network must not wear out the flash.
  static uint32_t savedW, savedB, savedL; static uint8_t savedC; static bool saved = false;
  if (!saved || savedW != focusSt.workSec || savedB != focusSt.brkSec || savedL != focusSt.longBrkSec || savedC != focusSt.cycles) {
    prefs.begin("shifra", false);
    prefs.putULong("fok_w", focusSt.workSec); prefs.putULong("fok_b", focusSt.brkSec);
    prefs.putULong("fok_L", focusSt.longBrkSec); prefs.putUChar("fok_c", focusSt.cycles);
    prefs.end();
    savedW = focusSt.workSec; savedB = focusSt.brkSec; savedL = focusSt.longBrkSec; savedC = focusSt.cycles; saved = true;
  }
  focusBroadcast();
}

// ---------------- Quiz ----------------
// Layout of the quiz screen (480x320). The app's virtual robot draws the same thing (render.js).
//   header    y 0..30   "Question 3 / 10"  /  "Score 2"  /  progress bar
//   question  y 34..120 centred, word-wrapped (12pt bold -> 9pt bold -> 9pt)
//   answers   2x2 boxes: A top-left, B top-right, C bottom-left, D bottom-right - tap the box
const int QZ_BX[2] = { 6, 244 };
const int QZ_BY[2] = { 126, 222 };
const int QZ_BH[2] = { 92, 94 };
const int QZ_BW = 230;
const QzFont QZ_QFONTS[3] = { { &fonts::FreeSansBold12pt7b, 27, 3 }, { &fonts::FreeSansBold9pt7b, 21, 4 }, { &fonts::FreeSans9pt7b, 21, 4 } };
const QzFont QZ_OFONTS[3] = { { &fonts::FreeSansBold12pt7b, 25, 3 }, { &fonts::FreeSansBold9pt7b, 20, 4 }, { &fonts::FreeSans9pt7b, 19, 4 } };

// word-wrap s with the current font into at most maxLines lines of width maxW
static int qzWrap(const char* s, int maxW, char out[][QZ_BUF], int maxLines, bool* more) {
  int n = 0; *more = false;
  const char* p = s;
  while (*p) {
    while (*p == ' ') p++;
    if (!*p) break;
    if (n == maxLines) { *more = true; break; }
    char line[QZ_BUF]; int len = 0, cut = -1;
    const char* q = p;
    while (*q && len < QZ_LINE) {
      line[len] = *q; line[len + 1] = 0;
      if (tft.textWidth(line) > maxW) break;
      if (*q == ' ') cut = len;
      len++; q++;
    }
    line[len] = 0;
    if (*q && cut > 0) { line[cut] = 0; q = p + cut + 1; }        // break at the last space
    else if (*q && len == 0) { line[0] = *q; line[1] = 0; q = p + 1; }
    strcpy(out[n++], line);
    p = q;
  }
  return n;
}

// draw s inside the box, with the biggest font that fits; the last font cuts with ".."
static void qzText(const char* s, int x, int y, int w, int h, bool center, uint32_t col, const QzFont* fonts) {
  char lines[5][QZ_BUF]; int n = 0, k; bool more = false;
  for (k = 0; k < 3; k++) {
    tft.setFont(fonts[k].f);
    int maxL = min(fonts[k].maxLines, h / fonts[k].lh);
    n = qzWrap(s, w, lines, maxL, &more);
    if (!more) break;
  }
  if (k == 3) {
    k = 2;
    if (more && n > 0) {
      char* L = lines[n - 1]; int len = strlen(L);
      while (len > 0) { strcpy(L + len, ".."); if (tft.textWidth(L) <= w) break; L[--len] = 0; }
    }
  }
  int lh = fonts[k].lh, top = y + (h - n * lh) / 2;
  tft.setTextColor(col);
  tft.setTextDatum(center ? textdatum_t::top_center : textdatum_t::top_left);
  for (int i = 0; i < n; i++) tft.drawString(lines[i], center ? x + w / 2 : x, top + i * lh);
}

// which answer box is at (x, y): the four quarters under the question, so a sloppy tap still counts
int quizPickAt(int x, int y) {
  if (y < QZ_BY[0] - 4) return -1;
  int k = (y < QZ_BY[1] - 2 ? 0 : 2) + (x < 240 ? 0 : 1);
  return k < quizSt.qs[quizSt.i].nOpts ? k : -1;
}

void renderQuizScreen(uint32_t now) {
  (void)now;
  if (!quizScreenShown) { quizScreenShown = true; quizDirty = true; tft.setBrightness(cfg.brightness); lastBright = -1; }
  if (!quizDirty) return;
  quizDirty = false;
  tft.fillScreen(BG);
  uint32_t acc = PALETTE[0];
  if (quizSt.phase == 0) {                                   // intro
    tft.setTextDatum(textdatum_t::middle_center);
    tft.setFont(&fonts::FreeSansBold24pt7b); tft.setTextColor(acc);
    tft.drawString("QUIZ", 240, 95);
    char b[24]; snprintf(b, sizeof(b), "%u questions", quizSt.n);
    tft.setFont(&fonts::FreeSansBold12pt7b); tft.setTextColor(WHITE);
    tft.drawString(b, 240, 155);
    tft.setFont(&fonts::FreeSans9pt7b); tft.setTextColor(GREY);
    tft.drawString("Read the question, then tap your answer", 240, 205);
    tft.drawString("Hold 1.5 s anywhere to stop", 240, 232);
    return;
  }
  QuizQ& q = quizSt.qs[quizSt.i];
  // header + progress
  char b[24];
  tft.setFont(&fonts::FreeSansBold9pt7b);
  tft.setTextDatum(textdatum_t::middle_left); tft.setTextColor(GREY);
  snprintf(b, sizeof(b), "Question %u / %u", quizSt.i + 1, quizSt.n); tft.drawString(b, 10, 13);
  tft.setTextDatum(textdatum_t::middle_right); tft.setTextColor(PALETTE[1]);
  snprintf(b, sizeof(b), "Score %u", quizSt.score); tft.drawString(b, 470, 13);
  tft.fillRect(10, 26, 460, 3, 0x262B38u);
  tft.fillRect(10, 26, 460 * quizSt.i / (quizSt.n ? quizSt.n : 1), 3, acc);
  // the question, in full
  qzText(q.q, 12, 34, 456, 86, true, WHITE, QZ_QFONTS);
  // the answers
  uint8_t mine = quizSt.picks[quizSt.i];
  for (int k = 0; k < q.nOpts; k++) {
    int x = QZ_BX[k % 2], y = QZ_BY[k / 2], w = QZ_BW, h = QZ_BH[k / 2];
    uint32_t fill = 0x1A1E29u, border = 0x2E3445u, badge = acc, txt = WHITE;
    if (quizSt.phase == 2) {                                 // reveal: right answer green, wrong pick red
      if (k == q.a)       { fill = 0x0F3D1Eu; border = 0x39FF6Au; badge = 0x39FF6Au; }
      else if (k == mine) { fill = 0x3D1010u; border = 0xFF3B3Bu; badge = 0xFF3B3Bu; }
      else                { txt = GREY; badge = 0x3A3F4Au; }
    }
    tft.fillRoundRect(x, y, w, h, 10, border);
    tft.fillRoundRect(x + 2, y + 2, w - 4, h - 4, 9, fill);
    tft.fillRoundRect(x + 8, y + (h - 28) / 2, 28, 28, 6, badge);
    char L[2] = { (char)('A' + k), 0 };
    tft.setFont(&fonts::FreeSansBold12pt7b); tft.setTextColor(BG); tft.setTextDatum(textdatum_t::middle_center);
    tft.drawString(L, x + 22, y + h / 2 + 1);
    qzText(q.opts[k], x + 44, y + 6, w - 52, h - 12, false, txt, QZ_OFONTS);
  }
}

void quizBroadcast(const char* type) {
  char b[160];
  if (!strcmp(type, "answer")) {
    snprintf(b, sizeof(b),
      "{\"type\":\"quiz_answer\",\"q\":%u,\"pick\":%u,\"correct\":%s,\"ms\":%lu,\"score\":%u}",
      quizSt.i, quizSt.picks[quizSt.i], quizSt.picks[quizSt.i] == quizSt.qs[quizSt.i].a ? "true" : "false",
      (unsigned long)quizSt.tAt[quizSt.i], quizSt.score);
  } else if (!strcmp(type, "done")) {
    snprintf(b, sizeof(b), "{\"type\":\"quiz\",\"done\":true,\"score\":%u,\"total\":%u}", quizSt.score, quizSt.n);
  } else {
    snprintf(b, sizeof(b), "{\"type\":\"quiz\",\"i\":%u,\"n\":%u,\"phase\":%u}", quizSt.i, quizSt.n, quizSt.phase);
  }
  wsBroadcast(b);
}

void quizAnswer(uint8_t pick) {
  if (quizSt.phase != 1) return;
  quizSt.picks[quizSt.i] = pick;
  quizSt.tAt[quizSt.i] = millis() - quizSt.shownAt;
  if (pick == quizSt.qs[quizSt.i].a) quizSt.score++;
  quizSt.praise = (uint8_t)random(5);
  quizSt.phase = 2;                       // show which box was right, then the face reacts
  quizSt.phaseEnd = millis() + 1100;
  quizDirty = true;
  quizBroadcast("answer");
}

void quizTick(uint32_t now) {
  if (now < quizSt.phaseEnd) return;
  switch (quizSt.phase) {
    case 0:                               // intro -> first question
      quizSt.phase = 1; quizSt.phaseEnd = (uint32_t)-1; quizSt.shownAt = now; quizDirty = true; break;
    case 2: {                             // reveal -> the face reacts
      bool ok = quizSt.picks[quizSt.i] == quizSt.qs[quizSt.i].a;
      quizSt.phase = 3; quizSt.faceAt = now; quizSt.phaseEnd = now + (ok ? 2000 : 3400); break;
    }
    case 3:                               // reaction -> next question, or the final score
      quizSt.i++;
      if (quizSt.i >= quizSt.n) {
        quizSt.i = quizSt.n - 1;
        quizSt.phase = 4; quizSt.faceAt = now; quizSt.phaseEnd = now + 6000;
        quizBroadcast("done");
      } else {
        quizSt.phase = 1; quizSt.phaseEnd = (uint32_t)-1; quizSt.shownAt = now; quizDirty = true;
      }
      break;
    case 4: fqStopAll(true); break;
    default: break;
  }
}

// ---------------- quiz protocol: quiz_begin, quiz_q (one per question), quiz_start ----------------
static const char* skipWs(const char* p) { while (*p && (*p == ' ' || *p == '\t' || *p == '\n' || *p == '\r')) p++; return p; }

static const char* readStr(const char* p, char* out, size_t cap) {
  p = skipWs(p); if (*p != '"') { *out = 0; return p; }
  p++; size_t n = 0;
  while (*p && *p != '"') {
    char c = *p++;
    if (c == '\\' && *p) {
      c = *p++;
      if (c == 'n' || c == 't' || c == 'r') c = ' ';
    }
    if (n < cap - 1) out[n++] = c;
  }
  if (*p == '"') p++;
  out[n] = 0;
  return p;
}


void handleQuizBegin(const char* json) {
  if (activeMode != AM_NONE) fqStopAll(true);
  long n = readNum(json, "\"n\"", 0);
  quizSt.expect = (uint8_t)constrain(n, 0, MAX_QUIZ_QS);
  quizSt.loaded = 0; quizSt.n = 0; quizSt.i = 0; quizSt.score = 0;
  memset(quizSt.picks, 0xFF, sizeof(quizSt.picks));
}

void handleQuizQ(const char* json) {
  const char* p = strchr(json, '{'); if (!p) return; p++;
  int idx = -1;
  static QuizQ t; memset(&t, 0, sizeof(t));
  while (*p) {
    p = skipWs(p);
    if (!*p || *p == '}') break;
    if (*p != '"') { p++; continue; }
    char key[8]; p = readStr(p, key, sizeof(key));
    p = skipWs(p); if (*p == ':') p++; p = skipWs(p);
    if (!strcmp(key, "q")) p = readStr(p, t.q, sizeof(t.q));
    else if (!strcmp(key, "u")) p = readStr(p, t.u, sizeof(t.u));
    else if (!strcmp(key, "i")) idx = (int)strtol(p, (char**)&p, 10);
    else if (!strcmp(key, "a")) t.a = (uint8_t)strtol(p, (char**)&p, 10);
    else if (!strcmp(key, "o")) {
      if (*p == '[') p++;
      for (;;) {
        p = skipWs(p);
        if (*p == ',') { p++; continue; }
        if (*p != '"') { if (*p == ']') p++; break; }
        if (t.nOpts < 4) p = readStr(p, t.opts[t.nOpts++], sizeof(t.opts[0]));
        else { char junk[2]; p = readStr(p, junk, sizeof(junk)); }
      }
    } else if (*p == '"') { char junk[2]; p = readStr(p, junk, sizeof(junk)); }
    else { while (*p && *p != ',' && *p != '}') p++; }
  }
  if (idx < 0 || idx >= quizSt.expect || t.nOpts < 2 || !t.q[0]) return;
  if (t.a >= t.nOpts) t.a = 0;
  quizSt.qs[idx] = t;
  if (idx + 1 > quizSt.loaded) quizSt.loaded = idx + 1;
}

void handleQuizStart() {
  if (!quizSt.loaded) return;
  quizSt.n = quizSt.loaded; quizSt.i = 0; quizSt.score = 0;
  memset(quizSt.picks, 0xFF, sizeof(quizSt.picks));
  quizSt.phase = 0; quizSt.phaseEnd = millis() + 1800;
  quizDirty = true;
  activeMode = AM_QUIZ;
  quizBroadcast("start");
}
