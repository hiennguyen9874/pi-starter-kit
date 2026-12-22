"""Structural gate for a finished report: python check_report.py <workdir>. Exit 1 lists what is missing."""
import re
import sys
from pathlib import Path


def problems(workdir):
    work = Path(workdir)
    path = work / "report.md"
    if not path.is_file():
        return ["thiếu report.md"]
    text, out = path.read_text(encoding="utf-8"), []
    sections = [int(n) for n in re.findall(r"^## (\d+)\.", text, re.M)]
    if sections != list(range(1, 11)):
        out.append(f"cần mục 1–10 đúng thứ tự, đang có {sections}")
    embedded = re.findall(r"!\[[^\]]*\]\((charts/[^)]+)\)", text)
    charts = {f"charts/{p.name}" for p in (work / "charts").glob("[0-9][0-9]_*.png")}
    if len(charts) != 9:
        out.append(f"charts/ có {len(charts)}/9 PNG")
    out += [f"chưa nhúng {c}" for c in sorted(charts - set(embedded))]
    out += [f"ảnh không tồn tại: {c}" for c in sorted(set(embedded) - charts)]
    if "<!--" in text:
        out.append("còn comment của template")
    out += [f"còn placeholder: {p}" for p in re.findall(r"\{[^{}\n]+\}", text)]
    tail = [line for line in text.splitlines() if line.strip()][-1:]
    if not tail or "không phải khuyến nghị đầu tư" not in tail[0].lower():
        out.append("dòng cuối phải chứa “không phải khuyến nghị đầu tư”")
    return out


if __name__ == "__main__":
    found = problems(sys.argv[1])
    print("\n".join(found) if found else "report.md: OK")
    sys.exit(bool(found))
