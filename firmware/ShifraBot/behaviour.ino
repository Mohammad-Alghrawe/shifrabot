// ShifraBot firmware - what the face does on its own: look around, blink, moods, sleep.
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino.

// =====================================================
//  Local behaviour: only writes the Face struct
// =====================================================
bool isHacker() { return face.mood == HACKER; }

void setMood(Mood m, uint32_t ms) {
  moodUntil = ms ? millis() + ms : 0;
  if (face.mood == m) return;
  face.mood = m;
  sendMoodEvent(m);
}

void setHacker(bool on) {
  if (on == isHacker()) return;
  if (on) { moodUntil = 0; face.mood = HACKER; }
  else    { face.mood = HAPPY; moodUntil = millis() + 1200; }
  sendHackerEvent(on);
  sendMoodEvent(face.mood);
}

void setMessage(const char* s, uint32_t ms) {   // temporary message (local mode only)
  if (remoteMode) return;
  memset(face.message, 0, sizeof(face.message));
  strncpy(face.message, s, sizeof(face.message));
  messageUntil = ms ? millis() + ms : 0;
}

void resetLocalFace() {   // back to the default face
  memset(face.message, 0, sizeof(face.message));
  face.look_x = 0; face.look_y = 0;
  face.eye_open = 100;
  face.eye_color = cfg.colorIdx;
  face.brightness = cfg.brightness;
  face.effect = 0;
  moodUntil = 0; messageUntil = 0;
  winkLeftUntil = winkRightUntil = glitchUntil = deniedUntil = 0;
  blinking = false;
  nextBlink = millis() + 1000;
}

void setRemote(bool on) {
  if (on == remoteMode) return;
  remoteMode = on;
  if (!on) {
    controllerNum = -1;
    resetLocalFace();
    setMood(NEUTRAL, 0);
    lastActivity = millis();
  }
  sendModeEvent();
}

uint32_t blinkInterval() {
  switch (cfg.blinkMode) {
    case 0:  return random(5000, 9000);
    case 2:  return random(900, 2500);
    default: return random(2500, 5500);
  }
}

float blinkOpen(uint32_t now) {
  if (!blinking) return 1.0f;
  const uint32_t D = 160;
  uint32_t t = now - blinkStart;
  if (t >= D) {
    if (doubleBlink) { doubleBlink = false; blinkStart = now; return 1.0f; }
    blinking = false;
    nextBlink = now + blinkInterval();
    return 1.0f;
  }
  float p = (float)t / D;
  return fabsf(1.0f - 2.0f * p);
}

void localBehavior(uint32_t now) {
  if (moodUntil && now > moodUntil) setMood(NEUTRAL, 0);
  if (messageUntil && now > messageUntil) { memset(face.message, 0, sizeof(face.message)); messageUntil = 0; }

  if (!isHacker() && face.mood != SLEEP && (int32_t)(now - lastActivity) > (int32_t)AUTO_SLEEP_MS)
    setMood(SLEEP, 0);

  // look around
  if (face.mood == SLEEP) {
    targetX = 0; targetY = 0;
  } else if (now > nextLook) {
    if (random(100) < 30) { targetX = 0; targetY = 0; }
    else { targetX = random(-35, 36); targetY = random(-15, 16); }
    nextLook = now + (isHacker() ? random(400, 1200) : random(1200, 4000));   // the hacker scans faster
  }
  face.look_x = (int8_t)constrain((int)lroundf(targetX * 100.0f / 35.0f), -100, 100);
  face.look_y = (int8_t)constrain((int)lroundf(targetY * 100.0f / 15.0f), -100, 100);

  // blink
  if (!blinking && face.mood != SLEEP && now > nextBlink) {
    blinking = true;
    blinkStart = now;
    doubleBlink = random(100) < 20;
  }
  float open = blinkOpen(now);
  if (face.mood == SURPRISED) open = 1.0f;
  face.eye_open = (uint8_t)lroundf(open * 100.0f);

  // effects
  uint8_t fx = 0;
  if (now < winkLeftUntil)  fx |= FX_WINK_L;
  if (now < winkRightUntil) fx |= FX_WINK_R;
  if (now < glitchUntil)    fx |= FX_GLITCH;
  if (now < deniedUntil)    fx |= FX_DENIED;
  face.effect = fx;

  face.eye_color  = cfg.colorIdx;
  face.brightness = cfg.brightness;
}
