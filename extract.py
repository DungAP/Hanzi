"""Extract the level, headword, pinyin, English gloss and part of speech."""
import json
import re
import subprocess
import sys
from pathlib import Path

rows = []
for level in ("1", "2", "3", "4", "5", "6", "7-9"):
    pdf = Path(sys.argv[1]) / f"hsk-{level}-vocab-list-hsk-v3.pdf"
    text = subprocess.check_output(["pdftotext", "-layout", str(pdf), "-"], text=True)
    for page in text.split("\f"):
        columns = re.search(r"^.*No\. +Chinese +Pinyin +English +Part of speech", page, re.M)
        if not columns:
            continue
        starts = [columns[0].index(label) for label in ("Chinese", "Pinyin", "English", "Part of speech")]
        for line in page[columns.end():].splitlines():
            if "Published by" in line:
                break
            c, p, e, s = starts
            number = line[:c].strip()
            if number.isdecimal():
                rows.append([int(number), level, line[c:p].strip(), line[p:e].strip(), line[e:s-2].strip(), line[s-2:].strip()])
            elif rows and not line[:e-1].strip() and line[e-1:s-2].strip():
                rows[-1][4] += " " + line[e-1:s-2].strip()

assert [row[0] for row in rows] == list(range(1, 11001)), "Unexpected vocabulary numbering"
assert all(row[2] and row[3] and row[4] for row in rows), "Missing vocabulary column"
for level in ("1", "2", "3", "4", "5", "6", "7-9"):
    Path(f"dist/hsk-{level}.json").write_text(json.dumps([row for row in rows if row[1] == level], ensure_ascii=False, separators=(",", ":")))
