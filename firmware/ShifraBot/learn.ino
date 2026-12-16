// ShifraBot firmware - LEARN menu: quiz and focus setup, the C cheatsheet.
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino.

// =====================================================
//  LEARN: Quiz, Focus and the C cheatsheet from the robot itself (no computer, no WiFi).
//  Open it with a swipe up on the face, or Settings -> Learn.
//  Questions and cards live in flash (shifrabot_data.h, generated from the app); nothing is copied to RAM
//  except the questions of the quiz you start (into quizSt, the same place the app's quiz uses).
// =====================================================
const Btn L_QUIZ  = {12, 52, 456, 62};
const Btn L_FOCUS = {12, 122, 456, 62};
const Btn L_CHEAT = {12, 192, 456, 62};
const Btn L_BACK  = {140, 266, 200, 46};
const Btn S_START = {20, 262, 210, 48};   // setup screens: Start | Back
const Btn S_BACK  = {250, 262, 210, 48};
const Btn Q_PREV  = {20, 62, 56, 56};
const Btn Q_NEXT  = {404, 62, 56, 56};
const Btn CH_CLOSE = {420, 0, 60, 40};     // the X of the cheatsheet (bigger than it looks)
const uint32_t PANEL = 0x1A1E29u, TRACK = 0x262B38u;

uint8_t  qsUnit = 0, qsCount = 10;        // quiz setup: 0 = all units, else unit index + 1
uint8_t  fsWork = 25, fsBreak = 5, fsRounds = 4;   // focus setup, in minutes
uint16_t cheatIdx = 0;
int32_t  cheatFocusShown = -1;            // what the cheatsheet header shows for a running Focus (seconds)

static Btn rowMinus(int y) { Btn b = {250, y, 56, 46}; return b; }
static Btn rowPlus(int y)  { Btn b = {404, y, 56, 46}; return b; }

static void learnEnter(Screen s) {
  screen = s;
  lastActivity = millis();
  tft.setBrightness(cfg.brightness);
}

static void drawTile(const Btn& b, const char* name, const char* sub, uint32_t acc) {
  tft.fillRoundRect(b.x, b.y, b.w, b.h, 12, PANEL);
  tft.fillRoundRect(b.x, b.y, 8, b.h, 4, acc);
  tft.setTextDatum(textdatum_t::middle_left);
  tft.setFont(&fonts::FreeSansBold12pt7b); tft.setTextColor(WHITE);
  tft.drawString(name, b.x + 24, b.y + 21);
  tft.setFont(&fonts::FreeSans9pt7b); tft.setTextColor(GREY);
  tft.drawString(sub, b.x + 24, b.y + 45);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.setFont(&fonts::FreeSansBold12pt7b); tft.setTextColor(acc);
  tft.drawString(">", b.x + b.w - 22, b.y + b.h / 2);
}

// ---------------- the LEARN menu ----------------
void openLearn() {
  if (activeMode == AM_QUIZ) return;                 // a quiz owns the screen
  if (screen == FACE) wsBroadcast("{\"type\":\"settings\",\"open\":true}");   // the app sees the face is hidden
  learnEnter(LEARN);
  drawTitle("LEARN");
  char sub[48];
  snprintf(sub, sizeof(sub), "%d questions - tap the right box", DATA_QUIZ);
  drawTile(L_QUIZ, "Quiz", sub, PALETTE[0]);
  if (activeMode == AM_FOCUS)
    snprintf(sub, sizeof(sub), "Running: %s %u:%02u left", focusSt.phaseBreak ? "break" : "work",
             (unsigned)(focusSt.remain / 60), (unsigned)(focusSt.remain % 60));
  else
    snprintf(sub, sizeof(sub), "Study timer: work, then a short break");
  drawTile(L_FOCUS, "Focus", sub, PALETTE[3]);
  snprintf(sub, sizeof(sub), "%d cards - swipe up, like a feed", DATA_CARDS);
  drawTile(L_CHEAT, "Cheatsheet", sub, PALETTE[1]);
  tft.setFont(&fonts::FreeSansBold12pt7b);
  drawButton(L_BACK, "Back", false);
}

void learnTap(int x, int y) {
  if (hit(L_QUIZ, x, y))       openQuizSetup();
  else if (hit(L_FOCUS, x, y)) openFocusSetup();
  else if (hit(L_CHEAT, x, y)) openCheat();
  else if (hit(L_BACK, x, y))  closeSettings();
}

