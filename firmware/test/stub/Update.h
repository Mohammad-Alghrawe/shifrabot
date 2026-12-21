#pragma once
#include <Arduino.h>
#define UPDATE_SIZE_UNKNOWN 0xFFFFFFFF
#define U_FLASH 0
struct UpdateClass { bool run = false; size_t written = 0;
  bool begin(size_t, int = U_FLASH) { run = true; written = 0; return true; } size_t write(const uint8_t*, size_t n) { written += n; return n; }
  bool end(bool) { run = false; return written > 0; } void abort() { run = false; } bool isRunning() { return run; } };
extern UpdateClass Update;
