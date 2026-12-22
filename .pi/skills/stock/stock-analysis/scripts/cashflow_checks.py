"""Reconcile nonfinancial cash flow without assuming which vendor period is wrong."""
from datetime import date
import json
import math
import re

import pandas as pd

FIELDS = ("operating", "investing", "financing")
LABELS = {"operating": "CFO", "investing": "LCTT đầu tư", "financing": "LCTT tài chính"}
# VND billions; an investigation threshold, not accounting materiality.
ABS_TOL, REL_TOL = 1.0, 0.02


def fiscal_shift(quarterly, annual):
    """Quarters between Q1 of an annual label and the first quarter it really covers (0 = calendar year).

    Vendor quarter labels are calendar quarters while annual labels follow the company's fiscal year: TCH "2025" is
    2025Q2..2026Q1 (+1), an October-September company labelled by its closing year is -1. Revenue decides, because it is
    rarely restated; a non-zero shift needs two matching years, a majority, and more matches than the calendar window.
    """
    q, y = (f.get("businessResultQuarter") for f in (quarterly, annual))
    if q is None or y is None or "netRevenue" not in q or "netRevenue" not in y or not (q.index.is_unique and y.index.is_unique):
        return 0
    hits, seen = {}, {}
    for shift in range(-3, 4):
        for label, total in y["netRevenue"].items():
            if not re.fullmatch(r"\d{4}", str(label)) or not (math.isfinite(total) and total > 0):
                continue
            values = q["netRevenue"].reindex(fiscal_quarters(label, shift))
            if all(map(math.isfinite, values)):
                seen[shift] = seen.get(shift, 0) + 1
                hits[shift] = hits.get(shift, 0) + (abs(values.sum() / total - 1) <= 0.005)
    best = max(hits, key=lambda s: (hits[s], -abs(s)), default=0)
    ok = hits.get(best, 0) >= 2 and hits[best] > seen[best] / 2 and hits[best] > hits.get(0, 0)
    return best if ok else 0


def fiscal_quarters(label, shift=0):
    return list(pd.period_range(start=pd.Period(f"{label}Q1", freq="Q") + shift, periods=4, freq="Q").astype(str))


def fiscal_position(period, shift=0):
    """(fiscal year label, 1-4 position) of a calendar quarter."""
    p = pd.Period(period, freq="Q") - shift
    return p.year, p.quarter


def fiscal_span(shift):
    """Human-readable fiscal year, e.g. 01/04–31/03."""
    first = shift % 4 * 3 + 1
    last = (first - 2) % 12 + 1
    return f"01/{first:02d}–{pd.Period(f'2025-{last:02d}', freq='M').days_in_month}/{last:02d}"


def fiscal_crosscheck(quarterly, annual, latest, shift=0):
    """Compare like-named fields over complete fiscal years, retaining audit values."""
    q, y = quarterly.get("cashFlow"), annual.get("cashFlow")
    end = pd.Period(latest, freq="Q")
    windows = {"currentTTM": set(pd.period_range(end=end, periods=4, freq="Q").astype(str)),
               "priorTTM": set(pd.period_range(end=end-4, periods=4, freq="Q").astype(str))}
    checks, missing = [], []
    if q is not None and y is not None and q.index.is_unique and y.index.is_unique:
        for label in y.index:
            if not re.fullmatch(r"\d{4}", label):
                continue
            periods = fiscal_quarters(label, shift)
            if pd.Period(periods[-1], freq="Q") > end:
                continue
            if not y.loc[label, [f for f in FIELDS if f in y]].fillna(0).any():
                missing.append(int(label))
                continue  # vendor fills an unpublished year with zeros (LSS 2024): missing, not a conflict
            for field in FIELDS:
                if field not in q or field not in y:
                    continue
                values, annual_value = q[field].reindex(periods), y.at[label, field]
                if not (all(map(math.isfinite, values)) and math.isfinite(annual_value)):
                    continue
                total = float(values.sum())
                delta = total - annual_value
                tolerance = max(ABS_TOL, REL_TOL * max(abs(total), abs(annual_value)))
                checks.append(dict(year=int(label), periods=periods, field=field, sumQuarter=total, annual=annual_value,
                                   delta=delta, tolerance=tolerance, mismatch=abs(delta) > tolerance))
    return {"checks": checks, "missingYears": missing, "suspect": {name: sorted({c["field"] for c in checks if c["mismatch"]
             and window.intersection(c["periods"])}) for name, window in windows.items()}}


