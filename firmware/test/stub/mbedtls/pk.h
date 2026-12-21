#pragma once
#include <cstddef>
typedef struct { int x; } mbedtls_pk_context;
enum { MBEDTLS_PK_ECKEY = 2 }; enum { MBEDTLS_MD_SHA256 = 9 };
inline void mbedtls_pk_init(mbedtls_pk_context*) {} inline void mbedtls_pk_free(mbedtls_pk_context*) {}
inline int mbedtls_pk_parse_public_key(mbedtls_pk_context*, const unsigned char*, size_t) { return -1; }
inline int mbedtls_pk_can_do(const mbedtls_pk_context*, int) { return 0; }
inline int mbedtls_pk_verify(mbedtls_pk_context*, int, const unsigned char*, size_t, const unsigned char*, size_t) { return -1; }
