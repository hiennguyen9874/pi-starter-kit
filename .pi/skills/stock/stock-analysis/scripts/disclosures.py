"""Find dated news and transcribe scanned filings for any ticker.

CLI (stdlib only):  python disclosures.py scan ACB "Á Châu" --dir <workdir>/evidence   # every topic, numbered index
                    python disclosures.py read 3 7 12 --dir <workdir>/evidence         # by index number, or a URL
                    python disclosures.py news "<query>" ["<query>" ...] --dir <workdir>/evidence [--days 365]
Kernel:             pages = await transcribe(harness, "evidence/bctc.pdf", range(5, 11))
"""
import argparse
import asyncio
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import gzip
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import tempfile
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126 Safari/537.36"}
PROMPT = """Chép nguyên văn trang báo cáo tài chính tiếng Việt này thành văn bản.
- Bảng: mỗi dòng một hàng, các ô ngăn bằng " | "; giữ mã số, thuyết minh và mọi chữ số đúng như ảnh.
- Số trong ngoặc đơn là số âm: giữ nguyên ngoặc. Ô trống ghi "-". Chữ số không đọc được ghi "?".
- Giữ tiêu đề, kỳ kế toán, đơn vị tính và số trang. Chỉ trả nội dung trang."""


def fetch(url, data=None):
    headers = {**UA, **({"Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"} if data else {})}
    with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=30) as r:
        raw = r.read()
        if raw[:2] == b"\x1f\x8b":  # some publishers gzip without being asked
            raw = gzip.decompress(raw)
        return raw.decode(r.headers.get_content_charset() or "utf-8", "replace")


def news(query, days=365):
    """Google News RSS, newest first. Titles locate events; open the article before citing it."""
    root = ET.fromstring(fetch("https://news.google.com/rss/search?hl=vi&gl=VN&ceid=VN:vi&q=" + urllib.parse.quote(query)))
    since, rows = datetime.now(timezone.utc) - timedelta(days=days), []
    for item in root.iter("item"):
        when = parsedate_to_datetime(item.findtext("pubDate"))
        if when >= since:
            rows.append({"date": when.date().isoformat(), "title": item.findtext("title"), "url": item.findtext("link")})
    return sorted(rows, key=lambda r: r["date"], reverse=True)


TOPICS = {
    "KQKD & kế hoạch": ["lợi nhuận quý", "kế hoạch lợi nhuận đại hội cổ đông"],
    "Quyền & phát hành": ["cổ tức ngày đăng ký cuối cùng", "phát hành cổ phiếu tăng vốn"],
    "M&A, thoái vốn": ["mua lại công ty con thoái vốn"],
    "Nợ & trái phiếu": ["trái phiếu khoản vay", "xếp hạng tín nhiệm"],
    "Thanh tra, xử phạt": ["kết luận thanh tra", "xử phạt vi phạm"],
    "Lãnh đạo": ["bổ nhiệm từ nhiệm"],
    "Nội bộ & cổ đông lớn": ["đăng ký mua bán cổ phiếu người nội bộ", "cổ đông lớn quỹ ngoại"],
    "Rổ chỉ số": ["ETF cơ cấu danh mục"],
    "Dự báo CTCK": ["giá mục tiêu khuyến nghị"],
}


def about(title, symbol, name=""):
    """Google matches loosely; keep titles naming the ticker as a word, or the company."""
    return bool(re.search(rf"(?<!\w){re.escape(symbol)}(?!\w)", title)) or bool(name and name.casefold() in title.casefold())


def index(rows, folder):
    """Append unseen rows to <folder>/news.json and number them, so a listing never carries 400-character links."""
    path = Path(folder) / "news.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    book = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    at = {r["title"]: i for i, r in enumerate(book)}
    out = []
    for row in rows:
        if row["title"] not in at:
            at[row["title"]] = len(book)
            book.append(row)
        out.append((at[row["title"]] + 1, row))
    path.write_text(json.dumps(book, ensure_ascii=False, indent=1), encoding="utf-8")
    return out


def scan(symbol, name="", days=365, per_query=6):
    """{topic: rows}; an empty list means nothing found, an exception means the search failed.
    The cap is per query, so a burst of fresh stories on one query cannot push another query's older event out."""
    seen, out = set(), {}
    for topic, queries in TOPICS.items():
        rows, error = [], None
        for q in queries:
            try:
                rows += [r for r in news(f"{symbol} {q}", days) if about(r["title"], symbol, name) and r["title"] not in seen][:per_query]
            except Exception as exc:  # one failed query must not hide the other topics
                error = exc
        fresh = sorted({r["title"]: r for r in rows}.values(), key=lambda r: r["date"], reverse=True)
        seen.update(r["title"] for r in fresh)
        out[topic] = error if error and not rows else fresh
    return out


def resolve(url):
    """Google News links hide the publisher URL behind a signed RPC."""
    if "news.google.com" not in url:
        return url
    page, article = fetch(url), urllib.parse.urlparse(url).path.rsplit("/", 1)[-1]
    ts, sig = (re.search(rf'data-n-a-{k}="([^"]+)"', page) for k in ("ts", "sg"))
    if not ts or not sig:
        raise ValueError("Google News did not expose the article signature; search the title on the publisher's site")
    inner = json.dumps(["garturlreq", [["X", "X", ["X", "X"], None, None, 1, 1, "US:en", None, 1, None, None, None, None, None, 0, 1],
                                       "X", "X", 1, [1, 1, 1], 1, 1, None, 0, 0, None, 0], article, int(ts[1]), sig[1]])
    body = urllib.parse.urlencode({"f.req": json.dumps([[["Fbv4je", inner]]])}).encode()
    reply = fetch("https://news.google.com/_/DotsSplashUi/data/batchexecute", body)
    return json.loads(json.loads(reply.split("\n\n", 1)[1])[0][2])[1]


