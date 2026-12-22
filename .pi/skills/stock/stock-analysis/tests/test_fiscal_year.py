"""Fiscal-year detection and windows (TCH 01/04-31/03, HSG 01/10-30/09), and disclosure helpers."""
import asyncio
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import disclosures
from analyze import ytd_cumulative
from cashflow_checks import evidence_bridge, fiscal_crosscheck, fiscal_position, fiscal_quarters, fiscal_shift, fiscal_span


def frames(shift, years=("2023", "2024", "2025")):
    idx = pd.period_range("2022Q1", "2026Q3", freq="Q").astype(str)
    s = pd.Series([100 + 7 * i + (i * i * 13) % 31 for i in range(len(idx))], index=idx, dtype=float)
    annual = pd.Series({y: s[fiscal_quarters(y, shift)].sum() for y in years})
    q = {"businessResultQuarter": pd.DataFrame({"netRevenue": s, "netProfitParent": s / 10}), "cashFlow": pd.DataFrame({"operating": s})}
    y = {"businessResultQuarter": pd.DataFrame({"netRevenue": annual}), "cashFlow": pd.DataFrame({"operating": annual})}
    return q, y


class FiscalYearTests(unittest.TestCase):
    def test_detects_shift_and_clears_false_conflicts(self):
        for shift, span in ((0, "01/01–31/12"), (1, "01/04–31/03"), (2, "01/07–30/06"), (-1, "01/10–30/09")):
            with self.subTest(shift=shift):
                q, y = frames(shift)
                self.assertEqual(fiscal_shift(q, y), shift)
                self.assertEqual(fiscal_span(shift), span)
                checks = fiscal_crosscheck(q, y, "2026Q3", shift)["checks"]
                self.assertTrue(checks)
                self.assertFalse(any(c["mismatch"] for c in checks))

    def test_one_matching_year_or_missing_revenue_stays_calendar(self):
        self.assertEqual(fiscal_shift(*frames(1, ("2025",))), 0)
        self.assertEqual(fiscal_shift({}, {}), 0)

    def test_ytd_stays_inside_one_fiscal_year(self):
        q, _ = frames(1)
        s = q["businessResultQuarter"]["netRevenue"]
        row = ytd_cumulative(q, shift=1)["netRevenue"]
        self.assertEqual(row["label"], "6T niên độ 2026")
        self.assertAlmostEqual(row["value"], s[["2026Q2", "2026Q3"]].sum())
        self.assertAlmostEqual(row["prev"], s[["2025Q2", "2025Q3"]].sum())
        self.assertEqual(ytd_cumulative(q)["netRevenue"]["label"], "9T/2026")

    def test_zero_filled_year_is_missing_and_real_conflict_survives(self):
        q, y = frames(1)
        y["cashFlow"].loc["2025", "operating"] = 0
        rec = fiscal_crosscheck(q, y, "2026Q3", 1)
        self.assertNotIn(2025, {c["year"] for c in rec["checks"]})
        self.assertEqual(rec["missingYears"], [2025])
        y["cashFlow"].loc["2025", "operating"] = 1
        rec = fiscal_crosscheck(q, y, "2026Q3", 1)
        self.assertEqual(rec["suspect"], {"currentTTM": ["operating"], "priorTTM": ["operating"]})

    def test_evidence_keys_are_period_end_quarters(self):
        rows = {"2026Q3": -3086.92, "2026Q1": 2029.98, "2025Q3": 1559.16}
        data = {"symbol": "TCH", "unit": "bil", "scope": "consolidated", "basis": "lũy kế niên độ", "periods": {
            k: {"source": "BCTC", "publishedDate": "2026-11-27", "operating": v} for k, v in rows.items()}}
        with TemporaryDirectory() as wd:
            f = Path(wd) / "e.json"
            f.write_text(json.dumps(data), encoding="utf-8")
            out = evidence_bridge(f, "TCH", "2026Q3", "2026-12-21", 1)
        self.assertAlmostEqual(out["currentTTM"]["operating"], -2616.10)
        self.assertEqual(out["currentQ"], {})
        self.assertEqual(fiscal_position("2026Q1", 1), (2025, 4))


class DisclosureTests(unittest.TestCase):
    def test_transcribe_caches_success_and_retries_failure(self):
        class Harness:
            calls = 0

            async def ask(self, prompt, images):
                self.calls += 1
                if self.calls == 1:
                    raise RuntimeError("busy")
                return "trang"
        h = Harness()
        with TemporaryDirectory() as wd, patch.object(disclosures.subprocess, "run"):
            pdf = Path(wd) / "a.pdf"
            first = asyncio.run(disclosures.transcribe(h, pdf, [1]))
            self.assertIsInstance(first[1], RuntimeError)
            self.assertEqual(asyncio.run(disclosures.transcribe(h, pdf, [1])), {1: "trang"})
            asyncio.run(disclosures.transcribe(h, pdf, [1]))
            self.assertEqual(h.calls, 2)

    def test_read_keeps_article_and_rejects_empty_shell(self):
        body = "<script>x=1</script><div>" + "Doanh thu <b>quý</b> tăng mạnh so với cùng kỳ năm trước. " * 12 + "</div><td>1.234</td>"
        with patch.object(disclosures, "fetch", return_value=body):
            text = disclosures.read("https://example.com/a")
        self.assertIn("Doanh thu quý tăng", text)
        self.assertIn("1.234", text)
        self.assertNotIn("x=1", text)
        with patch.object(disclosures, "fetch", return_value="<div>Menu</div>"), self.assertRaises(ValueError):
            disclosures.read("https://example.com/a")


if __name__ == "__main__":
    unittest.main()
