// LEARN menu on the firmware, driven like a finger would (through the touch screen): swipe up on the face,
// set up and run a quiz, start a Focus session, read the cheatsheet with swipes while Focus keeps counting.
// Also checks, with the robot's real fonts, that every question and every cheatsheet card fits its screen.
// Screenshots of the robot's screen go to test/shots/*.ppm (shots.py turns them into PNG).
#include <iostream>
extern uint32_t fakeNow;
static int fails = 0;
#define CHECK(c, m) do { if (!(c)) { fails++; std::cout << "FAIL " << m << "\n"; } } while (0)

static void tick(uint32_t ms) { for (uint32_t t = 0; t < ms; t += 20) { fakeNow += 20; loop(); } }
static void tap(int x, int y) { stubTouch.down = true; stubTouch.x = x; stubTouch.y = y; tick(80); stubTouch.down = false; tick(80); }
static void swipe(int x0, int y0, int x1, int y1) {
  stubTouch.down = true;
  for (int i = 0; i <= 6; i++) { stubTouch.x = x0 + (x1 - x0) * i / 6; stubTouch.y = y0 + (y1 - y0) * i / 6; tick(40); }
  stubTouch.down = false; tick(80);
}
static void shot(const char* name) { char p[96]; snprintf(p, sizeof(p), "shots/%s.ppm", name); tft.savePPM(p); }
static int centerOf(const Btn& b, bool y) { return y ? b.y + b.h / 2 : b.x + b.w / 2; }
static void tapBtn(const Btn& b) { tap(centerOf(b, false), centerOf(b, true)); }

// does s fit the box with one of the fonts, without being cut? (same rule as qzText)
static bool fits(const char* s, int w, int h, const QzFont* fonts) {
  char lines[5][QZ_BUF]; bool more = false;
  for (int k = 0; k < 3; k++) {
    tft.setFont(fonts[k].f);
    int maxL = min(fonts[k].maxLines, h / fonts[k].lh);
    qzWrap(s, w, lines, maxL, &more);
    if (!more) return true;
  }
  return false;
}