// ---------------- QUIZ setup: unit + how many questions ----------------
static int quizAvail(uint8_t unit) {
  if (!unit) return DATA_QUIZ;
  int n = 0;
  for (int i = 0; i < DATA_QUIZ; i++) if (QUIZ_BANK[i].u == unit - 1) n++;
  return n;
}
static int quizMax(uint8_t unit) { int a = quizAvail(unit); return a < MAX_QUIZ_QS ? a : MAX_QUIZ_QS; }
static void quizFixCount() {
  int mx = quizMax(qsUnit), mn = mx < 5 ? mx : 5;
  if (qsCount > mx) qsCount = mx;
  if (qsCount < mn) qsCount = mn;
}

static void drawQuizSetup(bool full) {
  if (full) {
    drawTitle("QUIZ");
    tft.setFont(&fonts::FreeSansBold12pt7b);
    drawButton(Q_PREV, "<", false);
    drawButton(Q_NEXT, ">", false);
    tft.setTextDatum(textdatum_t::middle_left); tft.setTextColor(WHITE);
    tft.drawString("Questions", 20, 157);
    drawButton(rowMinus(134), "-", false);
    drawButton(rowPlus(134), "+", false);
    tft.setFont(&fonts::FreeSans9pt7b); tft.setTextColor(GREY); tft.setTextDatum(textdatum_t::middle_center);
    tft.drawString("Tap the box with your answer.", 240, 208);
    tft.drawString("Hold 1.5 s anywhere to stop the quiz.", 240, 232);
    tft.setFont(&fonts::FreeSansBold12pt7b);
    drawButton(S_START, "Start", true);
    drawButton(S_BACK, "Back", false);
  }
  // the unit, between < and >
  tft.fillRoundRect(84, 62, 312, 56, 10, PANEL);
  const char* name = qsUnit ? UNIT_NAMES[qsUnit - 1] : "All units";
  tft.setTextDatum(textdatum_t::middle_center);
  tft.setFont(&fonts::FreeSansBold12pt7b);
  if (tft.textWidth(name) > 296) tft.setFont(&fonts::FreeSansBold9pt7b);
  tft.setTextColor(WHITE);
  tft.drawString(name, 240, 81);
  char b[32];
  if (qsUnit) snprintf(b, sizeof(b), "Unit %u  -  %d questions", qsUnit, quizAvail(qsUnit));
  else        snprintf(b, sizeof(b), "%d units  -  %d questions", DATA_UNITS, DATA_QUIZ);
  tft.setFont(&fonts::FreeSans9pt7b); tft.setTextColor(GREY);
  tft.drawString(b, 240, 104);
  // how many
  tft.fillRect(308, 134, 94, 46, BG);
  snprintf(b, sizeof(b), "%u", qsCount);
  tft.setFont(&fonts::FreeSansBold12pt7b); tft.setTextColor(WHITE);
  tft.drawString(b, 355, 157);
}

void openQuizSetup() {
  prefs.begin("shifra", true);
  qsUnit = prefs.getUChar("qz_u", 0); qsCount = prefs.getUChar("qz_n", 10);
  prefs.end();
  if (qsUnit > DATA_UNITS) qsUnit = 0;
  quizFixCount();
  learnEnter(QUIZ_SETUP);
  drawQuizSetup(true);
}

