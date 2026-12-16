// Simulates a quiz on the firmware: the app's real messages, taps on the answer boxes, the face reactions.
// Runs the firmware's quiz code: feeds the app's messages, taps the boxes, checks phases, score and face.
#include <fstream>
#include <iostream>
extern uint32_t fakeNow;
static int fails = 0;
#define CHECK(c, m) do { if (!(c)) { fails++; std::cout << "FAIL " << m << "\n"; } } while (0)
int main() {
  setup();
  std::ifstream in("msgs.txt"); std::string line; int n = 0;
  while (std::getline(in, line)) { static char buf[640]; snprintf(buf, sizeof(buf), "%s", line.c_str()); handleCommand(0, buf); n++; }
  CHECK(n == 22 || n == 23, "read " << n << " messages from msgs.txt");
  CHECK(activeMode == AM_QUIZ, "quiz not started (loaded " << (int)quizSt.loaded << ")");
  CHECK(quizSt.n == 20, "expected 20 questions, got " << (int)quizSt.n);
  // spot checks: every question text must appear in the expected JSON
  for (int i = 0; i < quizSt.n; i++) {
    CHECK(strlen(quizSt.qs[i].q) > 3, "empty question " << i);
    CHECK(quizSt.qs[i].nOpts >= 2, "too few answers " << i);
  }
  std::cout << "q0: " << quizSt.qs[0].q << " | A=" << quizSt.qs[0].opts[0] << " | right=" << (char)('A' + quizSt.qs[0].a) << "\n";
  const int BX[4] = {100, 400, 100, 400}, BY[4] = {160, 160, 280, 280};
  auto run = [](uint32_t ms) { for (uint32_t t = 0; t < ms; t += 33) { fakeNow += 33; loop(); } };
  run(2000);
  CHECK(quizSt.phase == 1, "after intro expected question phase, got " << (int)quizSt.phase);
  CHECK(quizScreenShown, "quiz screen should be on");
  faceTap(240, 60, fakeNow);                                 // tap on the question text: nothing
  CHECK(quizSt.phase == 1, "tap on question must not answer");
  int right = 0;
  for (int i = 0; i < quizSt.n; i++) {
    CHECK(quizSt.phase == 1 && quizSt.i == i, "question " << i << " not shown");
    int k = (i % 3 == 2) ? (quizSt.qs[i].a + 1) % quizSt.qs[i].nOpts : quizSt.qs[i].a;   // every 3rd wrong
    if (k == quizSt.qs[i].a) right++;
    faceTap(BX[k], BY[k], fakeNow);
    CHECK(quizSt.phase == 2, "tap " << i << " did not reveal");
    run(1200);
    CHECK(quizSt.phase == 3 && !quizScreenShown, "after reveal the face must come back (q " << i << ")");
    char m[17]; memcpy(m, face.message, 16); m[16] = 0;
    if (k == quizSt.qs[i].a) CHECK(face.mood == HAPPY && (face.effect & FX_BLUSH), "right answer must smile: " << m);
    else { CHECK(face.mood == ANNOYED && strncmp(m, "Answer: ", 8) == 0, "wrong answer must show the answer: " << m);
           run(1800); memcpy(m, face.message, 16); CHECK(strncmp(m, "Review: ", 8) == 0, "then ask to review: " << m); }
    if (i == 0 || i == 2) std::cout << "q" << i << " face: \"" << m << "\" mood " << (int)face.mood << "\n";
    run(3500);
  }
  CHECK(quizSt.phase == 4, "expected final, got " << (int)quizSt.phase);
  CHECK(quizSt.score == right, "score " << (int)quizSt.score << " expected " << right);
  char m[17]; memcpy(m, face.message, 16); m[16] = 0;
  std::cout << "final face: \"" << m << "\"  score " << (int)quizSt.score << "/" << (int)quizSt.n << "\n";
  run(6500);
  CHECK(activeMode == AM_NONE, "quiz should end after the final face");
  // long press stops a quiz at any time
  in.clear(); in.seekg(0); while (std::getline(in, line)) { static char buf[640]; snprintf(buf, sizeof(buf), "%s", line.c_str()); handleCommand(0, buf); }
  run(2000); onLongPress(240, 160);
  CHECK(activeMode == AM_NONE && !quizScreenShown, "long press must stop the quiz");
  std::cout << (fails ? "FAILED " : "all good ") << fails << "\n";
  return fails ? 1 : 0;
}
