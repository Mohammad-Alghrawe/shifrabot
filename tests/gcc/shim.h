// gcc-side stand-in for ShifraBot's predefined names (for comparing output only)
#include <stdio.h>
#include <stdint.h>
#include <stdbool.h>
#include <string.h>
#include <stdlib.h>
typedef struct __attribute__((packed)) {
  char message[16]; uint8_t mood; int8_t look_x, look_y; uint8_t eye_open, eye_color, brightness, effect;
} Face;
Face face = { "", 0, 0, 0, 100, 0, 180, 0 };
enum { MOOD_NEUTRAL, MOOD_HAPPY, MOOD_ANNOYED, MOOD_SURPRISED, MOOD_SLEEP, MOOD_HACKER };
enum { FX_BLUSH = 1, FX_WINK_L = 2, FX_WINK_R = 4, FX_GLITCH = 8, FX_DENIED = 16 };
enum { COLOR_CYAN, COLOR_GREEN, COLOR_PINK, COLOR_ORANGE, COLOR_RED, COLOR_YELLOW, COLOR_WHITE, COLOR_PURPLE };
static void sleep_ms(uint32_t ms) { (void)ms; }
static void blink(void) {}
