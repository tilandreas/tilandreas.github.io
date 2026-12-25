"""Paste pictures side by side to look at them together.   python3 test/sheet.py out.png columns width file ..."""
import sys
from PIL import Image
out, cols, w, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in files]
ims = [i.resize((w, round(i.height * w / i.width))) for i in ims]
h = max(i.height for i in ims)
s = Image.new('RGB', (cols * w, -(-len(ims) // cols) * h))
for k, i in enumerate(ims): s.paste(i, (k % cols * w, k // cols * h))
s.save(out)
