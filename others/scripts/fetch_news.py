#!/usr/bin/env python3
"""Aggregate AI news from public RSS/Atom feeds into others/ai-news/news.json.
Standard library only. Runs in GitHub Actions (see .github/workflows/others-data.yml).
Each item keeps: title, link, source, published time, a SHORT snippet taken from the feed's own
description (max ~220 chars, HTML stripped) and a category guess. Full articles are never copied."""
import json, re, sys, html, hashlib, urllib.request, xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "ai-news" / "news.json"
UA = "Mozilla/5.0 (compatible; PortfolioAINewsBot/1.0; +https://osmanworks.github.io/Usman-Portfolio/)"
# (source name, url, only_ai_filter)  only_ai_filter=True for general tech feeds
FEEDS = [
    ("OpenAI", "https://openai.com/news/rss.xml", False),
    ("Google DeepMind", "https://deepmind.google/blog/rss.xml", False),
    ("Hugging Face", "https://huggingface.co/blog/feed.xml", False),
    ("MIT Technology Review", "https://www.technologyreview.com/topic/artificial-intelligence/feed", False),
    ("The Verge", "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", False),
    ("TechCrunch", "https://techcrunch.com/category/artificial-intelligence/feed/", False),
    ("Ars Technica", "https://arstechnica.com/ai/feed/", False),
    ("AWS Machine Learning", "https://aws.amazon.com/blogs/machine-learning/feed/", False),
    ("Wired", "https://www.wired.com/feed/tag/ai/latest/rss", False),
    ("Hacker News", "https://hnrss.org/newest?q=AI+OR+LLM+OR+OpenAI+OR+Anthropic&points=150", False),
    ("Import AI", "https://importai.substack.com/feed", False),
    ("NVIDIA Blog", "https://blogs.nvidia.com/feed/", True),
    ("Microsoft AI", "https://blogs.microsoft.com/ai/feed/", False),
    ("VentureBeat", "https://venturebeat.com/category/ai/feed/", False),
]
AI_RX = re.compile(r"\b(ai|a\.i\.|llm|gpt|openai|anthropic|claude|gemini|model|machine learning|neural|chatbot|agent|generative|deep learning|copilot|nvidia)\b", re.I)
CATS = [
    ("policy", r"\b(regulat|law|act\b|policy|government|senate|congress|eu ai|ban|lawsuit|court|copyright|safety institute|executive order|privacy|antitrust)\b"),
    ("research", r"\b(paper|research|study|benchmark|arxiv|researchers|dataset|scientists|technique|reasoning|alignment|interpretab)\b"),
    ("business", r"\b(funding|raises|valuation|acquir|acquisition|revenue|ipo|investors|billion|million|startup|partnership|stock|earnings|profit|layoff|hiring)\b"),
    ("models", r"\b(gpt|claude|gemini|llama|mistral|grok|qwen|deepseek|model|release[sd]?|launch(es|ed)?|open[- ]source|weights|sora|veo|diffusion)\b"),
    ("tools", r"\b(app|tool|feature|plugin|api|sdk|copilot|assistant|agent|extension|update|integrat|workflow|developer|platform)\b"),
]
STOP = set("the a an and or of to in for on with at by from is are was be as it its this that new how why what ai your you our can will says".split())

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read()

def strip(s):
    s = re.sub(r"<(script|style).*?</\1>", " ", s or "", flags=re.S | re.I)
    s = html.unescape(re.sub(r"<[^>]+>", " ", s))
    return re.sub(r"\s+", " ", s).strip()

def parse_date(s):
    if not s: return None
    s = s.strip()
    try:
        d = parsedate_to_datetime(s)
    except Exception:
        try: d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except Exception: return None
    if d.tzinfo is None: d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc)

def local(tag): return tag.rsplit("}", 1)[-1]

