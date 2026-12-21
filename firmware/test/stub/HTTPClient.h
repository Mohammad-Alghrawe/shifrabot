#pragma once
// HTTPClient for the simulator: there is no internet, every request fails like a robot without one.
#include <NetworkClientSecure.h>
enum followRedirects_t { HTTPC_DISABLE_FOLLOW_REDIRECTS, HTTPC_STRICT_FOLLOW_REDIRECTS, HTTPC_FORCE_FOLLOW_REDIRECTS };
struct HTTPClient { NetworkClient c;
  void setFollowRedirects(followRedirects_t) {} void setRedirectLimit(int) {} void setTimeout(int) {} void setUserAgent(const String&) {}
  bool begin(NetworkClient&, const String&) { return false; } int GET() { return -1; } int getSize() { return -1; }
  NetworkClient* getStreamPtr() { return &c; } void end() {} };
