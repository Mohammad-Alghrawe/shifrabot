#pragma once
// Host stand-in for LovyanGFX, used by firmware/test.
// It really draws: every call paints into a 480x320 RGB888 framebuffer with the same Adafruit GFX fonts the
// robot uses, so the test can save screenshots of what the robot's screen shows (stubShot()).
// Touch is scripted by the test through stubTouch.  Shapes follow LovyanGFX's meaning closely enough to judge
// layout and readability; they are not a pixel-exact copy of the real library.
#include <Arduino.h>
#include <math.h>
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#define PROGMEM
#include "fonts/gfxfont.h"   // Adafruit's GFXfont / GFXglyph

struct StubTouch { bool down = false; int x = 0, y = 0; };
extern StubTouch stubTouch;
// Time passes while the real robot draws: the SPI screen moves ~1250 pixels per ms (40 MHz, 16 bit).
// Without this the clock would stand still during a whole loop() and bugs that depend on it would hide.
extern uint32_t fakeNow;

namespace lgfx {
  struct IFont { const ::GFXfont* gfx = nullptr; bool glcd = false; };
  struct GFXfont : IFont {};
  struct AnyCfg { int port, freq_write, pin_wr, pin_rd, pin_rs, pin_d0, pin_d1, pin_d2, pin_d3, pin_d4, pin_d5, pin_d6, pin_d7,
    pin_cs, pin_rst, pin_busy, panel_width, panel_height, offset_x, offset_y, offset_rotation, readable, invert, rgb_order,
    dlen_16bit, bus_shared, pin_bl, freq, pwm_channel, x_min, x_max, y_min, y_max, pin_int, i2c_port, i2c_addr, pin_sda, pin_scl,
    spi_host, spi_mode, freq_read, spi_3wire, use_lock, dma_channel, pin_sclk, pin_mosi, pin_miso, pin_dc; };
  struct Part { AnyCfg config() { return AnyCfg(); } void config(const AnyCfg&) {} void setBus(Part*) {} void setLight(Part*) {} void setTouch(Part*) {} };
  struct Panel_ST7796 : Part {}; struct Bus_Parallel8 : Part {}; struct Bus_SPI : Part {}; struct Light_PWM : Part {}; struct Touch_FT5x06 : Part {};
  enum class textdatum_t { top_left, top_center, top_right, middle_left, middle_center, middle_right,
                           bottom_left, bottom_center, bottom_right, baseline_left, baseline_center, baseline_right };
  extern const unsigned char* glcd5x7;

  struct Gfx {
    int W = 480, H = 320, depth = 24;
    uint32_t* fb = nullptr;
    bool screen = false;   // the real display (not a sprite in RAM): drawing on it costs time
    int cx0 = 0, cy0 = 0, cx1 = 479, cy1 = 319;
    const IFont* font = nullptr;
    textdatum_t datum = textdatum_t::top_left;
    uint32_t fg = 0xFFFFFF, bg = 0; bool hasBg = false;

    void alloc(int w, int h) { W = w; H = h; free(fb); fb = (uint32_t*)calloc((size_t)w * h, 4); cx0 = cy0 = 0; cx1 = w - 1; cy1 = h - 1; }
    uint32_t conv(uint32_t c) const {          // an 8-bit sprite keeps RGB332, like the real one
      if (depth != 8) return c & 0xFFFFFF;
      uint32_t r = (c >> 16) & 0xE0, g = (c >> 8) & 0xE0, b = c & 0xC0;
      return (r | r >> 3 | r >> 6) << 16 | (g | g >> 3 | g >> 6) << 8 | (b | b >> 2 | b >> 4 | b >> 6);
    }
    void px(int x, int y, uint32_t c) { if (fb && x >= cx0 && x <= cx1 && y >= cy0 && y <= cy1 && x < W && y < H && x >= 0 && y >= 0) fb[y * W + x] = c; }
    void hline(int x0, int x1, int y, uint32_t c) { c = conv(c); for (int x = x0; x <= x1; x++) px(x, y, c); }

