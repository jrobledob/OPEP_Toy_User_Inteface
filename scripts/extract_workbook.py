"""Extract questions, cleared answers, evidence and references from an OPEP
pathogen impact-assessment workbook into JSON for the prototype.

Usage: python3 -I scripts/extract_workbook.py <workbook.xlsx> <out.json>
"""
import json, re, sys, warnings
import openpyxl
from openpyxl.cell.rich_text import CellRichText

warnings.filterwarnings("ignore")

RED = {"FFC00000", "FFFF0000"}


def split_rich(v):
    """Return (plain_text, red_text) for a cell value."""
    if v is None:
        return "", ""
    if isinstance(v, CellRichText):
        plain, red = [], []
        for part in v:
            color = None
            if hasattr(part, "font") and part.font is not None and part.font.color is not None:
                color = part.font.color.rgb
            (red if color in RED else plain).append(str(part))
        return "".join(plain), "".join(red)
    return str(v), ""


OPT = re.compile(r"^\s*\[([^\]]+)\]\s*(.*)$")


def parse_question(v):
    plain, red = split_rich(v)
    lines = [l.rstrip() for l in plain.replace("\r", "").split("\n")]
    q, opts, guide = [], [], []
    for l in lines:
        m = OPT.match(l)
        if m and not guide:
            opts.append({"code": norm(m.group(1)), "label": m.group(2).strip()})
        elif not opts and not guide:
            if l.strip():
                q.append(l.strip())
        elif l.strip():
            guide.append(l.strip())
    guidance = " ".join(guide + ([red.strip()] if red.strip() else []))
    return " ".join(q), opts, guidance.strip()


def s(v):
    if v is None:
        return None
    return str(v).strip()


def norm(v):
    """Normalise an answer/option code to the model's vocabulary (yes/no/?/na/a..e)."""
    v = s(v)
    if v is None or v == "":
        return None
    v = v.lower()
    return "na" if v in ("n/a", "na") else v


# Impact Potential rows that hold questions: row -> (id, section, preId)
ROWS = {
    5: "D1", 6: "D2", 7: "D3", 8: "D4", 9: "D5", 10: "D6", 11: "D7", 12: "D8",
    14: "D9a", 15: "D9b", 16: "D9c", 17: "D9d", 18: "D9e",
    21: "RM1", 22: "RM2", 23: "RM3", 24: "RM4",
    27: "US1", 28: "US2", 29: "US3",
}
SECTION = {"D": "Pest Damage", "R": "Research and Management", "U": "Impact of Current US Conditions"}


def main(path, out):
    wb = openpyxl.load_workbook(path, rich_text=True)
    ip = wb["Impact Potential"]
    d9_text, d9_opts, d9_guide = parse_question(ip["C13"].value)
    questions = []
    for r, qid in ROWS.items():
        text, opts, guidance = parse_question(ip[f"C{r}"].value)
        ev, _ = split_rich(ip[f"I{r}"].value)
        rev, _ = split_rich(ip[f"J{r}"].value)
        questions.append({
            "id": qid,
            "row": r,
            "preId": s(ip[f"A{r}"].value),
            "section": SECTION[qid[0]],
            "text": text,
            "options": opts or d9_opts,
            "guidance": guidance,
            "parent": {"text": d9_text, "guidance": d9_guide} if qid.startswith("D9") else None,
            "cleared": {
                "answer": norm(ip[f"D{r}"].value),
                "uncertainty": norm(ip[f"E{r}"].value),
                "altI": None if norm(ip[f"F{r}"].value) == "na" and not qid.startswith("D9") else norm(ip[f"F{r}"].value),
                "altII": None if norm(ip[f"G{r}"].value) == "na" and not qid.startswith("D9") else norm(ip[f"G{r}"].value),
                "evidence": ev.strip(),
                "reviewer": rev.strip(),
            },
        })

    sm = wb["Summary"]
    def row(r, qcol="B", ans="C", unc="D", ev="E", rv="F"):
        q, opts, g = parse_question(sm[f"{qcol}{r}"].value)
        return {
            "num": s(sm[f"A{r}"].value), "text": q, "options": opts, "guidance": g,
            "answer": s(sm[f"{ans}{r}"].value), "uncertainty": s(sm[f"{unc}{r}"].value) if unc else None,
            "evidence": split_rich(sm[f"{ev}{r}"].value)[0].strip(),
            "reviewer": split_rich(sm[f"{rv}{r}"].value)[0].strip() if rv else "",
        }
    considerations = []
    for r in range(10, 15):
        q, opts, g = parse_question(sm[f"B{r}"].value)
        considerations.append({"id": s(sm[f"A{r}"].value), "text": q, "guidance": g,
                               "answer": s(sm[f"C{r}"].value),
                               "evidence": split_rich(sm[f"D{r}"].value)[0].strip()})
    summary = {
        "pest": {
            "scientificName": s(sm["B3"].value), "taxonomy": s(sm["B4"].value),
            "commonNames": s(sm["B5"].value), "synonyms": s(sm["B6"].value),
        },
        "considerations": considerations,
        "pestSummary": [row(r) for r in (18, 19, 20, 21, 22)],
        "zones": [row(r) for r in range(24, 38)],
        "endangered": [row(r) for r in (38, 39)],
        "introduction": row(44, unc=None),
        "seed": row(46, unc=None),
        "admin": {
            "analyst": s(sm["B48"].value), "reviewDates": s(sm["B49"].value),
            "customerReview": s(sm["B50"].value), "clearanceDate": s(sm["B51"].value),
            "version": s(sm["B52"].value),
        },
    }
    refs = [s(c.value) for c in wb["References"]["A"][1:] if c.value]
    json.dump({"source": path.split("/")[-1], "questions": questions, "summary": summary,
               "references": refs}, open(out, "w"), indent=1, ensure_ascii=False)
    print(len(questions), "questions,", len(refs), "references")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
