"""Records every question id in content.json in content/frozen_ids.json (id -> lec + fingerprint).
Ids are never removed, so an id is never handed out twice; build_content.py reuses an id when a question's
fingerprint matches and gives new questions the next free number. Questions of the "locked" lectures must stay
byte-identical (check_content.py fails otherwise).
Run after a lecture's bank is approved:  python -I StudyPack/tools/freeze_ids.py
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bank import qfp  # noqa: E402

CONTENT = os.path.join(HERE, "..", "content", "content.json")
FROZEN = os.path.join(HERE, "..", "content", "frozen_ids.json")

Q = json.load(open(CONTENT, encoding="utf-8"))["questions"]
F = json.load(open(FROZEN, encoding="utf-8")) if os.path.exists(FROZEN) else {"locked": [], "ids": {}}
added = 0
for q in Q:
    old = F["ids"].get(q["id"])
    if old and old["fp"] != qfp(q):
        sys.exit(f"{q['id']} is already frozen with another fingerprint; refusing to overwrite")
    if not old:
        F["ids"][q["id"]] = {"lec": q["lec"], "fp": qfp(q)}
        added += 1
with open(FROZEN, "w", encoding="utf-8") as fh:
    json.dump(F, fh, ensure_ascii=False, indent=0, sort_keys=True)
print(f"{added} ids added, {len(F['ids'])} frozen, locked lectures {F['locked']}")
