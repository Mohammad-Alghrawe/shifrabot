#pragma once
// The two app slots of "Minimal SPIFFS": the simulator always has room for an update.
#include <cstdint>
typedef struct { uint32_t size; } esp_partition_t;
typedef enum { ESP_OTA_IMG_NEW, ESP_OTA_IMG_PENDING_VERIFY, ESP_OTA_IMG_VALID, ESP_OTA_IMG_INVALID, ESP_OTA_IMG_ABORTED, ESP_OTA_IMG_UNDEFINED } esp_ota_img_states_t;
#define ESP_OK 0
inline const esp_partition_t* esp_ota_get_next_update_partition(const void*) { static esp_partition_t p = { 0x1E0000 }; return &p; }
inline const esp_partition_t* esp_ota_get_running_partition() { static esp_partition_t p = { 0x1E0000 }; return &p; }
inline int esp_ota_get_state_partition(const esp_partition_t*, esp_ota_img_states_t* s) { *s = ESP_OTA_IMG_VALID; return ESP_OK; }
inline int esp_ota_mark_app_valid_cancel_rollback() { return ESP_OK; }
inline const esp_partition_t* esp_ota_get_last_invalid_partition() { return nullptr; }
