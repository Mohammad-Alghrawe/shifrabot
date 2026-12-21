// ShifraBot firmware - checks a signed update manifest (online updates from GitHub Releases).
// Plain C++ + mbedTLS, no Arduino calls, so firmware/test/fw_verify_test.cpp runs the same code on a PC.
//
// The manifest is a small JSON file next to the firmware in a GitHub Release:
//   {"format":1,"board":"wt32-sc01","version":"1.2.0","file":"shifrabot-fw-wt32-sc01-1.2.0.bin",
//    "size":1234567,"sha256":"<64 hex>","notes":"Short text","sig":"<base64 DER ECDSA P-256>"}
// The signature covers every field except sig, as this exact text (one field per line):
//   shifrabot-fw/1\n<board>\n<version>\n<file>\n<size>\n<sha256>\n<notes>\n
// tools/fw-release.js builds the same text and signs it with the maker's private key (kept offline).
// Each field has a strict alphabet, so no value can contain a newline or a quote and the text is unambiguous.
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <string.h>
#include <stdio.h>
#include <stdlib.h>
#include "mbedtls/version.h"
#include "mbedtls/pk.h"
#if MBEDTLS_VERSION_MAJOR >= 4
#include "psa/crypto.h"                     // mbedTLS 4 (ESP32 boards 4.x): hashing only through PSA
typedef psa_hash_operation_t fw_sha_ctx;
#else
#include "mbedtls/sha256.h"                 // mbedTLS 2.x (PC test) and 3.x (ESP32 boards 3.x)
typedef mbedtls_sha256_context fw_sha_ctx;
#endif

struct FwManifest {
  char     board[24];
  char     version[16];
  char     file[64];
  uint32_t size;
  char     sha256[65];
  char     notes[64];
  uint8_t  sig[80];
  size_t   sigLen;
};

enum FwCheck { FW_OK = 0, FW_BAD_JSON, FW_BAD_FIELD, FW_BAD_SIG, FW_NO_KEY, FW_WRONG_BOARD, FW_NOT_NEWER, FW_TOO_BIG };

static const char* fwCheckText(FwCheck c) {
  switch (c) {
    case FW_OK:          return "ok";
    case FW_BAD_JSON:    return "Damaged update file";
    case FW_BAD_FIELD:   return "Damaged update file";
    case FW_BAD_SIG:     return "Signature does not match";
    case FW_NO_KEY:      return "No update key in this firmware";
    case FW_WRONG_BOARD: return "Made for another board";
    case FW_NOT_NEWER:   return "Up to date";
    case FW_TOO_BIG:     return "Too big for this robot";
  }
  return "?";
}

// ---------------- SHA-256 on mbedTLS 2.x / 3.x / 4.x (0 = ok) ----------------
static int fwSha256Start(fw_sha_ctx* c) {
#if MBEDTLS_VERSION_MAJOR >= 4
  if (psa_crypto_init() != PSA_SUCCESS) return -1;
  *c = psa_hash_operation_init();
  return psa_hash_setup(c, PSA_ALG_SHA_256) == PSA_SUCCESS ? 0 : -1;
#elif MBEDTLS_VERSION_MAJOR >= 3
  mbedtls_sha256_init(c);
  return mbedtls_sha256_starts(c, 0);
#else
  mbedtls_sha256_init(c);
  return mbedtls_sha256_starts_ret(c, 0);
#endif
}
static int fwSha256Update(fw_sha_ctx* c, const uint8_t* d, size_t n) {
#if MBEDTLS_VERSION_MAJOR >= 4
  return psa_hash_update(c, d, n) == PSA_SUCCESS ? 0 : -1;
#elif MBEDTLS_VERSION_MAJOR >= 3
  return mbedtls_sha256_update(c, d, n);
#else
  return mbedtls_sha256_update_ret(c, d, n);
#endif
}
static int fwSha256Finish(fw_sha_ctx* c, uint8_t out[32]) {
#if MBEDTLS_VERSION_MAJOR >= 4
  size_t len = 0;
  int r = (psa_hash_finish(c, out, 32, &len) == PSA_SUCCESS && len == 32) ? 0 : -1;
  if (r) psa_hash_abort(c);
  return r;
#else
#if MBEDTLS_VERSION_MAJOR >= 3
  int r = mbedtls_sha256_finish(c, out);
#else
  int r = mbedtls_sha256_finish_ret(c, out);
#endif
  mbedtls_sha256_free(c);
  return r;
#endif
}

