# Turns the simulator's screenshots (shots/*.ppm) into PNG.   python3 shots.py
import glob, os
from PIL import Image
for p in sorted(glob.glob(os.path.join(os.path.dirname(__file__) or '.', 'shots', '**', '*.ppm'), recursive=True)):
    Image.open(p).save(p[:-4] + '.png'); os.remove(p)