    void cost(long pixels) { if (screen && pixels > 0) fakeNow += (uint32_t)(pixels / 1250); }
    void fillScreen(uint32_t c) { cost((long)W * H); c = conv(c); if (fb) for (int i = 0; i < W * H; i++) fb[i] = c; }
    void fillRect(int x, int y, int w, int h, uint32_t c) { cost((long)w * h); for (int j = y; j < y + h; j++) hline(x, x + w - 1, j, c); }
    void drawRect(int x, int y, int w, int h, uint32_t c) { hline(x, x + w - 1, y, c); hline(x, x + w - 1, y + h - 1, c); for (int j = y; j < y + h; j++) { px(x, j, conv(c)); px(x + w - 1, j, conv(c)); } }
    void drawFastHLine(int x, int y, int w, uint32_t c) { hline(x, x + w - 1, y, c); }
    void drawFastVLine(int x, int y, int h, uint32_t c) { for (int j = y; j < y + h; j++) px(x, j, conv(c)); }
    void drawLine(int x0, int y0, int x1, int y1, uint32_t c) {
      int n = abs(x1 - x0) > abs(y1 - y0) ? abs(x1 - x0) : abs(y1 - y0); if (!n) n = 1;
      for (int i = 0; i <= n; i++) px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, conv(c));
    }
    bool inRound(int x, int y, int bx, int by, int w, int h, int r) const {
      int cx = x < bx + r ? bx + r : x > bx + w - 1 - r ? bx + w - 1 - r : x;
      int cy = y < by + r ? by + r : y > by + h - 1 - r ? by + h - 1 - r : y;
      return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r;
    }
    void fillRoundRect(int x, int y, int w, int h, int r, uint32_t c) {
      cost((long)w * h); c = conv(c); for (int j = y; j < y + h; j++) for (int i = x; i < x + w; i++) if (inRound(i, j, x, y, w, h, r)) px(i, j, c);
    }
    void drawRoundRect(int x, int y, int w, int h, int r, uint32_t c) {
      c = conv(c);
      for (int j = y; j < y + h; j++) for (int i = x; i < x + w; i++)
        if (inRound(i, j, x, y, w, h, r) && !inRound(i, j, x + 1, y + 1, w - 2, h - 2, r > 1 ? r - 1 : 0)) px(i, j, c);
    }
    void fillEllipse(int x, int y, int rx, int ry, uint32_t c) {
      c = conv(c); if (rx < 1) rx = 1; if (ry < 1) ry = 1;
      for (int j = -ry; j <= ry; j++) for (int i = -rx; i <= rx; i++)
        if ((double)i * i / ((double)rx * rx) + (double)j * j / ((double)ry * ry) <= 1.0) px(x + i, y + j, c);
    }
    void fillCircle(int x, int y, int r, uint32_t c) { fillEllipse(x, y, r, r, c); }
    void drawCircle(int x, int y, int r, uint32_t c) {
      c = conv(c); for (int j = -r; j <= r; j++) for (int i = -r; i <= r; i++) { int d = i * i + j * j; if (d <= r * r && d > (r - 1) * (r - 1)) px(x + i, y + j, c); }
    }
    void fillTriangle(int x0, int y0, int x1, int y1, int x2, int y2, uint32_t c) {
      c = conv(c);
      int mnx = fmin(x0, fmin(x1, x2)), mxx = fmax(x0, fmax(x1, x2)), mny = fmin(y0, fmin(y1, y2)), mxy = fmax(y0, fmax(y1, y2));
      for (int y = mny; y <= mxy; y++) for (int x = mnx; x <= mxx; x++) {
        long d0 = (long)(x1 - x0) * (y - y0) - (long)(y1 - y0) * (x - x0);
        long d1 = (long)(x2 - x1) * (y - y1) - (long)(y2 - y1) * (x - x1);
        long d2 = (long)(x0 - x2) * (y - y2) - (long)(y0 - y2) * (x - x2);
        if ((d0 >= 0 && d1 >= 0 && d2 >= 0) || (d0 <= 0 && d1 <= 0 && d2 <= 0)) px(x, y, c);
      }
    }
    // LovyanGFX: angles in degrees, 0 = 3 o'clock, growing clockwise
    void fillArc(int x, int y, int r0, int r1, float a0, float a1, uint32_t c) {
      c = conv(c); int ro = r0 > r1 ? r0 : r1, ri = r0 > r1 ? r1 : r0;
      for (int j = -ro; j <= ro; j++) for (int i = -ro; i <= ro; i++) {
        int d = i * i + j * j; if (d > ro * ro || d < ri * ri) continue;
        float a = atan2f((float)j, (float)i) * 57.29578f; if (a < 0) a += 360;
        float s = fmodf(a0, 360), e = fmodf(a1, 360); if (s < 0) s += 360; if (e < 0) e += 360;
        bool in = (s <= e) ? (a >= s && a <= e) : (a >= s || a <= e);
        if (in) px(x + i, y + j, c);
      }
    }
    void setClipRect(int x, int y, int w, int h) { cx0 = x; cy0 = y; cx1 = x + w - 1; cy1 = y + h - 1; }
    void clearClipRect() { cx0 = 0; cy0 = 0; cx1 = W - 1; cy1 = H - 1; }

