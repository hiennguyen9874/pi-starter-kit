"""Bank asset quality from loan-group balances: what NPL% hides once bad debt is written off. See references/banking-checks.md §1–3."""
import numpy as np
import pandas as pd

from sstock_lib import fa_series, fmt, pct_change

BAD = ["substandardLoans", "doubtfulLoans", "lossLoans"]
ROWS = [("Nợ nhóm 3–5 (tỷ)", "bad", 0), ("Nợ nhóm 2 (tỷ)", "g2", 0), ("Nhóm 2 / dư nợ gộp %", "g2Pct", 2),
        ("Nhóm 3–5 / dư nợ gộp %", "nplPct", 2), ("Dự phòng đã dùng (ước tính)", "used", 0),
        ("Nợ xấu hình thành ròng (ước tính)", "formation", 0), ("Chi phí dự phòng", "expense", 0)]


def npl2_meaning(frames):
    """Which balance `npl2Pct` follows over the last 3+ full quarters: "group2", "group2to5" or None (undetermined).
    Relative gaps, because some banks divide by a slightly different loan total (HDB)."""
    q, src, gross = frames.get("loanStructureByQuality"), fa_series(frames, "npl2Pct", "rateBadDebt"), fa_series(frames, "totalLoans", "loanStructure")
    if q is None or src is None or gross is None or not {"watchLoans", *BAD} <= set(q):
        return None
    df = pd.concat({"src": src, "group2": q["watchLoans"] / gross * 100,
                    "group2to5": q[["watchLoans", *BAD]].sum(axis=1, min_count=4) / gross * 100}, axis=1).dropna().iloc[-8:]
    if len(df) < 3:
        return None
    fits = [k for k in ("group2", "group2to5") if ((df[k] - df["src"]).abs() <= 0.02 + 0.02 * df["src"]).all()]
    return fits[0] if len(fits) == 1 else None


def bank_quality(frames, n=8):
    """Provision used = opening + expense − closing; net bad-debt formation = Δ(group 3–5) + used.
    A clearly negative "used" means the bridge holds something else (STB 2025Q3: −3,580), so formation is left blank."""
    q, gross = frames.get("loanStructureByQuality"), fa_series(frames, "totalLoans", "loanStructure")
    exp = fa_series(frames, "creditProvisionExpense", "costStructure")
    if q is None or gross is None or exp is None or not {"loanLossProvision", "watchLoans", *BAD} <= set(q):
        return {}
    bad, prov = q[BAD].sum(axis=1, min_count=3), q["loanLossProvision"]
    exp, gross = exp.reindex(q.index), gross.reindex(q.index)
    used = prov.shift(1) + exp - prov
    used = used.where(used >= -0.01 * prov.shift(1))
    t = pd.DataFrame({"bad": bad, "g2": q["watchLoans"], "g2Pct": q["watchLoans"] / gross * 100, "nplPct": bad / gross * 100,
                      "used": used, "formation": bad.diff() + used, "expense": exp, "gross": gross})
    out = {"periods": list(t.index[-n:]), "rows": {k: t[k].iloc[-n:].tolist() for _, k, _ in ROWS}, "npl2Meaning": npl2_meaning(frames)}
    last = str(t.index[-1])
    year, k = int(last[:4]), int(last[-1])
    cur, prev = ([f"{y}Q{i}" for i in range(1, k + 1)] for y in (year, year - 1))
    if set(cur) <= set(t.index):
        c = t.loc[cur]
        y = {"label": f"{3 * k}T/{year}", "formation": c["formation"].sum(min_count=k), "used": c["used"].sum(min_count=k),
             "expense": c["expense"].sum(min_count=k)}
        if set(prev) <= set(t.index):
            y["formationPrev"] = t.loc[prev, "formation"].sum(min_count=k)
        g = t["gross"].iloc[-1]
        if pd.notna(y["used"]) and g + y["used"] > 0:  # write-offs leave both numerator and denominator
            y["nplBeforeUsePct"] = (t["bad"].iloc[-1] + y["used"]) / (g + y["used"]) * 100
        out["ytd"] = y
    f = t["formation"].iloc[-3:]
    e = t["expense"].iloc[-1]
    if f.notna().all() and f.is_monotonic_increasing and f.iloc[0] < f.iloc[-1] and f.iloc[-1] > 1.5 * max(e, 0):
        out["accelerating"] = True
    return out


