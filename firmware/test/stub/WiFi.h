#pragma once
#include <Arduino.h>
struct IPAddress { String toString() const { return String("0.0.0.0"); } };
enum { WL_CONNECTED = 3 }; enum wifi_mode_t { WIFI_MODE_NULL, WIFI_STA, WIFI_AP, WIFI_AP_STA }; enum { WIFI_AUTH_OPEN = 0 };
struct WiFiT { void mode(wifi_mode_t) {} wifi_mode_t getMode() { return WIFI_STA; } void begin(const char*, const char*) {} int status() { return 0; }
  String SSID() { return String(); } String SSID(int) { return String(); } int RSSI(int) { return 0; } int encryptionType(int) { return 0; }
  int scanNetworks() { return 0; } void scanDelete() {} bool softAP(const char*, const char* = nullptr) { return true; } IPAddress softAPIP() { return IPAddress(); }
  IPAddress localIP() { return IPAddress(); } void disconnect() {} void softAPdisconnect(bool) {} void persistent(bool) {} void setHostname(const char*) {} void setAutoReconnect(bool) {} };
extern WiFiT WiFi;
