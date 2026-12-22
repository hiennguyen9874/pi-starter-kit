"""Quarter-aligned cash conversion, working capital and earnings bridges (nonfinancial only)."""
import math

import pandas as pd


def one_off_flags(frames, period):
    """Quarters inside the TTM window whose net financial/other profit breaks from its own history.

    Flags need 10% of |TTM pre-tax profit| (catches HPG 2026Q1, 14%) and 3x the usual dispersion; a similar spike in the same quarter
    a year earlier reads as seasonal. A flag starts a disclosure check, it does not prove a one-off.
    """
    idx = pd.period_range(end=pd.Period(period, freq="Q"), periods=9, freq="Q").astype(str)
    ebitda, ps = frames.get("ebitda"), frames.get("profitStructure")
    if ebitda is None or "ebt" not in ebitda or ps is None:
        return []
    ebt = ebitda["ebt"].reindex(idx).iloc[-4:]
    if ebt.isna().any() or not ebt.sum():
        return []
    base, out = abs(ebt.sum()), []
    for key, label in (("financialProfit", "Lãi tài chính ròng"), ("otherProfit", "Lợi nhuận khác")):
        if key not in ps:
            continue
        s = ps[key].reindex(idx)
        for q in idx[-4:]:
            rest = s.drop(q).dropna()
            if pd.isna(s[q]) or len(rest) < 6:
                continue
            med = rest.median()
            excess, spread = s[q] - med, (rest - med).abs().median()
            prior = s.get(str(pd.Period(q, freq="Q") - 4))
            seasonal = prior is not None and pd.notna(prior) and (prior - med) * excess > 0 and abs(prior - med) >= 0.5 * abs(excess)
            if abs(excess) >= 0.1 * base and abs(excess) > 3 * spread and not seasonal:
                out.append({"period": q, "series": key, "label": label, "value": float(s[q]), "median": float(med),
                            "excess": float(excess), "shareOfEbtTTMPct": float(100 * excess / base)})
    return out


def cash_and_earnings(frames, period):
    """Missing quarters/values stay missing; no zero-fill or vendor TTM substitution."""
    end = pd.Period(period, freq="Q")
    periods = pd.period_range(end=end, periods=9, freq="Q").astype(str)

    def series(chart, key):
        df = frames.get(chart)
        return df[key].reindex(periods) if df is not None and key in df else pd.Series(float("nan"), index=periods)

    def finite(value):
        return pd.notna(value) and math.isfinite(value)

    def put(name, value):
        if finite(value):
            result[name] = float(value)

    def ratio(a, b):
        return a / b if finite(b) and b > 0 else float("nan")

    def ttm(s, lag=0):
        window = s.iloc[-4-lag:len(s)-lag]
        return window.sum(min_count=4) if all(map(finite, window)) else float("nan")

    def days(balance, flow, lag):
        # Average of five quarter-end balances covers both endpoints of the four-quarter flow.
        stocks = balance.iloc[-5-lag:len(balance)-lag]
        return 365 * ratio(stocks.mean(skipna=False), ttm(flow, lag))

    result = {}
    cfo, investing = (series("cashFlow", k) for k in ("operating", "investing"))
    profit = series("businessResultQuarter", "netProfitParent")
    sales = series("businessResultQuarter", "netRevenue")
    cogs = series("costStructure", "cogs")
    # API variants may encode costs as consistently negative; mixed signs need review.
    obs = cogs.dropna()
    if not obs.empty and (obs <= 0).all():
        cogs = -cogs
    elif (obs < 0).any():
        cogs = cogs.where(cogs >= 0)
    put("ocfTTM", ttm(cfo))
    put("priorOcfTTM", ttm(cfo, 4))
    put("investingTTM", ttm(investing))
    put("cashFlowAfterInvestingTTM", ttm(cfo) + ttm(investing))
    put("ocfToNetProfitTTM", ratio(ttm(cfo), ttm(profit)))
    put("priorOcfToNetProfitTTM", ratio(ttm(cfo, 4), ttm(profit, 4)))
    inv, ar = (series("asset", k) for k in ("inventory", "receivables"))
    for balance, flow, label in ((inv, cogs, "inventoryDaysProxy"), (ar, sales, "receivableDaysProxy")):
        current, prior = days(balance, flow, 0), days(balance, flow, 4)
        put(label, current)
        put(label + "YoYDelta", current - prior)
    put("inventoryVsRevenueGrowthGapPp", 100 * (ratio(inv.iloc[-1], inv.iloc[-5]) - ratio(ttm(sales), ttm(sales, 4))))
    for key, label in (("inventory", "inventory"), ("receivables", "receivables")):
        s = series("asset", key)
        put(label + "ChangeQoQ", s.iloc[-1] - s.iloc[-2])
    ebit = series("ebitda", "ebit")
    finexp = series("costStructure", "financialExpense")
    put("ebitOverFinExpenseTTM", ratio(ttm(ebit), ttm(finexp)))
    ebt = series("ebitda", "ebt")
    op, fin, other = (series("profitStructure", k) for k in ("operatingProfit", "financialProfit", "otherProfit"))
    for s, label in ((ebt - profit, "ebtToParentProfitResidual"), (op, "operatingProfit"),
                     (fin, "financialProfit"), (other, "otherProfit"), (ebt, "ebt"),
                     (ebt - op - fin - other, "ebtBridgeResidual")):
        put(label + "Q", s.iloc[-1])
        put(label + "QYoYDelta", s.iloc[-1] - s.iloc[-5])
    return result