def evidence_bridge(path, symbol, latest, as_of, shift=0):
    """Use manually sourced, consistently scoped YTD values. No imputation or fuzzy date matching.

    A key is the calendar quarter in which the document's fiscal year-to-date period ends."""
    if not path.exists():
        return None
    try:
        src = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(src, dict) or not symbol or src["symbol"] != symbol or src["unit"] != "bil" or src["scope"] not in ("separate", "consolidated"):
            raise ValueError("symbol/unit/scope không khớp")
        if not isinstance(src["basis"], str) or not src["basis"].strip():
            raise ValueError("thiếu basis")
        cutoff = date.fromisoformat(as_of)
        end = pd.Period(latest, freq="Q")
        rows = src["periods"]
        if not isinstance(rows, dict) or not rows:
            raise ValueError("thiếu periods")
        allowed = (*FIELDS, "netProfit", "capex")
        for key, row in rows.items():
            if not re.fullmatch(r"\d{4}Q[1-4]", key) or not isinstance(row, dict):
                raise ValueError(f"kỳ không hợp lệ: {key}")
            published = date.fromisoformat(row["publishedDate"])
            if not pd.Period(key, freq="Q").end_time.date() <= published <= cutoff:
                raise ValueError(f"{key}: ngày công bố ngoài phạm vi phiên chốt")
            if not isinstance(row["source"], str) or not row["source"].strip():
                raise ValueError(f"{key}: thiếu URL/tên file và trang")
            for field in allowed:
                v = row.get(field)
                if v is not None and (type(v) not in (int, float) or not math.isfinite(v) or (field == "capex" and v < 0)):
                    raise ValueError(f"{key}.{field}: cần số hữu hạn; capex là chi dương")
        if latest not in rows:
            raise ValueError(f"thiếu kỳ mới nhất {latest}")

        def bridge(parts):
            return {f: sum(rows[p][f] * sign for p, sign in parts) for f in allowed
                    if all(rows.get(p, {}).get(f) is not None for p, _ in parts)}

        def quarter(p):
            return bridge([(str(p), 1)] + ([(str(p-1), -1)] if fiscal_position(p, shift)[1] > 1 else []))

        def ttm(p):
            parts, n = [(str(p), 1)], fiscal_position(p, shift)[1]
            if n < 4:
                parts += [(str(p-n), 1), (str(p-4), -1)]
            return bridge(parts)

        return {"scope": src["scope"], "basis": src["basis"], "sources": rows,
                "currentYTD": bridge([(latest, 1)]), "priorYTD": bridge([(str(end-4), 1)]),
                "currentQ": quarter(end), "priorQ": quarter(end-4),
                "currentTTM": ttm(end), "priorTTM": ttm(end-4)}
    except (ValueError, TypeError, KeyError, OverflowError) as exc:
        return {"error": str(exc)}


def reconcile_cash(metrics, reconciliation, evidence=None):
    """Keep suspect vendor metrics in audit output, not the score input. Mix no source scopes."""
    suspect = reconciliation["suspect"]
    quarantined = {}
    sources = {}
    definitions = {
        "ocfTTM": ("currentTTM", {"operating"}, lambda s: s.get("operating")),
        "priorOcfTTM": ("priorTTM", {"operating"}, lambda s: s.get("operating")),
        "investingTTM": ("currentTTM", {"investing"}, lambda s: s.get("investing")),
        "cashFlowAfterInvestingTTM": ("currentTTM", {"operating", "investing"},
                                      lambda s: s["operating"] + s["investing"] if "operating" in s and "investing" in s else None),
        "ocfToNetProfitTTM": ("currentTTM", {"operating"}, lambda s: ratio(s)),
        "priorOcfToNetProfitTTM": ("priorTTM", {"operating"}, lambda s: ratio(s)),
    }

    def ratio(s):
        return s["operating"] / s["netProfit"] if "operating" in s and (s.get("netProfit") or 0) > 0 else None

    for key, (window, fields, compute) in definitions.items():
        sample = (evidence or {}).get(window, {})
        value = compute(sample)
        if value is not None or fields.intersection(suspect[window]) or fields.intersection(sample):
            if key in metrics:
                quarantined[key] = metrics.pop(key)
        if value is not None:
            metrics[key] = value
            sources[key] = "company_ytd"
        elif key in metrics:
            sources[key] = "sstock_quarterly"
    sample = (evidence or {}).get("currentTTM", {})
    if "operating" in sample and "capex" in sample:
        metrics["cashFlowLessCapexTTM"] = sample["operating"] - sample["capex"]
        sources["cashFlowLessCapexTTM"] = "company_ytd"
    reconciliation.update(vendorExcluded=quarantined, metricSources=sources)
    if evidence is not None:
        reconciliation["companyEvidence"] = evidence
