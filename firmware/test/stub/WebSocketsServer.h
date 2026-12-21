#pragma once
#include <Arduino.h>
enum WStype_t { WStype_ERROR, WStype_DISCONNECTED, WStype_CONNECTED, WStype_TEXT, WStype_BIN };
struct WebSocketsServer { WebSocketsServer(int) {} void begin() {} void onEvent(void (*)(uint8_t, WStype_t, uint8_t*, size_t)) {}
  void enableHeartbeat(int, int, int) {} void loop() {} void broadcastTXT(const char*) {} void sendTXT(uint8_t, const char*) {} void sendBIN(uint8_t, const uint8_t*, size_t) {} void disconnect() {} };