class _Text(HTMLParser):
    INLINE = {"a", "b", "strong", "em", "i", "u", "span", "font", "sup", "sub"}
    SKIP = {"script", "style", "nav", "footer", "noscript"}

    def __init__(self):
        super().__init__()
        self.skip, self.lines = 0, [""]

    def handle_starttag(self, tag, attrs):
        self.skip += tag in self.SKIP
        if tag not in self.INLINE:
            self.lines.append("")

    def handle_endtag(self, tag):
        self.skip -= tag in self.SKIP and self.skip > 0
        if tag not in self.INLINE:
            self.lines.append("")

    def handle_data(self, data):
        if not self.skip:
            self.lines[-1] += data


def read(url):
    """Publisher URL plus sentence-length blocks and table cells holding digits; menus drop out."""
    url = resolve(url)
    parser = _Text()
    parser.feed(fetch(url))
    lines = [re.sub(r"\s+", " ", line).strip() for line in parser.lines]
    lines = [line for line in lines if len(line) >= 40 or re.search(r"\d", line)]
    if sum(map(len, lines)) < 500:
        raise ValueError(f"Almost no text at {url}: likely rendered by JavaScript; use another publisher")
    return url + "\n" + "\n".join(lines)


async def transcribe(harness, pdf, pages, dpi=120, prompt=PROMPT):
    """Scanned PDF pages -> {page: text}, cached in <pdf stem>.pages.json beside the PDF.

    Uses at most one model call per page (100 per Cell). Failed pages are returned as exceptions and not cached, so a
    rerun retries only those. Transcription can misread digits: tie totals before using a number.
    """
    pdf = Path(pdf)
    cache = pdf.with_suffix(".pages.json")
    done = json.loads(cache.read_text(encoding="utf-8")) if cache.exists() else {}
    pages = list(pages)
    todo = [p for p in pages if str(p) not in done]
    if len(todo) > 100:
        raise ValueError(f"{len(todo)} pages exceed the 100-call Cell budget; pass fewer pages")
    failed = {}
    with tempfile.TemporaryDirectory() as tmp:
        async def one(p):
            out = Path(tmp) / str(p)
            await asyncio.to_thread(subprocess.run, ["pdftoppm", "-r", str(dpi), "-f", str(p), "-l", str(p), "-singlefile",
                                                     "-png", str(pdf), str(out)], check=True, capture_output=True)
            return await harness.ask(prompt, images=[f"{out}.png"])
        for p, text in zip(todo, await asyncio.gather(*map(one, todo), return_exceptions=True)):
            if isinstance(text, Exception):
                failed[p] = text
            else:
                done[str(p)] = text
    cache.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
    return {p: failed.get(p, done.get(str(p))) for p in pages}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("scan")
    s.add_argument("symbol")
    s.add_argument("name", nargs="?", default="")
    n = sub.add_parser("news")
    n.add_argument("query", nargs="+")
    r = sub.add_parser("read")
    r.add_argument("ref", nargs="+", help="URL, or numbers from a scan/news listing made with the same --dir")
    r.add_argument("--chars", type=int, default=5000, help="characters printed per article; the full text goes to --dir")
    for x in (s, n):
        x.add_argument("--days", type=int, default=365)
    for x in (s, n, r):
        x.add_argument("--dir", required=x is s)
    args = ap.parse_args(argv)
    if args.cmd == "scan":
        for topic, rows in scan(args.symbol.upper(), args.name, args.days).items():
            print(f"## {topic}" + (f": LỖI TÌM KIẾM {rows}" if isinstance(rows, Exception) else "" if rows else ": không tìm thấy"))
            for i, row in index([] if isinstance(rows, Exception) else rows, args.dir):
                print(i, row["date"], row["title"], sep=" | ")
    elif args.cmd == "news":
        rows = list({row["title"]: row for text in args.query for row in news(text, args.days)}.values())
        if args.dir:
            for i, row in index(rows, args.dir):
                print(i, row["date"], row["title"], sep=" | ")
        else:
            for row in rows:
                print(row["date"], row["title"], row["url"], sep=" | ")
    else:
        if any(ref.isdigit() for ref in args.ref) and not args.dir:
            ap.error("reading by number needs --dir")
        failed = 0
        for ref in args.ref:
            try:
                url = ref
                if ref.isdigit():
                    book = json.loads((Path(args.dir) / "news.json").read_text(encoding="utf-8"))
                    if not 1 <= int(ref) <= len(book):
                        raise ValueError(f"chỉ mục có {len(book)} tin")
                    url = book[int(ref) - 1]["url"]
                text = read(url)
            except Exception as exc:
                failed += 1
                print(f"===== {ref}: KHÔNG ĐỌC ĐƯỢC — {exc}")
                continue
            saved = ""
            if args.dir:
                stem = ref if ref.isdigit() else re.sub(r"\W+", "-", url.split("//")[-1])[:60]
                out = Path(args.dir) / f"news_{stem}.txt"
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_text(text, encoding="utf-8")
                saved = f" · {out}"
            cut = f"\n[… còn {len(text) - args.chars:,} ký tự]" if len(text) > args.chars else ""
            print(f"===== {ref}{saved}\n{text[:args.chars]}{cut}")
        return 1 if failed else 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