// copy `count` random questions of the unit from flash into quizSt, answers shuffled, and start
static void quizStartLocal() {
  static uint8_t pool[DATA_QUIZ];
  int n = 0;
  for (int i = 0; i < DATA_QUIZ; i++) if (!qsUnit || QUIZ_BANK[i].u == qsUnit - 1) pool[n++] = (uint8_t)i;
  for (int i = n - 1; i > 0; i--) { int j = esp_random() % (i + 1); uint8_t t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  int count = qsCount < n ? qsCount : n;
  if (count > MAX_QUIZ_QS) count = MAX_QUIZ_QS;
  if (count < 1) return;
  if (activeMode != AM_NONE) fqStopAll(true);
  for (int k = 0; k < count; k++) {
    const BankQ& src = QUIZ_BANK[pool[k]];
    QuizQ& q = quizSt.qs[k];
    memset(&q, 0, sizeof(q));
    snprintf(q.q, sizeof(q.q), "%s", src.q);
    snprintf(q.u, sizeof(q.u), "%s", UNIT_IDS[src.u]);
    uint8_t perm[4] = { 0, 1, 2, 3 };
    for (int i = 3; i > 0; i--) { int j = esp_random() % (i + 1); uint8_t t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    q.nOpts = 4;
    for (int m = 0; m < 4; m++) {
      snprintf(q.opts[m], sizeof(q.opts[m]), "%s", src.o[perm[m]]);
      if (perm[m] == src.a) q.a = m;
    }
  }
  quizSt.expect = quizSt.loaded = (uint8_t)count;
  handleQuizStart();
}

void quizSetupTap(int x, int y) {
  if (hit(Q_PREV, x, y))      { qsUnit = qsUnit ? qsUnit - 1 : DATA_UNITS; quizFixCount(); }
  else if (hit(Q_NEXT, x, y)) { qsUnit = qsUnit < DATA_UNITS ? qsUnit + 1 : 0; quizFixCount(); }
  else if (hit(rowMinus(134), x, y)) { qsCount = qsCount > 5 ? qsCount - 5 : qsCount; quizFixCount(); }
  else if (hit(rowPlus(134), x, y))  { qsCount = qsCount + 5; quizFixCount(); }
  else if (hit(S_BACK, x, y)) { openLearn(); return; }
  else if (hit(S_START, x, y)) {
    prefs.begin("shifra", false);
    prefs.putUChar("qz_u", qsUnit); prefs.putUChar("qz_n", qsCount);
    prefs.end();
    closeSettings();          // back to the face screen (and tell the app)...
    quizStartLocal();         // ...which the quiz screen takes over
    return;
  } else return;
  drawQuizSetup(false);
}

// ---------------- FOCUS setup: work / break minutes, rounds ----------------
static void drawFocusSetup(bool full) {
  const int ys[3] = { 58, 120, 182 };
  if (full) {
    drawTitle("FOCUS");
    const char* names[3] = { "Work", "Break", "Rounds" };
    tft.setFont(&fonts::FreeSansBold12pt7b);
    for (int i = 0; i < 3; i++) {
      tft.setTextDatum(textdatum_t::middle_left); tft.setTextColor(WHITE);
      tft.drawString(names[i], 20, ys[i] + 23);
      drawButton(rowMinus(ys[i]), "-", false);
      drawButton(rowPlus(ys[i]), "+", false);
    }
    tft.setFont(&fonts::FreeSans9pt7b); tft.setTextColor(GREY); tft.setTextDatum(textdatum_t::middle_center);
    tft.drawString("Tap a cheek: pause.  Hold 1.5 s: stop.", 240, 243);
    tft.setFont(&fonts::FreeSansBold12pt7b);
    drawButton(S_START, activeMode == AM_FOCUS ? "Restart" : "Start", true);
    drawButton(S_BACK, "Back", false);
  }
  char b[3][16];
  snprintf(b[0], 16, "%u min", fsWork);
  snprintf(b[1], 16, "%u min", fsBreak);
  snprintf(b[2], 16, "%u", fsRounds);
  tft.setFont(&fonts::FreeSansBold12pt7b); tft.setTextColor(WHITE); tft.setTextDatum(textdatum_t::middle_center);
  for (int i = 0; i < 3; i++) { tft.fillRect(308, ys[i], 94, 46, BG); tft.drawString(b[i], 355, ys[i] + 23); }
}

void openFocusSetup() {
  prefs.begin("shifra", true);
  fsWork   = (uint8_t)(prefs.getULong("fok_w", 1500) / 60);
  fsBreak  = (uint8_t)(prefs.getULong("fok_b", 300) / 60);
  fsRounds = prefs.getUChar("fok_c", 4);
  prefs.end();
  fsWork   = constrain(fsWork, 5, 90);
  fsBreak  = constrain(fsBreak, 1, 30);
  fsRounds = constrain(fsRounds, 1, 8);
  learnEnter(FOCUS_SETUP);
  drawFocusSetup(true);
}

void focusSetupTap(int x, int y) {
  if      (hit(rowMinus(58), x, y))  fsWork   = fsWork > 5 ? fsWork - 5 : 5;
  else if (hit(rowPlus(58), x, y))   fsWork   = fsWork < 90 ? fsWork + 5 : 90;
  else if (hit(rowMinus(120), x, y)) fsBreak  = fsBreak > 1 ? fsBreak - 1 : 1;
  else if (hit(rowPlus(120), x, y))  fsBreak  = fsBreak < 30 ? fsBreak + 1 : 30;
  else if (hit(rowMinus(182), x, y)) fsRounds = fsRounds > 1 ? fsRounds - 1 : 1;
  else if (hit(rowPlus(182), x, y))  fsRounds = fsRounds < 8 ? fsRounds + 1 : 8;
  else if (hit(S_BACK, x, y)) { openLearn(); return; }
  else if (hit(S_START, x, y)) {
    uint32_t longBrk = fsBreak * 3 < 30 ? fsBreak * 3 : 30;
    closeSettings();
    focusStart(fsWork * 60UL, fsBreak * 60UL, longBrk * 60UL, fsRounds);   // also saves them
    return;
  } else return;
  drawFocusSetup(false);
}

// ---------------- CHEATSHEET: one card per screen, swipe like a feed ----------------
//   header  y 0..32   unit (in its colour) / Focus timer if one runs / 12/71 / X
//   title   y 40      12pt bold (9pt bold if too wide)
//   code    box       monospace, 7 lines max, // comments in grey
//   note    under it  up to 3 lines
//   rail    x 474     where you are in the whole sheet
static uint32_t cheatColor(int u) { const uint8_t k[6] = { 0, 1, 2, 3, 5, 7 }; return PALETTE[k[u % 6]]; }   // no red: red means "wrong"

static void cheatHeaderFocus() {
  tft.fillRect(220, 2, 150, 28, BG);
  if (activeMode != AM_FOCUS) { cheatFocusShown = -1; return; }
  char b[24];
  snprintf(b, sizeof(b), "%s %u:%02u%s", focusSt.phaseBreak ? "Break" : "Focus",
           (unsigned)(focusSt.remain / 60), (unsigned)(focusSt.remain % 60), focusSt.paused ? " ||" : "");
  tft.setFont(&fonts::FreeSansBold9pt7b);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.setTextColor(focusSt.phaseBreak ? PALETTE[1] : PALETTE[3]);
  tft.drawString(b, 295, 15);
  cheatFocusShown = (int32_t)focusSt.remain;
}

static void drawCheat() {
  const CheatCard& c = CHEATS[cheatIdx];
  uint32_t acc = cheatColor(c.u);
  tft.fillScreen(BG);
  // header
  char b[40];
  snprintf(b, sizeof(b), "%02u %s", (unsigned)(c.u + 1), UNIT_NAMES[c.u]);
  tft.setFont(&fonts::FreeSansBold9pt7b);
  tft.setTextDatum(textdatum_t::middle_left); tft.setTextColor(acc);
  tft.drawString(b, 12, 15);
  snprintf(b, sizeof(b), "%u/%d", (unsigned)(cheatIdx + 1), DATA_CARDS);
  tft.setFont(&fonts::FreeSans9pt7b);
  tft.setTextDatum(textdatum_t::middle_right); tft.setTextColor(GREY);
  tft.drawString(b, 428, 15);
  tft.fillRoundRect(438, 3, 36, 26, 6, BTN_BG);
  tft.setFont(&fonts::FreeSansBold9pt7b); tft.setTextDatum(textdatum_t::middle_center); tft.setTextColor(WHITE);
  tft.drawString("X", 456, 16);
  cheatHeaderFocus();
  tft.fillRect(0, 32, 480, 2, TRACK);
  tft.fillRect(0, 32, 480 * (cheatIdx + 1) / DATA_CARDS, 2, acc);
  // title
  tft.setFont(&fonts::FreeSansBold12pt7b);
  if (tft.textWidth(c.t) > 456) tft.setFont(&fonts::FreeSansBold9pt7b);
  tft.setTextDatum(textdatum_t::top_left); tft.setTextColor(WHITE);
  tft.drawString(c.t, 12, 44);
  // code
  char lines[7][48]; int n = 0;
  for (const char* p = c.c; *p && n < 7; ) {
    const char* e = strchr(p, '\n'); size_t len = e ? (size_t)(e - p) : strlen(p);
    if (len > 47) len = 47;
    memcpy(lines[n], p, len); lines[n][len] = 0; n++;
    if (!e) break;
    p = e + 1;
  }
  const int lh = 18, boxY = 76, boxH = n * lh + 16;
  tft.fillRoundRect(8, boxY, 462, boxH, 8, 0x141924u);
  tft.fillRect(8, boxY + 6, 3, boxH - 12, acc);
  tft.setFont(&fonts::FreeMonoBold9pt7b); tft.setTextDatum(textdatum_t::top_left);
  for (int i = 0; i < n; i++) {
    int x = 22, y = boxY + 9 + i * lh;
    char* cm = strstr(lines[i], "//");
    if (cm) {
      char keep = *cm; *cm = 0;
      tft.setTextColor(0xE6EDF3u); tft.drawString(lines[i], x, y);
      x += tft.textWidth(lines[i]);
      *cm = keep;
      tft.setTextColor(0x8B949Eu); tft.drawString(cm, x, y);
    } else {
      tft.setTextColor(0xE6EDF3u); tft.drawString(lines[i], x, y);
    }
  }
  // note
  tft.setFont(&fonts::FreeSans9pt7b);
  char nl[3][QZ_BUF]; bool more = false;
  int nn = qzWrap(c.n, 452, nl, 3, &more);
  tft.setTextColor(0xC9D1D9u); tft.setTextDatum(textdatum_t::top_left);
  for (int i = 0; i < nn; i++) tft.drawString(nl[i], 12, boxY + boxH + 10 + i * 20);
  // where we are in the sheet, and how to move
  tft.fillRect(474, 40, 3, 256, TRACK);
  int th = 256 / DATA_CARDS; if (th < 8) th = 8;
  tft.fillRect(474, 40 + (256 - th) * cheatIdx / (DATA_CARDS - 1), 3, th, acc);
  tft.setFont(&fonts::FreeSans9pt7b); tft.setTextColor(0x5C6370u); tft.setTextDatum(textdatum_t::middle_center);
  tft.drawString("swipe up: next   down: back   sideways: unit", 240, 308);
}

void openCheat() {
  prefs.begin("shifra", true);
  cheatIdx = prefs.getUShort("cheat_i", 0);
  prefs.end();
  if (cheatIdx >= DATA_CARDS) cheatIdx = 0;
  learnEnter(CHEAT);
  drawCheat();
}

void cheatSave() {
  prefs.begin("shifra", false);
  prefs.putUShort("cheat_i", cheatIdx);
  prefs.end();
}

static void cheatGo(int idx) {
  cheatIdx = (uint16_t)((idx % DATA_CARDS + DATA_CARDS) % DATA_CARDS);
  drawCheat();
}

static void cheatUnit(int step) {   // first card of the next (+1) / previous (-1) unit that has cards
  int u = CHEATS[cheatIdx].u;
  for (int k = 1; k <= DATA_UNITS; k++) {
    int want = ((u + step * k) % DATA_UNITS + DATA_UNITS) % DATA_UNITS;
    for (int i = 0; i < DATA_CARDS; i++) if (CHEATS[i].u == want) { cheatGo(i); return; }
  }
}

void cheatTap(int x, int y) {
  if (hit(CH_CLOSE, x, y)) { closeSettings(); return; }
  if (y < 40) return;
  if (y >= 160) cheatGo(cheatIdx + 1);   // lower half: next
  else          cheatGo(cheatIdx - 1);   // upper half: back
}

void cheatSwipe(int dx, int dy) {
  if (abs(dy) >= abs(dx)) cheatGo(dy < 0 ? cheatIdx + 1 : cheatIdx - 1);   // up = next, like a feed
  else cheatUnit(dx < 0 ? 1 : -1);                                          // left = next unit
}

void cheatTick(uint32_t now) {
  (void)now;
  if (activeMode == AM_FOCUS ? (int32_t)focusSt.remain != cheatFocusShown : cheatFocusShown != -1) cheatHeaderFocus();
}

// ---------------- swipes ----------------
void onSwipe(int dx, int dy) {
  bool vertical = abs(dy) > abs(dx);
  switch (screen) {
    case FACE:
      if (vertical && dy < -60) openLearn();   // swipe up on the face: the LEARN menu
      break;
    case CHEAT:
      cheatSwipe(dx, dy);
      break;
    case LEARN:
      if (vertical && dy > 60) closeSettings();   // swipe down: back to the face
      break;
    case QUIZ_SETUP: case FOCUS_SETUP:
      if (vertical && dy > 60) openLearn();
      break;
    default:
      break;
  }
}
