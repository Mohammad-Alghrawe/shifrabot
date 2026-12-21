#pragma once
// WebServer for the simulator: routes are stored, nothing listens.
#include <Arduino.h>
#include <functional>
enum HTTPMethod { HTTP_GET, HTTP_POST };
enum HTTPAuthMethod { BASIC_AUTH, DIGEST_AUTH };
enum HTTPUploadStatus { UPLOAD_FILE_START, UPLOAD_FILE_WRITE, UPLOAD_FILE_END, UPLOAD_FILE_ABORTED };
struct HTTPUpload { HTTPUploadStatus status; String filename; size_t totalSize = 0, currentSize = 0; uint8_t buf[2048]; };
struct WebServer {
  WebServer(int) {}
  HTTPUpload up;
  void on(const char*, HTTPMethod, std::function<void()>) {} void on(const char*, HTTPMethod, std::function<void()>, std::function<void()>) {}
  void onNotFound(std::function<void()>) {} void begin() {} void stop() {} void handleClient() {}
  bool authenticate(const char*, const char*) { return false; } void requestAuthentication(HTTPAuthMethod, const char*) {}
  bool hasHeader(const char*) { return false; } void collectHeaders(const char**, size_t) {}
  void send(int, const char*, const String&) {} void sendHeader(const char*, const char*) {}
  HTTPUpload& upload() { return up; } int clientContentLength() const { return 0; }
};
