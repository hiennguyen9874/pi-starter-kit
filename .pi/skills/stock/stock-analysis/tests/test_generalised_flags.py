"""Offline regressions from the NLG 2026-12-22 run: partial flows, one-offs, lost control, peers, report gate."""
import sys
import tempfile
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from analyze import deconsolidation_events, derived_fa
from check_report import problems
from fetch_stock import nearest_peers
from nonfinancial_quality import one_off_flags
from sstock_lib import bounded_window_sum

NAN = float("nan")
Q = pd.period_range("2024Q3", periods=9, freq="Q").astype(str)


class PartialFlowTests(unittest.TestCase):
    def test_sign_is_certain_only_when_missing_turnover_cannot_flip_it(self):
        net = pd.Series([-100.0, -100.0, NAN, -30.0])
        self.assertEqual(bounded_window_sum(net, pd.Series([500, 500, 34, 90.0]), 4),
                         {"sum": -230.0, "missing": 1, "bound": 34.0, "signCertain": True})
        self.assertFalse(bounded_window_sum(net, pd.Series([500, 500, 300, 90.0]), 4)["signCertain"])

    def test_no_estimate_without_a_bound_or_a_gap(self):
        turnover = pd.Series([10.0, 10.0])
        self.assertIsNone(bounded_window_sum(pd.Series([1.0, 2.0]), turnover, 2))
        self.assertIsNone(bounded_window_sum(pd.Series([NAN, NAN]), turnover, 2))
        self.assertIsNone(bounded_window_sum(pd.Series([1.0, NAN]), pd.Series([10.0, NAN]), 2))
        self.assertIsNone(bounded_window_sum(pd.Series([1.0, NAN]), turnover, 5))


class EarningsAndScopeTests(unittest.TestCase):
    def frames(self, financial):
        return {"ebitda": pd.DataFrame({"ebt": [200.0] * 9}, index=Q),
                "profitStructure": pd.DataFrame({"financialProfit": financial, "otherProfit": [1.0] * 9}, index=Q)}

    def test_spike_flagged_but_seasonal_steady_and_short_series_are_not(self):
        spike = [-20, -21, -19, -20, -22, 214, -18, -20, -21]
        flag, = one_off_flags(self.frames(spike), Q[-1])
        self.assertEqual((flag["period"], flag["series"], flag["median"]), ("2025Q4", "financialProfit", -20))
        seasonal = [-20, 200, -19, -20, -22, 214, -18, -20, -21]
        for values in (seasonal, [150.0] * 9, [NAN] * 5 + spike[5:]):
            self.assertEqual(one_off_flags(self.frames(values), Q[-1]), [])

    def balance(self, minority, inventory, invest):
        return {"capital": pd.DataFrame({"minorityInterest": minority}, index=Q[-2:]),
                "asset": pd.DataFrame({"inventory": inventory, "finInvest": invest, "totalAssets": [28387, 26565]}, index=Q[-2:])}

    def test_lost_control_needs_all_three_moves(self):
        event, = deconsolidation_events(self.balance([4551, 2162], [17852, 8678], [1828, 5038]))
        self.assertTrue(event.startswith(Q[-1]))
        self.assertEqual(deconsolidation_events(self.balance([4551, 4500], [17852, 8678], [1828, 5038])), [])
        self.assertEqual(deconsolidation_events(self.balance([4551, 2162], [17852, 8678], [1828, 1900])), [])

    def test_cash_only_net_debt_exposes_the_definition_gap(self):
        frames = {"capital": pd.DataFrame({"debt": [5052.0], "charterCapital": [4851.0], "surplusRetainedFunds": [7850.0]}, index=Q[-1:]),
                  "asset": pd.DataFrame({"cashBank": [7059.0]}, index=Q[-1:]),
                  "cashFlow": pd.DataFrame({"cashEndOfPeriod": [3836.0]}, index=Q[-1:])}
        d = derived_fa(frames, "nonfinancial")
        self.assertEqual((d["netDebt"], d["netDebtCashOnly"]), (-2007, 1216))


class PeerAndReportTests(unittest.TestCase):
    def test_nearest_caps_among_tracked_codes(self):
        companies = [{"code": c, "marketCap": m} for c, m in
                     (("NLG", 8700), ("DIG", 7100), ("PDR", 10000), ("ILQ", 8800), ("KSF", 61000), ("NUL", None))]
        self.assertEqual(nearest_peers("NLG", companies, {"DIG", "PDR", "KSF"}, 2), ["PDR", "DIG"])
        self.assertEqual(nearest_peers("NLG", companies, set(), 1), ["ILQ"])
        self.assertEqual(nearest_peers("XXX", companies, set(), 1), ["KSF"])

    def test_report_gate(self):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            (work / "charts").mkdir()
            names = [f"{i:02d}_c.png" for i in range(1, 10)]
            for name in names:
                (work / "charts" / name).touch()
            body = "\n".join(f"## {i}. Mục" for i in range(1, 11)) + "\n" + "\n".join(f"![x](charts/{n})" for n in names)
            end = "\n\nBáo cáo này không phải khuyến nghị đầu tư.\n"
            (work / "report.md").write_text(body + end, encoding="utf-8")
            self.assertEqual(problems(work), [])
            (work / "report.md").write_text(body.replace("![x](charts/09_c.png)", "{mức giá}"), encoding="utf-8")
            self.assertEqual(len(problems(work)), 3)


if __name__ == "__main__":
    unittest.main()