def parse(xml_bytes):
    root = ET.fromstring(xml_bytes)
    items = []
    for el in root.iter():
        t = local(el.tag)
        if t not in ("item", "entry"): continue
        d = {}
        for c in el:
            k = local(c.tag)
            if k == "link":
                d["link"] = c.attrib.get("href") or (c.text or "").strip() if "link" not in d or c.attrib.get("rel") == "alternate" else d["link"]
            elif k in ("title", "description", "summary", "pubDate", "published", "updated", "date", "encoded", "content"):
                d.setdefault(k, c.text or "")
        items.append(d)
    return items

def snippet(d, title):
    raw = d.get("description") or d.get("summary") or ""
    s = strip(raw)
    if not s:
        s = strip(d.get("encoded") or d.get("content") or "")
    s = re.sub(r"\s*(The post .*? appeared first on .*|Read more.*|Continue reading.*|Comments)$", "", s, flags=re.I)
    if s.lower().startswith(title.lower()[:40]): s = s[len(title):].strip(" -:|")
    if len(s) > 220:
        cut = s[:220]; sp = cut.rfind(" ")
        s = cut[: sp if sp > 120 else 220].rstrip(",;:- ") + "..."
    return s

def categorize(text):
    for name, rx in CATS:
        if re.search(rx, text, re.I): return name
    return "tools"

def norm_title(t):
    w = [x for x in re.findall(r"[a-z0-9]+", t.lower()) if x not in STOP]
    return set(w)

def main():
    now = datetime.now(timezone.utc); cutoff = now - timedelta(days=14)
    out, status = [], []
    for name, url, filt in FEEDS:
        try:
            items = parse(fetch(url)); n = 0
            for d in items[:40]:
                title = strip(d.get("title")); link = (d.get("link") or "").strip()
                if not title or not link.startswith("http"): continue
                if filt and not AI_RX.search(title + " " + strip(d.get("description") or "")): continue
                dt = parse_date(d.get("pubDate") or d.get("published") or d.get("updated") or d.get("date"))
                if not dt or dt < cutoff or dt > now + timedelta(hours=2): continue
                sn = snippet(d, title)
                out.append({"id": hashlib.sha1(link.encode()).hexdigest()[:12], "title": title[:200], "url": link, "source": name, "published": dt.isoformat(), "summary": sn,
                            "category": categorize(title + " " + sn), "readMins": max(1, round(len(strip(d.get("encoded") or d.get("content") or d.get("description") or "").split()) / 220)) if (d.get("encoded") or d.get("content")) else None})
                n += 1
            status.append({"source": name, "ok": True, "items": n})
        except Exception as e:
            status.append({"source": name, "ok": False, "error": str(e)[:120]})
            print("FEED FAILED", name, e, file=sys.stderr)
    # dedupe: same URL, or very similar titles (Jaccard >= .6)
    out.sort(key=lambda x: x["published"], reverse=True)
    kept, sets, seen = [], [], set()
    for it in out:
        key = it["url"].split("?")[0].rstrip("/")
        if key in seen: continue
        ts = norm_title(it["title"]); dup = None
        for i, s in enumerate(sets):
            if ts and s and len(ts & s) / len(ts | s) >= 0.6: dup = i; break
        if dup is not None:
            kept[dup].setdefault("also", []).append({"source": it["source"], "url": it["url"]}); continue
        seen.add(key); kept.append(it); sets.append(ts)
    # trending: stories covered by several sources, plus Hacker News items and freshness
    for it in kept:
        it["trend"] = len(it.get("also", [])) * 3 + (2 if it["source"] == "Hacker News" else 0) + max(0, 2 - (now - datetime.fromisoformat(it["published"])).total_seconds() / 3600 / 12)
    kept = kept[:250]
    ok = sum(1 for s in status if s["ok"])
    if not kept and OUT.exists():
        print("No items fetched; keeping previous news.json", file=sys.stderr); return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"updated": now.isoformat(), "feedsOk": ok, "feedsTotal": len(FEEDS), "sources": status, "items": kept}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {len(kept)} items from {ok}/{len(FEEDS)} feeds")
    return 0

if __name__ == "__main__":
    sys.exit(main())