// ---------------- small helpers ----------------
static void fwHex(const uint8_t* b, size_t n, char* out) {
  static const char H[] = "0123456789abcdef";
  for (size_t i = 0; i < n; i++) { out[2 * i] = H[b[i] >> 4]; out[2 * i + 1] = H[b[i] & 15]; }
  out[2 * n] = 0;
}

static bool fwAllowed(const char* s, const char* extra, bool alnum) {
  if (!*s) return false;
  for (; *s; s++) {
    char c = *s;
    bool ok = (alnum && ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'))) || strchr(extra, c);
    if (!ok) return false;
  }
  return true;
}

// "1.10.2" -> 3 numbers; false if not exactly digits and two dots
static bool fwParseVersion(const char* v, int out[3]) {
  int k = 0; long n = -1;
  for (const char* p = v; ; p++) {
    if (*p >= '0' && *p <= '9') { n = (n < 0 ? 0 : n) * 10 + (*p - '0'); if (n > 9999) return false; }
    else if (*p == '.' || *p == 0) {
      if (n < 0 || k > 2) return false;
      out[k++] = (int)n; n = -1;
      if (*p == 0) break;
    } else return false;
  }
  return k == 3;
}

// >0 when a is newer than b, 0 equal, <0 older; -100 if either is not a version
static int fwCompareVersions(const char* a, const char* b) {
  int x[3], y[3];
  if (!fwParseVersion(a, x) || !fwParseVersion(b, y)) return -100;
  for (int i = 0; i < 3; i++) if (x[i] != y[i]) return x[i] > y[i] ? 1 : -1;
  return 0;
}

static int fwB64(char c) {
  if (c >= 'A' && c <= 'Z') return c - 'A';
  if (c >= 'a' && c <= 'z') return c - 'a' + 26;
  if (c >= '0' && c <= '9') return c - '0' + 52;
  if (c == '+') return 62;
  if (c == '/') return 63;
  return -1;
}

static bool fwBase64Decode(const char* s, uint8_t* out, size_t cap, size_t* len) {
  size_t n = 0; uint32_t acc = 0; int bits = 0, pad = 0;
  for (; *s; s++) {
    if (*s == '=') { pad++; continue; }
    if (pad) return false;                       // data after padding
    int v = fwB64(*s);
    if (v < 0) return false;
    acc = (acc << 6) | (uint32_t)v; bits += 6;
    if (bits >= 8) { bits -= 8; if (n >= cap) return false; out[n++] = (uint8_t)(acc >> bits); }
  }
  if (pad > 2) return false;
  *len = n;
  return n > 0;
}

// The value of "key" in a flat JSON object: a string (copied without quotes) or a number (copied as text).
// Strings must not contain backslashes or control characters: the manifest never needs them.
static bool fwJsonField(const char* json, const char* key, char* out, size_t cap) {
  char pat[24];
  snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat);
  if (!p) return false;
  if (strstr(p + 1, pat)) return false;          // the same key twice: refuse, never guess which one counts
  p += strlen(pat);
  while (*p == ' ' || *p == '\t' || *p == '\r' || *p == '\n') p++;
  if (*p != ':') return false;
  p++;
  while (*p == ' ' || *p == '\t' || *p == '\r' || *p == '\n') p++;
  size_t n = 0;
  if (*p == '"') {
    p++;
    while (*p && *p != '"') {
      if (*p == '\\' || (unsigned char)*p < 0x20 || (unsigned char)*p > 0x7e) return false;
      if (n + 1 >= cap) return false;
      out[n++] = *p++;
    }
    if (*p != '"') return false;
  } else {
    while (*p >= '0' && *p <= '9') { if (n + 1 >= cap) return false; out[n++] = *p++; }
    if (!n) return false;
  }
  out[n] = 0;
  return true;
}

// the exact text the signature covers
static int fwSignedText(const FwManifest& m, char* out, size_t cap) {
  return snprintf(out, cap, "shifrabot-fw/1\n%s\n%s\n%s\n%lu\n%s\n%s\n",
                  m.board, m.version, m.file, (unsigned long)m.size, m.sha256, m.notes);
}

