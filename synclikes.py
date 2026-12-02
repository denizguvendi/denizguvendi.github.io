"""Run from the repo root:  python sync_likes.py
Keeps likes.json in step with /projects after you add, move or rename images:
  - moved/renamed folders: the number follows the image (matched by file name)
  - new images: get a small random number (max 500), edit afterwards if you like
  - deleted images: removed from the list"""
import os, json, random

EXTS = ('.jpg', '.jpeg', '.png', '.gif')
found = [os.path.join(r, f).replace("\\", "/")
         for r, _, fs in os.walk("projects") for f in fs if f.lower().endswith(EXTS)]

old = json.load(open("likes.json", encoding="utf-8")) if os.path.exists("likes.json") else {}
new = {"default": old.get("default", 0)}
rnd = random.Random()

# orphans = listed images that no longer exist at that path, grouped by file name
orphans = {}
for k, v in old.items():
    if k != "default" and k not in found and k.lower().endswith(EXTS):
        orphans.setdefault(os.path.basename(k), []).append(v)

moved = added = 0
for p in sorted(found):
    if p in old:
        new[p] = old[p]
    elif len(orphans.get(os.path.basename(p), [])) == 1:     # unambiguous move/rename of folder
        new[p] = orphans.pop(os.path.basename(p))[0]; moved += 1
    else:
        new[p] = min(500, int(3 + 497 * rnd.random() ** 3.2)); added += 1

removed = sum(1 for k in old if k != "default" and k not in new and k.lower().endswith(EXTS)) - moved
# keep any folder-level entries (keys ending in "/") the user wrote by hand
for k, v in old.items():
    if k.endswith("/"): new[k] = v

json.dump(new, open("likes.json", "w", encoding="utf-8"), indent=2, ensure_ascii=False)
print(f"{len(found)} images | kept {len(found)-moved-added} | followed moves {moved} | new {added} | removed {max(removed,0)}")