# Turns the ShifraBot sketch (ShifraBot.ino + its tabs) into one host C++ file, the way the Arduino IDE does:
# tabs joined in the IDE's order, prototypes added where the IDE adds them, the display class stubbed. Usage: python3 build.py ../ShifraBot/ShifraBot.ino > /tmp/fw.cpp
# (compile with -I stub -I ../ShifraBot so shifrabot_data.h is found)
import re, sys
import os
# Like the Arduino IDE: the main sketch first, then the other .ino tabs of its folder in alphabetical order,
# joined into one file.
main = sys.argv[1]
folder = os.path.dirname(os.path.abspath(main))
tabs = sorted(f for f in os.listdir(folder) if f.endswith('.ino') and f != os.path.basename(main))
s = '\n'.join(open(os.path.join(folder, f), encoding='utf8').read() for f in [os.path.basename(main)] + tabs)
# the real board.h configures the ESP32 pins; on the host the display class is the framebuffer stub
assert '#include "board.h"' in s
s = s.replace('#include "board.h"', 'class LGFX : public lgfx::LGFX_Device {};', 1)
# Like the Arduino IDE: a prototype for every top-level function (static ones too), all placed
# just before the FIRST function definition. A type used in a signature but declared later
# then fails here exactly as it fails in the IDE ("'X' does not name a type").
fn = re.compile(r"^((?:static[ \t]+)?(?:const[ \t]+)?[A-Za-z_][\w:]*[ \t]*\**[ \t]+\**(\w+)\(([^;{]*)\))\s*\{", re.M)
heads = [m for m in fn.finditer(s) if m.group(2) not in ('if', 'while', 'for', 'switch', 'return', 'setup', 'loop')
         and not m.group(1).startswith(('else', 'class', 'struct'))]
k = next(fn.finditer(s)).start()          # before the first function, whatever its name (setup included)
s = '#include <Arduino.h>\n' + s[:k] + ''.join(m.group(1) + ';\n' for m in heads) + s[k:]
s += '''
SerialT Serial; EspT ESP; WiFiT WiFi; MDNST MDNS; ArduinoOTAClass ArduinoOTA; UpdateClass Update;
StubTouch stubTouch;
#include "fonts/FreeSans9pt7b.h"
#include "fonts/FreeSans12pt7b.h"
#include "fonts/FreeSansBold9pt7b.h"
#include "fonts/FreeSansBold12pt7b.h"
#include "fonts/FreeSansBold18pt7b.h"
#include "fonts/FreeSansBold24pt7b.h"
#include "fonts/FreeMono9pt7b.h"
#include "fonts/FreeMonoBold9pt7b.h"
#include "fonts/FreeMonoBold12pt7b.h"
#include "fonts/glcdfont.h"
const unsigned char* lgfx::glcd5x7 = font;
static lgfx::GFXfont mkFont(const ::GFXfont* f) { lgfx::GFXfont x; x.gfx = f; return x; }
static lgfx::GFXfont mkGlcd() { lgfx::GFXfont x; x.glcd = true; return x; }
namespace fonts {
  const lgfx::GFXfont FreeSans9pt7b = mkFont(&::FreeSans9pt7b), FreeSans12pt7b = mkFont(&::FreeSans12pt7b),
    FreeSansBold9pt7b = mkFont(&::FreeSansBold9pt7b), FreeSansBold12pt7b = mkFont(&::FreeSansBold12pt7b),
    FreeSansBold18pt7b = mkFont(&::FreeSansBold18pt7b), FreeSansBold24pt7b = mkFont(&::FreeSansBold24pt7b),
    FreeMono9pt7b = mkFont(&::FreeMono9pt7b), FreeMonoBold9pt7b = mkFont(&::FreeMonoBold9pt7b),
    FreeMonoBold12pt7b = mkFont(&::FreeMonoBold12pt7b), Font0 = mkGlcd();
}
uint32_t fakeNow = 1000;
uint32_t millis() { return fakeNow; } void delay(uint32_t) {}
long random(long a) { return a ? rand() % a : 0; } long random(long a, long b) { return a + (b > a ? rand() % (b - a) : 0); }
void randomSeed(uint32_t) {} uint32_t esp_random() { return (uint32_t)rand(); }
'''
print(s)
