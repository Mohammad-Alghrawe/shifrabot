#pragma once
// ArduinoOTA for the simulator: records the callbacks so a test can play an upload from the Arduino IDE.
#include <Arduino.h>
#include <functional>
typedef enum { OTA_AUTH_ERROR, OTA_BEGIN_ERROR, OTA_CONNECT_ERROR, OTA_RECEIVE_ERROR, OTA_END_ERROR } ota_error_t;
struct ArduinoOTAClass {
  std::function<void()> start, finish; std::function<void(unsigned, unsigned)> progress; std::function<void(ota_error_t)> error;
  std::string password; bool running = false;
  ArduinoOTAClass& setHostname(const char*) { return *this; } ArduinoOTAClass& setPort(int) { return *this; }
  ArduinoOTAClass& setPassword(const char* p) { password = p; return *this; } ArduinoOTAClass& setMdnsEnabled(bool) { return *this; }
  ArduinoOTAClass& onStart(std::function<void()> f) { start = f; return *this; } ArduinoOTAClass& onEnd(std::function<void()> f) { finish = f; return *this; }
  ArduinoOTAClass& onProgress(std::function<void(unsigned, unsigned)> f) { progress = f; return *this; }
  ArduinoOTAClass& onError(std::function<void(ota_error_t)> f) { error = f; return *this; }
  void begin() { running = true; } void handle() {}
  void end() { running = false; }
};
extern ArduinoOTAClass ArduinoOTA;
