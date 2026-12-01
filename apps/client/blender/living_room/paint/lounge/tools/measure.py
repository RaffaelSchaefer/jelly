import bpy, json, sys
d = json.load(open(sys.argv[-1]))
img = bpy.data.images.load(d["png"]); w, h = img.size
import numpy as np
px = np.array(img.pixels[:]).reshape(h, w, 4)
red = (px[..., 0] > 0.6) & (px[..., 1] < 0.3) & (px[..., 2] < 0.3)
for size, (u, v) in d["dots"]:
    x, y = int(u * w), int(v * h)
    for yy in (y, h - 1 - y):
        row = red[yy]
        if row[x]:
            l = x
            while l > 0 and row[l - 1]: l -= 1
            r = x
            while r < w - 1 and row[r + 1]: r += 1
            print("size", size, "width px", r - l + 1, "flip" if yy != y else "")
            break
    else:
        print("size", size, "no red at", x, y)