int main() {
  setup();
  tick(500);

  // ---- every question of the robot's bank fits the quiz screen, nothing cut
  int qBad = 0, oBad = 0;
  for (int i = 0; i < DATA_QUIZ; i++) {
    if (!fits(QUIZ_BANK[i].q, 456, 86, QZ_QFONTS)) { qBad++; std::cout << "  question cut: " << QUIZ_BANK[i].q << "\n"; }
    for (int k = 0; k < 4; k++) if (!fits(QUIZ_BANK[i].o[k], QZ_BW - 52, QZ_BH[0] - 12, QZ_OFONTS)) { oBad++; std::cout << "  answer cut: " << QUIZ_BANK[i].o[k] << "\n"; }
  }
  CHECK(qBad == 0 && oBad == 0, qBad << " questions and " << oBad << " answers do not fit the quiz screen");

  // ---- every cheatsheet card fits: title on one line, code inside the box, note in 3 lines above the footer
  int cBad = 0;
  for (int i = 0; i < DATA_CARDS; i++) {
    const CheatCard& c = CHEATS[i];
    tft.setFont(&fonts::FreeSansBold9pt7b);
    bool titleOk = tft.textWidth(c.t) <= 456;
    int n = 1; for (const char* p = c.c; *p; p++) if (*p == '\n') n++;
    tft.setFont(&fonts::FreeMonoBold9pt7b);
    int widest = 0; char line[64]; const char* p = c.c;
    while (*p) { int len = 0; while (p[len] && p[len] != '\n') len++; snprintf(line, sizeof(line), "%.*s", len, p);
      int w = tft.textWidth(line); if (w > widest) widest = w; p += len; if (*p) p++; }
    tft.setFont(&fonts::FreeSans9pt7b);
    char nl[3][QZ_BUF]; bool more = false; int nn = qzWrap(c.n, 452, nl, 3, &more);
    int bottom = 76 + n * 18 + 16 + 10 + nn * 20;
    bool ok = titleOk && n <= 7 && widest <= 462 - 14 - 8 && !more && bottom <= 298;
    if (!ok) { cBad++; std::cout << "  card " << i << " '" << c.t << "': title " << titleOk << " lines " << n << " widest " << widest
                                 << " note cut " << more << " bottom " << bottom << "\n"; }
  }
  CHECK(cBad == 0, cBad << " cheatsheet cards do not fit");
  // the unit name in the card header must end before the Focus timer (x 220)
  for (int u = 0; u < DATA_UNITS; u++) {
    char hb[48]; snprintf(hb, sizeof(hb), "%02d %s", u + 1, UNIT_NAMES[u]);
    tft.setFont(&fonts::FreeSansBold9pt7b);
    CHECK(12 + tft.textWidth(hb) <= 218, "unit name too long for the cheatsheet header: " << hb << " (" << tft.textWidth(hb) << " px)");
  }

  // ---- swipe up on the face opens LEARN
  CHECK(screen == FACE, "starts on the face");
  shot("200_face");
  swipe(240, 260, 240, 80);
  CHECK(screen == LEARN, "swipe up on the face should open LEARN, screen=" << screen);
  shot("201_learn");
  swipe(240, 80, 240, 260);
  CHECK(screen == FACE, "swipe down closes LEARN");

  // ---- Settings -> Learn works too
  openSettings(); tick(100);
  shot("202_settings");
  tapBtn(B_LEARN);
  CHECK(screen == LEARN, "Settings -> Learn");

  // ---- QUIZ setup: pick the Pointers unit, 5 questions, start
  tapBtn(L_QUIZ);
  CHECK(screen == QUIZ_SETUP, "Quiz tile opens the setup");
  shot("203_quiz_setup_all");
  int ptr = -1; for (int u = 0; u < DATA_UNITS; u++) if (!strcmp(UNIT_IDS[u], "pointers")) ptr = u;
  for (int guard = 0; qsUnit != ptr + 1 && guard < 30; guard++) tapBtn(Q_NEXT);
  CHECK(qsCount == 5, "Pointers has 5 questions, so the count is capped at 5, got " << (int)qsCount);
  tapBtn(rowPlus(134));
  CHECK(qsCount == 5, "+ cannot go past the unit's questions");
  shot("204_quiz_setup_pointers");
  tapBtn(S_START);
  CHECK(screen == FACE && activeMode == AM_QUIZ, "Start runs the quiz on the face screen");
  CHECK(quizSt.n == 5, "5 questions loaded, got " << (int)quizSt.n);
  bool allPtr = true, shuffled = false;
  for (int i = 0; i < quizSt.n; i++) { if (strcmp(quizSt.qs[i].u, "pointers")) allPtr = false; if (quizSt.qs[i].a != 0) shuffled = true; }
  CHECK(allPtr, "every question is from the chosen unit");
  CHECK(shuffled, "answers are shuffled (the right one is not always A)");
  tick(1200); shot("205_quiz_intro");
  tick(1000);
  CHECK(quizSt.phase == 1, "question shown after the intro");
  shot("206_quiz_question");
  // answer: right, wrong, right, right, wrong — through the touch screen
  const int BX[2] = { 120, 360 }, BY[2] = { 170, 270 };
  int want = 0;
  for (int i = 0; i < quizSt.n; i++) {
    bool right = (i != 1 && i != 4);
    int a = quizSt.qs[i].a, pick = right ? a : (a + 1) % 4;
    if (right) want++;
    tap(BX[pick % 2], BY[pick / 2]);
    CHECK(quizSt.phase == 2, "tap answers question " << i);
    if (i == 0) shot("207_quiz_reveal");
    tick(1200);
    CHECK(quizSt.phase == 3, "face reacts after question " << i);
    if (i == 0) shot("208_quiz_face_right");
    if (i == 1) { tick(200); shot("209_quiz_face_wrong"); }
    tick(3600);
  }
  CHECK(quizSt.score == want, "score " << (int)quizSt.score << " want " << want);
  CHECK(quizSt.phase == 4, "final face");
  tick(500); shot("210_quiz_final");
  tick(7000);
  CHECK(activeMode == AM_NONE, "the quiz ends by itself");

  // ---- FOCUS setup: 30 min work, 5 min break, 2 rounds
  swipe(240, 260, 240, 80);
  tapBtn(L_FOCUS);
  CHECK(screen == FOCUS_SETUP, "Focus tile opens the setup");
  tapBtn(rowPlus(58));                               // 25 -> 30
  for (int i = 0; i < 2; i++) tapBtn(rowMinus(182)); // 4 -> 2 rounds
  shot("211_focus_setup");
  CHECK(fsWork == 30 && fsBreak == 5 && fsRounds == 2, "focus setup values " << (int)fsWork << "/" << (int)fsBreak << "/" << (int)fsRounds);
  tapBtn(S_START);
  CHECK(screen == FACE && activeMode == AM_FOCUS, "Start runs Focus");
  CHECK(focusSt.workSec == 1800 && focusSt.brkSec == 300 && focusSt.cycles == 2, "focus values reach the timer");
  tick(5000);
  shot("212_focus_face");

  // ---- the cheatsheet, while Focus runs
  swipe(240, 260, 240, 80);
  CHECK(screen == LEARN, "LEARN opens during Focus");
  shot("213_learn_focus_running");
  tapBtn(L_CHEAT);
  CHECK(screen == CHEAT && cheatIdx == 0, "cheatsheet opens on the first card");
  shot("214_cheat_first");
  uint32_t r0 = focusSt.remain;
  tick(3000);
  CHECK(focusSt.remain + 3 == r0 || focusSt.remain + 2 == r0, "Focus keeps counting in the cheatsheet: " << r0 << " -> " << focusSt.remain);
  CHECK(cheatFocusShown == (int32_t)focusSt.remain, "the header shows the running timer");
  swipe(240, 250, 240, 90);   CHECK(cheatIdx == 1, "swipe up: next card");
  swipe(240, 250, 240, 90);   CHECK(cheatIdx == 2, "swipe up again");
  swipe(240, 90, 240, 250);   CHECK(cheatIdx == 1, "swipe down: back");
  swipe(400, 160, 80, 170);   CHECK(CHEATS[cheatIdx].u == 1 && (cheatIdx == 0 || CHEATS[cheatIdx - 1].u == 0), "swipe left: first card of the next unit");
  swipe(80, 160, 400, 170);   CHECK(cheatIdx == 0, "swipe right: back to the first unit");
  swipe(240, 90, 240, 250);   CHECK(cheatIdx == DATA_CARDS - 1, "down on the first card wraps to the last");
  shot("215_cheat_last");
  swipe(240, 250, 240, 90);   CHECK(cheatIdx == 0, "up on the last card wraps to the first");
  {   // the panel misses readings while the finger moves: still ONE swipe, not a tap + another swipe
    stubTouch.down = true;
    for (int i = 0; i <= 6; i++) {
      stubTouch.x = 240; stubTouch.y = 250 - i * 27;
      if (i == 2 || i == 4) { stubTouch.down = false; tick(20); stubTouch.down = true; }   // one missed reading
      tick(40);
    }
    stubTouch.down = false; tick(100);
    CHECK(cheatIdx == 1, "a swipe with dropped readings moves one card, got " << cheatIdx);
    CHECK(screen == CHEAT, "and stays in the cheatsheet");
    cheatGo(0);
  }
  {   // the regression of 0.13.0: a screen opened by a tap must not close by itself right away
    tapBtn(CH_CLOSE); swipe(240, 260, 240, 80); tapBtn(L_CHEAT); tick(3000);
    CHECK(screen == CHEAT, "the cheatsheet stays open after it is opened");
  }
  tap(240, 250);              CHECK(cheatIdx == 1, "tap on the lower half: next");
  tap(240, 100);              CHECK(cheatIdx == 0, "tap on the upper half: back");
  // a few cards worth seeing
  int want1 = -1, want2 = -1, want3 = -1;
  for (int i = 0; i < DATA_CARDS; i++) {
    if (!strcmp(CHEATS[i].t, "Flags: set, test, clear")) want1 = i;
    if (!strcmp(CHEATS[i].t, "struct Face (23 bytes at 0x1000)")) want2 = i;
    if (!strcmp(CHEATS[i].t, "A Makefile")) want3 = i;
  }
  cheatGo(want1); shot("216_cheat_bits");
  cheatGo(want2); shot("217_cheat_face");
  cheatGo(want3); shot("218_cheat_make");
  // every card draws without trouble (and is worth a look)
  for (int i = 0; i < DATA_CARDS; i++) { cheatGo(i); char nm[32]; snprintf(nm, sizeof(nm), "cards/%02d", i); shot(nm); }
  cheatGo(5);
  tapBtn(CH_CLOSE);
  CHECK(screen == FACE, "X closes the cheatsheet");
  CHECK(activeMode == AM_FOCUS, "Focus still runs after the cheatsheet");
  swipe(240, 260, 240, 80); tapBtn(L_CHEAT);
  CHECK(cheatIdx == 5, "the cheatsheet opens where you left it, got " << cheatIdx);
  tapBtn(CH_CLOSE);

  // ---- a quiz is not interrupted by swipes
  qsUnit = 0; qsCount = 5;
  swipe(240, 260, 240, 80); tapBtn(L_QUIZ); tapBtn(S_START);
  CHECK(activeMode == AM_QUIZ && quizSt.n == 5, "quiz from all units replaces Focus");
  tick(2200);
  swipe(240, 260, 240, 80);
  CHECK(screen == FACE && activeMode == AM_QUIZ, "swipe up during a quiz does nothing");
  stubTouch.down = true; stubTouch.x = 240; stubTouch.y = 60; tick(1700); stubTouch.down = false; tick(100);
  CHECK(activeMode == AM_NONE, "hold 1.5 s stops the quiz");

  // ---- menus go back to the face by themselves
  swipe(240, 260, 240, 80);
  CHECK(screen == LEARN, "LEARN again");
  tick(91000);
  CHECK(screen == FACE, "LEARN closes after 90 s without touch");

  std::cout << (fails ? "FAILED " : "all good ") << fails << "\n";
  return fails ? 1 : 0;
}