    // ---- text
    void setFont(const IFont* f) { font = f; }
    void setTextDatum(textdatum_t d) { datum = d; }
    void setTextColor(uint32_t c) { fg = c; hasBg = false; }
    void setTextColor(uint32_t c, uint32_t b) { fg = c; bg = b; hasBg = true; }
    void setTextSize(float) {}
    void metrics(int& top, int& height, int& base) const {   // top offset from the baseline, box height
      if (!font || font->glcd || !font->gfx) { top = 0; height = 8; base = 7; return; }
      const ::GFXfont* f = font->gfx; int mn = 0, mx = 0;
      for (int ch = f->first; ch <= f->last; ch++) { const GFXglyph& g = f->glyph[ch - f->first]; if (g.yOffset < mn) mn = g.yOffset; if (g.yOffset + g.height > mx) mx = g.yOffset + g.height; }
      top = mn; height = mx - mn; base = -mn;
    }
    int textWidth(const char* s) const {
      if (!font || font->glcd || !font->gfx) return (int)strlen(s) * 6;
      const ::GFXfont* f = font->gfx; int w = 0;
      for (; *s; s++) { unsigned char ch = (unsigned char)*s; if (ch < f->first || ch > f->last) continue; w += f->glyph[ch - f->first].xAdvance; }
      return w;
    }
    int textWidth(const String& s) const { return textWidth(s.c_str()); }
    int fontHeight() const { int t, h, b; metrics(t, h, b); return h; }
    int drawString(const char* s, int x, int y) {
      int top, h, base; metrics(top, h, base);
      int w = textWidth(s);
      int d = (int)datum, col = d % 3, row = d / 3;
      if (col == 1) x -= w / 2; else if (col == 2) x -= w;
      int by;   // baseline y
      if (row == 0) by = y + base; else if (row == 1) by = y - h / 2 + base; else if (row == 2) by = y - h + base; else by = y;
      if (hasBg) fillRect(x, by - base, w, h, bg);
      uint32_t c = conv(fg);
      if (!font || font->glcd || !font->gfx) {
        for (; *s; s++, x += 6) for (int i = 0; i < 5; i++) { unsigned char line = glcd5x7[(unsigned char)*s * 5 + i];
          for (int j = 0; j < 8; j++) if (line & (1 << j)) px(x + i, by - base + j, c); }
        return w;
      }
      const ::GFXfont* f = font->gfx;
      for (; *s; s++) {
        unsigned char ch = (unsigned char)*s; if (ch < f->first || ch > f->last) continue;
        const GFXglyph& g = f->glyph[ch - f->first]; const uint8_t* bm = f->bitmap + g.bitmapOffset;
        int bit = 0; uint8_t bits = 0;
        for (int yy = 0; yy < g.height; yy++) for (int xx = 0; xx < g.width; xx++) {
          if (!(bit++ & 7)) bits = *bm++;
          if (bits & 0x80) px(x + g.xOffset + xx, by + g.yOffset + yy, c);
          bits <<= 1;
        }
        x += g.xAdvance;
      }
      return w;
    }
    int drawString(const String& s, int x, int y) { return drawString(s.c_str(), x, y); }
    void setBrightness(int) {}
    // screenshot of this surface as a PPM (test/shots.py turns it into PNG)
    void savePPM(const char* path) const {
      FILE* f = fopen(path, "wb"); if (!f) return;
      fprintf(f, "P6\n%d %d\n255\n", W, H);
      for (int i = 0; i < W * H; i++) { unsigned char p[3] = { (unsigned char)(fb[i] >> 16), (unsigned char)(fb[i] >> 8), (unsigned char)fb[i] }; fwrite(p, 1, 3, f); }
      fclose(f);
    }
  };
  struct LGFX_Device : Gfx {
    void setPanel(Part*) {}
    bool getTouch(int32_t* x, int32_t* y) { if (!stubTouch.down) return false; *x = stubTouch.x; *y = stubTouch.y; return true; }
    void init() { screen = true; alloc(320, 480); }
    void setRotation(int r) { if (r & 1) alloc(480, 320); else alloc(320, 480); }
  };
  struct LGFX_Sprite : Gfx {
    Gfx* parent;
    LGFX_Sprite(Gfx* p) : parent(p) {}
    void setColorDepth(int d) { depth = d; }
    void setPsram(bool) {}
    bool createSprite(int w, int h) { alloc(w, h); return true; }
    void deleteSprite() { free(fb); fb = nullptr; }
    void pushSprite(int x, int y) { if (parent) parent->cost((long)W * H); if (parent) for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) parent->px(x + i, y + j, fb[j * W + i]); }
  };
}
using lgfx::textdatum_t;
using lgfx::LGFX_Sprite;
namespace fonts { extern const lgfx::GFXfont FreeSansBold12pt7b, FreeSansBold9pt7b, FreeSans9pt7b, FreeSans12pt7b, FreeSansBold18pt7b, FreeSansBold24pt7b, FreeMono9pt7b, FreeMonoBold9pt7b, FreeMonoBold12pt7b, Font0; }
#define SPI3_HOST 2
#define SPI_DMA_CH_AUTO 3
