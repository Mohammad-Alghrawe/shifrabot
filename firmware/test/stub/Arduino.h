#pragma once
#include <cstdint>
#include <cstddef>
#include <cstring>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <string>
#include <algorithm>
using std::min; using std::max;
class String {
 public:
  std::string s;
  String() {} String(const char* c) : s(c ? c : "") {} String(const std::string& x) : s(x) {}
  String(int v) : s(std::to_string(v)) {}
  const char* c_str() const { return s.c_str(); }
  unsigned length() const { return s.size(); }
  String substring(unsigned a) const { return String(s.substr(a)); }
  void remove(unsigned a) { s.erase(a); }
  String& operator+=(const String& o) { s += o.s; return *this; }
  String& operator+=(char c) { s += c; return *this; }
  bool operator==(const String& o) const { return s == o.s; }
  bool operator!=(const String& o) const { return s != o.s; }
};
inline String operator+(const String& a, const String& b) { return String(a.s + b.s); }
inline String operator+(const String& a, const char* b) { return String(a.s + b); }
inline String operator+(const char* a, const String& b) { return String(std::string(a) + b.s); }
struct SerialT { void begin(int) {} void printf(const char*, ...) {} void println(const char*) {} };
extern SerialT Serial;
uint32_t millis(); void delay(uint32_t);
long random(long); long random(long, long); void randomSeed(uint32_t); uint32_t esp_random();
template<class T, class A, class B> T constrain(T v, A a, B b) { return v < a ? a : v > b ? b : v; }
struct EspT { uint64_t getEfuseMac() { return 0; } }; extern EspT ESP;