// Parse and check a manifest. pubKeyPem: the maker's public key (fw_pubkey.h). Fills m on FW_OK and also on
// FW_NOT_NEWER / FW_WRONG_BOARD / FW_TOO_BIG (the signature was good, the update just doesn't apply).
static FwCheck fwCheckManifest(const char* json, const char* pubKeyPem, const char* myBoard, const char* myVersion,
                               uint32_t maxSize, FwManifest& m) {
  memset(&m, 0, sizeof(m));
  if (!pubKeyPem || !strstr(pubKeyPem, "BEGIN PUBLIC KEY")) return FW_NO_KEY;
  char fmt[4], size[12], sig[128];
  if (!fwJsonField(json, "format", fmt, sizeof(fmt)) || strcmp(fmt, "1")) return FW_BAD_JSON;
  if (!fwJsonField(json, "board", m.board, sizeof(m.board)) ||
      !fwJsonField(json, "version", m.version, sizeof(m.version)) ||
      !fwJsonField(json, "file", m.file, sizeof(m.file)) ||
      !fwJsonField(json, "size", size, sizeof(size)) ||
      !fwJsonField(json, "sha256", m.sha256, sizeof(m.sha256)) ||
      !fwJsonField(json, "notes", m.notes, sizeof(m.notes)) ||
      !fwJsonField(json, "sig", sig, sizeof(sig))) return FW_BAD_JSON;
  // strict alphabets: nothing can add a line to the signed text
  int v[3];
  if (!fwAllowed(m.board, "abcdefghijklmnopqrstuvwxyz0123456789-", false)) return FW_BAD_FIELD;
  if (!fwParseVersion(m.version, v)) return FW_BAD_FIELD;
  if (!fwAllowed(m.file, "._-", true) || m.file[0] == '.') return FW_BAD_FIELD;
  if (strlen(m.sha256) != 64 || !fwAllowed(m.sha256, "0123456789abcdef", false)) return FW_BAD_FIELD;
  if (strlen(size) > 9) return FW_BAD_FIELD;
  m.size = (uint32_t)strtoul(size, NULL, 10);
  if (m.size < 1024) return FW_BAD_FIELD;
  for (const char* p = m.notes; *p; p++) if (*p == '"' || *p == '\\') return FW_BAD_FIELD;
  if (!fwBase64Decode(sig, m.sig, sizeof(m.sig), &m.sigLen)) return FW_BAD_FIELD;

  // signature
  char text[256];
  int tl = fwSignedText(m, text, sizeof(text));
  if (tl <= 0 || tl >= (int)sizeof(text)) return FW_BAD_FIELD;
  uint8_t hash[32];
  fw_sha_ctx c;
  if (fwSha256Start(&c) || fwSha256Update(&c, (const uint8_t*)text, (size_t)tl) || fwSha256Finish(&c, hash)) return FW_BAD_SIG;
  mbedtls_pk_context pk;
  mbedtls_pk_init(&pk);
  int r = mbedtls_pk_parse_public_key(&pk, (const unsigned char*)pubKeyPem, strlen(pubKeyPem) + 1);
#if MBEDTLS_VERSION_MAJOR >= 4
  if (r == 0 && !mbedtls_pk_can_do_psa(&pk, PSA_ALG_ECDSA(PSA_ALG_SHA_256), PSA_KEY_USAGE_VERIFY_HASH)) r = -1;
#else
  if (r == 0 && !mbedtls_pk_can_do(&pk, MBEDTLS_PK_ECKEY)) r = -1;
#endif
  if (r == 0) r = mbedtls_pk_verify(&pk, MBEDTLS_MD_SHA256, hash, sizeof(hash), m.sig, m.sigLen);
  mbedtls_pk_free(&pk);
  if (r != 0) return FW_BAD_SIG;

  // the update is genuine: does it apply to this robot?
  if (strcmp(m.board, myBoard)) return FW_WRONG_BOARD;
  if (fwCompareVersions(m.version, myVersion) <= 0) return FW_NOT_NEWER;   // never a downgrade, never the same again
  if (maxSize && m.size > maxSize) return FW_TOO_BIG;
  return FW_OK;
}

// First bytes of an ESP32 app image: magic 0xE9 and the chip id at offset 12 (0 = ESP32, 9 = ESP32-S3).
static bool fwImageHeaderOk(const uint8_t* b, size_t n, uint16_t chipId) {
  if (n < 24 || b[0] != 0xE9) return false;
  return (uint16_t)(b[12] | (b[13] << 8)) == chipId;
}
