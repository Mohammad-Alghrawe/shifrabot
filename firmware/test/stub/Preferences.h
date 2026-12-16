#pragma once
// In-memory Preferences: values survive inside one test run, so the test can check what the firmware saves.
#include <Arduino.h>
#include <map>
#include <string>
struct Preferences {
  static std::map<std::string, long>& nums() { static std::map<std::string, long> m; return m; }
  static std::map<std::string, std::string>& strs() { static std::map<std::string, std::string> m; return m; }
  long get(const char* k, long d) { auto it = nums().find(k); return it == nums().end() ? d : it->second; }
  bool begin(const char*, bool) { extern uint32_t fakeNow; fakeNow += 3; return true; }   // NVS takes a few ms
  void end() {}
  int getInt(const char* k, int d) { return (int)get(k, d); }            void putInt(const char* k, int v) { nums()[k] = v; }
  uint8_t getUChar(const char* k, uint8_t d) { return (uint8_t)get(k, d); }  void putUChar(const char* k, uint8_t v) { nums()[k] = v; }
  uint16_t getUShort(const char* k, uint16_t d) { return (uint16_t)get(k, d); } void putUShort(const char* k, uint16_t v) { nums()[k] = v; }
  uint32_t getULong(const char* k, uint32_t d) { return (uint32_t)get(k, d); } void putULong(const char* k, uint32_t v) { nums()[k] = (long)v; }
  String getString(const char* k, const char* d) { auto it = strs().find(k); return String(it == strs().end() ? std::string(d) : it->second); }
  void putString(const char* k, const String& v) { strs()[k] = v.s; }
  void remove(const char* k) { nums().erase(k); strs().erase(k); }
};
