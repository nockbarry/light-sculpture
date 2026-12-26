#!/usr/bin/env python3
"""tools/sheet.py out.png cols width a.png b.png ... : contact sheet"""
import sys; from PIL import Image
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); I = [Image.open(f).convert('RGB') for f in sys.argv[4:]]
I = [i.resize((w, round(w*i.height/i.width)), Image.LANCZOS) for i in I]; h = I[0].height; g = 6; r = -(-len(I)//cols)
S = Image.new('RGB', (cols*w+(cols-1)*g, r*h+(r-1)*g), (19, 20, 22)); [S.paste(i, ((k%cols)*(w+g), (k//cols)*(h+g))) for k, i in enumerate(I)]; S.save(out)
