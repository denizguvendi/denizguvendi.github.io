"""Run next to /projects:  python build_thumbs.py   (needs: pip install pillow)
Makes small webp thumbnails in /thumbs and meta.json with brightness, average
colour and file size for every image, so the site never has to measure anything."""
import os, json
from PIL import Image, ImageOps

SRC, OUT, SIZE = "projects", "thumbs", 360
EXTS = ('.jpg', '.jpeg', '.png', '.gif')
Image.MAX_IMAGE_PIXELS = None
meta = {}

for root, _, files in os.walk(SRC):
    for f in files:
        if not f.lower().endswith(EXTS):
            continue
        p = os.path.join(root, f)
        key = p.replace("\\", "/")
        t = os.path.join(OUT, os.path.relpath(p, SRC) + ".webp")
        try:
            im = Image.open(p)
            im.seek(0)                               # gifs: first frame
            im = ImageOps.exif_transpose(im) or im   # exif_transpose can be typed as None
            im = im.convert("RGB")
            th = ImageOps.fit(im, (SIZE, SIZE))      # same crop as object-fit: cover
            if not (os.path.exists(t) and os.path.getmtime(t) > os.path.getmtime(p)):
                os.makedirs(os.path.dirname(t), exist_ok=True)
                th.save(t, "WEBP", quality=72, method=6)
            r, g, b = th.resize((1, 1), Image.Resampling.BOX).getpixel((0, 0))   # average colour
            meta[key] = {"t": t.replace("\\", "/"), "r": r, "g": g, "b": b,
                         "l": round(0.299 * r + 0.587 * g + 0.114 * b, 1),
                         "s": os.path.getsize(p)}
        except Exception as e:
            print("skipped", p, e)

json.dump(meta, open("meta.json", "w"), separators=(",", ":"))
print(len(meta), "images processed")