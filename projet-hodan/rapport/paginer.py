#!/usr/bin/env python3
"""Calcule le numéro de page de chaque titre, figure et tableau à partir du rendu PDF
(LibreOffice), pour remplir la table des matières et les listes. Usage : paginer.py <docx> <sortie.json>"""
import json, os, re, subprocess, sys, tempfile
docx, out = sys.argv[1], sys.argv[2]
H = os.path.dirname(os.path.abspath(__file__))
SK = "/root/.claude/skills/synced/8f1bc256-3767-450b-89cb-bc8752ff9a2d_71a213c2-4bb3-48e7-95c1-7c1df7f4632b/docx"
tmp = tempfile.mkdtemp()
subprocess.run(["python3", f"{SK}/scripts/office/soffice.py", "--headless", "--convert-to", "pdf", "--outdir", tmp, docx],
               check=True, capture_output=True)
pdf = os.path.join(tmp, os.path.basename(docx).replace(".docx", ".pdf"))
pages = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True).stdout.split("\f")
norm = lambda s: re.sub(r"\s+", " ", s.replace("’", "'")).strip()
P = [norm(p) for p in pages]
start = next(i for i, p in enumerate(P) if "accueille 4 000 étudiants" in p)
reg = json.load(open(os.path.join(H, "registre.json")))
res = {}
def find(items):
    cur = start
    for it in items:
        key = norm(it["text"])[:38]
        for i in range(cur, len(P)):
            if key in P[i]:
                res[it["id"]] = i + 1; cur = i; break
        else:
            print("introuvable :", it["text"])
find(reg["toc"]); find(reg["figs"]); find(reg["tabs"])
json.dump(res, open(out, "w"), indent=1)
print(f"{len(res)} repères placés, document de {len(pages) - 1} pages ; PDF : {pdf}")
