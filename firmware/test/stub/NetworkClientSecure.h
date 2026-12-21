#pragma once
#include <Arduino.h>
struct NetworkClient { int available() { return 0; } int readBytes(char*, size_t) { return 0; } int readBytes(uint8_t*, size_t) { return 0; } bool connected() { return false; } };
struct NetworkClientSecure : NetworkClient { void useBuiltinCACertBundle() {} void setHandshakeTimeout(int) {} };
