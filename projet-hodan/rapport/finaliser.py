#!/usr/bin/env python3
"""Renumérote les signets (docx-js leur donne tous l'id 1) et réécrit le .docx proprement."""
import re, sys, zipfile, shutil, os
src = sys.argv[1]; tmp = src + ".tmp"
zin = zipfile.ZipFile(src)
x = zin.read("word/document.xml").decode()
n = [0]
def rep(m):
    if m.group(0).startswith("<w:bookmarkStart"):
        n[0] += 1
    return re.sub(r'w:id="\d+"', f'w:id="{n[0]}"', m.group(0))
x = re.sub(r"<w:bookmark(Start|End)[^>]*/>", rep, x)
with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for it in zin.infolist():
        if it.filename.endswith("/"): continue
        zout.writestr(it, x.encode() if it.filename == "word/document.xml" else zin.read(it.filename))
zin.close(); shutil.move(tmp, src)
print(f"{n[0]} signets renumérotés")
