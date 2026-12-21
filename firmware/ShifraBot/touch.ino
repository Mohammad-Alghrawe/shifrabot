// ShifraBot firmware - touch zones, taps, swipes, long press and the secret code.
// Part of the ShifraBot sketch: shared types and state are in ShifraBot.ino.

// =====================================================
//  Touch
// =====================================================
Zone touchZone(int x, int y) {
  if (y > 195 && x < 130) return Z_CHEEK_L;
  if (y > 195 && x > 350) return Z_CHEEK_R;
  if (y > 30 && y < 190) {
    if (abs(x - 130) < 80) return Z_EYE_L;
    if (abs(x - 350) < 80) return Z_EYE_R;
  }
  return Z_FACE;
}

// true when the secret code left-right-left-right is complete
bool pushSecretTap(int eye, uint32_t now) {
  for (int i = 0; i < 3; i++) { seqTaps[i] = seqTaps[i + 1]; seqTime[i] = seqTime[i + 1]; }
  seqTaps[3] = eye; seqTime[3] = now;
  if (seqTaps[0] == 1 && seqTaps[1] == 2 && seqTaps[2] == 1 && seqTaps[3] == 2 &&
      now - seqTime[0] < 3000) {
    memset(seqTaps, 0, sizeof(seqTaps));
    wsBroadcast("{\"type\":\"secret\",\"code\":\"LRLR\"}");
    return true;
  }
  return false;
}

void faceTap(int x, int y, uint32_t now) {
  Zone z = touchZone(x, y);
  sendTouchEvent("tap", z, x, y);
  // Focus/Quiz modes consume touches first.
  if (activeMode == AM_QUIZ) {   // the quiz screen owns every tap: tap a box = answer
    if (quizSt.phase == 1) { int pick = quizPickAt(x, y); if (pick >= 0) quizAnswer((uint8_t)pick); }
    return;
  }
  if (activeMode == AM_FOCUS) {
    // short tap on cheek -> pause / resume ; triple cheek tap still opens settings
    if (z == Z_CHEEK_L || z == Z_CHEEK_R) {
      cheekTaps = (now - lastCheekTap < 700) ? cheekTaps + 1 : 1;
      lastCheekTap = now;
      if (cheekTaps >= 3) { cheekTaps = 0; openSettings(); return; }
      focusSt.paused = !focusSt.paused;
      focusBroadcast();
      return;
    }
  }
  bool cheek = (z == Z_CHEEK_L || z == Z_CHEEK_R);
  int  eye   = (z == Z_EYE_L) ? 1 : (z == Z_EYE_R) ? 2 : 0;

  if (remoteMode) {   // the app owns the face: only send events (Settings still opens)
    if (cheek) {
      cheekTaps = (now - lastCheekTap < 700) ? cheekTaps + 1 : 1;
      lastCheekTap = now;
      if (cheekTaps >= 3) { cheekTaps = 0; openSettings(); }
    }
    if (eye) pushSecretTap(eye, now);
    return;
  }

  if (face.mood == SLEEP) { setMood(SURPRISED, 900); return; }   // wake up

  // cheek: 3 quick taps = Settings
  if (cheek) {
    cheekTaps = (now - lastCheekTap < 700) ? cheekTaps + 1 : 1;
    lastCheekTap = now;
    if (cheekTaps >= 3) { cheekTaps = 0; openSettings(); return; }
    if (!isHacker()) setMood(HAPPY, 1500);   // ticklish
    targetX = (x < 240) ? -30 : 30;
    targetY = 12;
    nextLook = now + 1500;
    return;
  }

  // eyes: blink and get annoyed; also the secret code for the hacker look
  if (eye) {
    if (pushSecretTap(eye, now)) { setHacker(!isHacker()); return; }
    if (eye == 1) winkLeftUntil = now + 500;
    else          winkRightUntil = now + 500;
    if (isHacker()) { glitchUntil = now + 600; deniedUntil = now + 1200; }
    else setMood(ANNOYED, 1500);
    return;
  }

  // anywhere else: surprised, looks at the spot
  if (!isHacker()) setMood(SURPRISED, 800);
  targetX = (x - 240) / 240.0f * 35;
  targetY = (y - 160) / 160.0f * 15;
  nextLook = now + 2000;
}

void onLongPress(int x, int y) {   // long press: sleep / wake, or leave Focus, Quiz or the hacker look
  sendTouchEvent("long", touchZone(x, y), x, y);
  if (activeMode != AM_NONE) { fqStopAll(false); return; }
  if (remoteMode) return;
  if (isHacker()) { setHacker(false); return; }
  if (face.mood == SLEEP) setMood(SURPRISED, 900);
  else setMood(SLEEP, 0);
}

void handleTouch(uint32_t now) {
  int32_t x, y;
  bool t = tft.getTouch(&x, &y);
  if (t) {
    if (!wasTouched) {
      wasTouched = true; longFired = false;
      pressStart = now; pressX = x; pressY = y;
    }
    curX = x; curY = y;
    lastTouchMs = now;
    lastActivity = now;
    if (!longFired && screen == FACE && now - pressStart > 1500) {
      longFired = true;
      onLongPress(pressX, pressY);
    }
  } else if (wasTouched && now - lastTouchMs >= TOUCH_RELEASE_MS) {
    // lifted. (A single missing reading while the finger moves is not a release: the touch panel drops some
    // readings during a swipe, and each drop used to split one swipe into a tap + a second swipe.)
    wasTouched = false;
    uint32_t held = lastTouchMs - pressStart;
    int dx = curX - pressX, dy = curY - pressY;
    bool moved = abs(dx) > 50 || abs(dy) > 50;
    if (!longFired && moved && held < 1200) {
      onSwipe(dx, dy);
    } else if (!longFired && !moved && held < 500) {
      switch (screen) {
        case FACE:      faceTap(pressX, pressY, now); break;
        case SETTINGS:  settingsTap(pressX, pressY); break;
        case WIFI_INFO: wifiInfoTap(pressX, pressY); break;
        case WIFI_LIST: wifiListTap(pressX, pressY); break;
        case KEYBOARD:  keyboardTap(pressX, pressY); break;
        case LEARN:       learnTap(pressX, pressY); break;
        case QUIZ_SETUP:  quizSetupTap(pressX, pressY); break;
        case FOCUS_SETUP: focusSetupTap(pressX, pressY); break;
        case CHEAT:       cheatTap(pressX, pressY); break;
        case UPDATE: case UPDATE_ASK: otaTap(pressX, pressY); break;
      }
    }
  }
}

void showSplash() {
  uint32_t col = PALETTE[cfg.colorIdx];
  tft.fillScreen(BG);
  tft.setTextDatum(textdatum_t::middle_center);
  tft.setFont(&fonts::FreeSansBold24pt7b);
  tft.setTextColor(col);
  tft.drawString("ShifraBot", 240, 140);
  tft.setFont(&fonts::FreeSans9pt7b);
  tft.setTextColor(GREY);
  tft.drawString("by Mohammad Alghrawe", 240, 195);
  tft.setFont(&fonts::FreeSans9pt7b);
  tft.setTextColor(col);
  tft.drawString("v" FW_VERSION, 240, 218);
  delay(1800);
  tft.fillScreen(BG);
}
