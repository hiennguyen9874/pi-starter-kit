"""Offline regressions from the ACB 2026-12-23 run: loan-group label, bad-debt formation, dividend split, news index."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import disclosures
from analyze import balance_sheet_events, scorecard, ytd_cumulative
from bank_quality import bank_quality, funding_ytd, npl2_meaning, quality_md

Q = ["2025Q3", "2025Q4", "2026Q1", "2026Q2", "2026Q3"]
G2 = [3147.74, 2493.23, 4999.18, 4821.89, 7094.06]
SUB = [766.51, 764.79, 1119.28, 1350.28, 2334.51]
DOUBT = [1071.52, 770.23, 750.81, 1339.76, 1566.76]
LOSS = [5488.25, 5136.37, 4986.53, 4967.37, 5193.00]
GROSS = [669188.13, 686777.35, 709026.07, 745759.30, 765614.42]


def df(index=Q, **cols):
    return pd.DataFrame(cols, index=index, dtype=float)


def acb():
    bad = np.array(SUB) + DOUBT + LOSS
    return {
        "loanStructureByQuality": df(watchLoans=G2, substandardLoans=SUB, doubtfulLoans=DOUBT, lossLoans=LOSS,
                                     loanLossProvision=[6155.71, 7624.73, 7814.28, 8065.34, 8270.55]),
        "loanStructure": df(totalLoans=GROSS),
        "costStructure": df(creditProvisionExpense=[288.94, 1956.65, 686.02, 1060.17, 933.83]),
        "rateBadDebt": df(npl2Pct=np.round((np.array(G2) + bad) / GROSS * 100, 2)),
        "capital": df(customerDeposits=[571029, 585180, 569110, 576604, 596302], valuablePapers=[113387, 133294, 155943, 199013, 210712],
                      interbankFunding=[129176, 155000, 151587, 148360, 164769], totalCapital=[948549, 1025850, 1030901, 1067845, 1104380]),
    }


class BankQuality(unittest.TestCase):
    def test_provision_use_matches_the_disclosed_figure(self):
        q = bank_quality(acb())
        self.assertAlmostEqual(q["ytd"]["used"], 2034.2, places=1)  # BCTC Q3/2026: 2,034.2 tỷ
        self.assertAlmostEqual(q["ytd"]["formation"], 4457.1, places=1)
        self.assertAlmostEqual(q["ytd"]["nplBeforeUsePct"], 1.45, places=2)
        self.assertTrue(q["accelerating"])

    def test_label_follows_balances_in_both_directions(self):
        data = acb()
        self.assertEqual(npl2_meaning(data), "group2to5")
        data["rateBadDebt"] = df(npl2Pct=np.array(G2) / GROSS * 100)
        self.assertEqual(npl2_meaning(data), "group2")
        data["rateBadDebt"] = df(npl2Pct=[9] * 5)
        self.assertIsNone(npl2_meaning(data))
        self.assertIn("Chưa xác định", "\n".join(quality_md(bank_quality(data), {})))

    def test_negative_bridge_and_missing_groups_stay_blank(self):
        data = acb()
        data["loanStructureByQuality"].loc["2026Q2", "loanLossProvision"] = 12000  # STB 2025Q3 pattern
        q = bank_quality(data)
        self.assertTrue(np.isnan(q["rows"]["formation"][3]))
        self.assertTrue(np.isnan(q["ytd"]["formation"]))
        self.assertNotIn("nan", "\n".join(quality_md(q, {})))
        data["loanStructureByQuality"] = data["loanStructureByQuality"].drop(columns="lossLoans")
        self.assertEqual(bank_quality(data), {})
        self.assertEqual(bank_quality({}), {})

    def test_override_hint_only_when_npl_can_still_move(self):
        data = acb()
        self.assertIn("override", "\n".join(quality_md(bank_quality(data), {})))
        data["loanStructure"] = df(totalLoans=np.array(GROSS) / 4)
        text = "\n".join(quality_md(bank_quality(data), {}))
        self.assertIn("ăn mòn", text)
        self.assertNotIn("override", text)

    def test_funding_is_measured_from_year_end(self):
        f = funding_ytd(acb())
        self.assertEqual((f["from"], f["to"]), ("2025Q4", "2026Q3"))
        self.assertAlmostEqual(f["growthPct"]["deposits"], 1.9, places=1)
        self.assertEqual(funding_ytd({}), {})

    def test_core_pre_provision_excludes_other_income(self):
        idx = [f"{y}Q{q}" for y in (2025, 2026) for q in (1, 2, 3)]
        data = {"profitStructure": df(idx, profitBeforeProvision=[100, 100, 103, 110, 110, 120], otherIncome=[0, 0, 3, 0, 0, 20])}
        core = ytd_cumulative(data, "bank")["corePreProvision"]
        self.assertAlmostEqual(core["qYoYPct"], 0)
        self.assertGreater(core["reportedQYoYPct"], 16)


class DividendSplit(unittest.TestCase):
    def event(self, factor, prev, date, before, after, period="2026Q3"):
        act = {"date": date, "factor": factor, "prev_close": prev, "kind": "chưa phân loại"}
        balance_sheet_events({"capital": df(["2026Q2", period], charterCapital=[before, after])}, actions=[act], structure="bank")
        return act["kind"]

    def test_stock_plus_cash(self):
        kind = self.event(1.1605, 26.5, "2026-06-15", 51367, 58044)
        self.assertRegex(kind, r"cổ phiếu ~13% \+ phần còn lại ~(6[6-9]\d|7[0-2]\d) đ/cp")
        self.assertIn("quyền mua", kind)  # a same-day rights issue fits the same factor

    def test_pure_bonus_is_not_split(self):
        self.assertNotIn("phần còn lại", self.event(1.13, 26.5, "2026-07-15", 51367, 58044))

    def test_event_tied_to_an_earlier_rise_is_not_reused(self):  # TCH: 30% rights, then a 5% bonus next quarter
        idx = ["2025Q2", "2025Q3", "2025Q4"]
        acts = [{"date": "2025-08-20", "factor": 1.16, "prev_close": 25.05, "kind": ""}, {"date": "2025-11-21", "factor": 1.049, "prev_close": 21.45, "kind": ""}]
        balance_sheet_events({"capital": df(idx, charterCapital=[6682, 8687, 9121]), "cashFlow": df(idx, financing=[0, 1960, 0])}, actions=acts, structure="bank")
        self.assertIn("quyền mua ~30%", acts[0]["kind"])
        self.assertIn("~5%", acts[1]["kind"])


class GrowthSensitivity(unittest.TestCase):
    def test_every_structure_has_a_ytd_reading(self):
        for structure, revenue in (("nonfinancial", "netRevenue"), ("bank", "totalOperatingIncome"), ("securities", "operatingRevenue")):
            m = {k: {} for k in ("price", "flows", "rs", "valuation", "market", "elite", "sector")}
            m.update(meta={"structure": structure}, fa={"derived": {"netProfitTTMYoYPct": -7.4, "revenueTTMYoYPct": 5.9},
                                                         "ytd": {"netProfitParent": {"yoyPct": 3.7}, revenue: {"yoyPct": 9.2}}})
            self.assertEqual(scorecard(m)["growthSensitivity"]["growthByYTD"], 0, structure)


class NewsIndex(unittest.TestCase):
    def test_title_filter_needs_the_ticker_as_a_word(self):
        self.assertTrue(disclosures.about("Quỹ ngoại rời ACB?", "ACB"))
        self.assertFalse(disclosures.about("ACBS bị phạt", "ACB"))
        self.assertTrue(disclosures.about("Ngân hàng Á Châu phát hành trái phiếu", "ACB", "á châu"))

    def test_numbers_survive_a_second_listing(self):
        a, b = ({"date": "2026-12-01", "title": t, "url": f"https://x/{t}"} for t in "ab")
        with tempfile.TemporaryDirectory() as tmp:
            disclosures.index([a], tmp)
            self.assertEqual([i for i, _ in disclosures.index([b, a], tmp)], [2, 1])
            self.assertEqual(len(json.loads((Path(tmp) / "news.json").read_text())), 2)
            with mock.patch.object(disclosures, "read", side_effect=lambda url: url + "\n" + "n" * 50):
                self.assertEqual(disclosures.main(["read", "2", "--dir", tmp]), 0)
                self.assertTrue((Path(tmp) / "news_2.txt").read_text().startswith("https://x/b"))
                self.assertEqual(disclosures.main(["read", "0", "3", "--dir", tmp]), 1)

    def test_failed_search_is_not_reported_as_empty(self):
        with mock.patch.object(disclosures, "news", side_effect=OSError("offline")):
            self.assertTrue(all(isinstance(v, OSError) for v in disclosures.scan("ACB").values()))


if __name__ == "__main__":
    unittest.main()
