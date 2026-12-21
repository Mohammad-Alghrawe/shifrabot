#pragma once
// Fake mbedTLS for the simulator, so run.sh needs no crypto library. It refuses every signature.
// The real check runs in fw_verify_test.cpp against the system's mbedTLS (libmbedtls-dev).
#define MBEDTLS_VERSION_MAJOR 3
#define SHIFRA_FAKE_MBEDTLS 1
