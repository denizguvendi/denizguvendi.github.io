"""Run next to /projects:  python build_thumbs.py
needs: pip install pillow opencv-python

Makes small webp thumbnails in /thumbs and meta.json (brightness, average colour,
file size) for every image / gif / video in /projects.
Every run is a full sync: thumbs whose source file was moved, renamed or deleted
are removed, so nothing stale is left behind to break the site."""
import os, json
from PIL import Image, ImageOps

try:
    import cv2
except ImportError:
    cv2 = None            # videos are skipped (with a message) if opencv is missing

SRC, OUT, SIZE = "projects", "thumbs", 360
IMG_EXTS = ('.jpg', '.jpeg', '.png', '.gif')
VID_EXTS = ('.mp4', '.webm', '.mov')
EXTS = IMG_EXTS + VID_EXTS
Image.MAX_IMAGE_PIXELS = None
meta = {}

def open_any(p):
    if p.lower().endswith(VID_EXTS):
        if cv2 is None:
            raise RuntimeError("opencv-python not installed (pip install opencv-python)")
        cap = cv2.VideoCapture(p)
        n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        cap.set(cv2.CAP_PROP_POS_FRAMES, n // 4)        # a quarter in, avoids black first frames
        ok, frame = cap.read()
        if not ok:                                       # fall back to frame 0
            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
            ok, frame = cap.read()
        cap.release()
        if not ok:
            raise ValueError("could not read a frame")
        return Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    im = Image.open(p)
    im.seek(0)                                           # gifs: first frame
    return im

for root, _, files in os.walk(SRC):
    for f in files:
        if not f.lower().endswith(EXTS):
            continue
        p = os.path.join(root, f)
        key = p.replace("\\", "/")
        t = os.path.join(OUT, os.path.relpath(p, SRC) + ".webp")
        try:
            im = open_any(p)
            im = ImageOps.exif_transpose(im) or im
            im = im.convert("RGB")
            th = ImageOps.fit(im, (SIZE, SIZE))          # same crop as object-fit: cover
            if not (os.path.exists(t) and os.path.getmtime(t) > os.path.getmtime(p)):
                os.makedirs(os.path.dirname(t), exist_ok=True)
                th.save(t, "WEBP", quality=72, method=6)
            r, g, b = th.resize((1, 1), Image.Resampling.BOX).getpixel((0, 0))   # average colour
            meta[key] = {"t": t.replace("\\", "/"), "r": r, "g": g, "b": b,
                         "l": round(0.299 * r + 0.587 * g + 0.114 * b, 1),
                         "s": os.path.getsize(p),
                         "v": int(f.lower().endswith(VID_EXTS))}     # 1 = video
        except Exception as e:
            print("skipped", p, e)

# ---- clean up: remove thumbs that no longer have a source file ----
keep = {m["t"] for m in meta.values()}
removed = 0
if os.path.isdir(OUT):
    for root, _, files in os.walk(OUT):
        for f in files:
            tp = os.path.join(root, f).replace("\\", "/")
            if tp not in keep:
                os.remove(tp)
                removed += 1
    for root, _, _ in os.walk(OUT, topdown=False):       # drop folders left empty
        if root != OUT and not os.listdir(root):
            os.rmdir(root)

json.dump(meta, open("meta.json", "w"), separators=(",", ":"))
print(len(meta), "files processed,", removed, "stale thumbs removed")