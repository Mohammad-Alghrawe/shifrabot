#pragma once
struct MDNST { bool begin(const char*) { return true; } void end() {} void addService(const char*, const char*, int) {}
  void enableArduino(int, bool) {} void disableArduino() {} }; extern MDNST MDNS;