def funding_ytd(frames):
    """Who paid for loan growth since the last year-end: balances, so no growth-rate basis mismatch."""
    parts = {"loans": ("totalLoans", "loanStructure"), "deposits": ("customerDeposits", "capital"), "papers": ("valuablePapers", "capital"),
             "interbank": ("interbankFunding", "capital"), "total": ("totalCapital", "capital")}
    s = {k: fa_series(frames, *v) for k, v in parts.items()}
    if any(v is None for v in s.values()):
        return {}
    now = s["loans"].index[-1]
    start = f"{int(str(now)[:4]) - 1}Q4"
    if any(p not in v.index or pd.isna(v[p]) for v in s.values() for p in (start, now)) or s["total"][now] <= 0:
        return {}
    return {"from": start, "to": now, "delta": {k: v[now] - v[start] for k, v in s.items()},
            "growthPct": {k: pct_change(v[now], v[start]) for k, v in s.items()}, "papersSharePct": s["papers"][now] / s["total"][now] * 100}


def quality_md(Q, F):
    L = []
    if Q:
        L += ["", "Chất lượng tài sản tính từ số dư nhóm nợ:", "| Chỉ tiêu | " + " | ".join(Q["periods"]) + " |", "|---" * (len(Q["periods"]) + 1) + "|"]
        L += [f"| {label} | " + " | ".join(fmt(v, dp) for v in Q["rows"][key]) + " |" for label, key, dp in ROWS]
        y = Q.get("ytd") or {}
        if y.get("formation") is not None:
            base = f" (cùng kỳ {fmt(y['formationPrev'], 0)})" if y.get("formationPrev") is not None else ""
            L += ["", f"{y['label']}: nợ xấu hình thành ròng ≈ {fmt(y['formation'], 0)} tỷ{base} · dự phòng đã dùng ≈ {fmt(y['used'], 0)} · chi phí dự phòng {fmt(y['expense'], 0)}"
                  + (f" · NPL nếu cộng lại phần đã dùng ≈ {fmt(y['nplBeforeUsePct'], 2)}%" if y.get("nplBeforeUsePct") is not None else "") + "."]
        if Q.get("accelerating"):
            npl = Q["rows"]["nplPct"][-1]
            L += ["", "> ⚠️ Nợ xấu hình thành ròng tăng dần qua 3 quý gần nhất và quý mới nhất vượt 1,5× chi phí dự phòng: bộ đệm đang bị ăn mòn."
                  + (" Điểm NPL trong Scorecard chưa phản ánh; cân nhắc override theo references/banking-checks.md §6." if npl is not None and npl < 3 else "")]
        if Q.get("npl2Meaning") is None:
            L += ["", "> ⚠️ Chưa xác định `npl2Pct` là nhóm 2 hay nhóm 2–5; dùng số dư nhóm 2 ở bảng trên."]
    if F:
        d, g = F["delta"], F["growthPct"]
        L += ["", f"Tài trợ tín dụng {F['from']} → {F['to']}: " + " · ".join(
            f"{vi} {d[k]:+,.0f} tỷ ({g[k]:+.1f}%)" if g[k] is not None else f"{vi} {d[k]:+,.0f} tỷ"
            for k, vi in (("loans", "dư nợ gộp"), ("deposits", "tiền gửi KH"), ("papers", "giấy tờ có giá"), ("interbank", "liên ngân hàng")))
            + f" · giấy tờ có giá chiếm {F['papersSharePct']:.1f}% nguồn vốn."]
    return L
