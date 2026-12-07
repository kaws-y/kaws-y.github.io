#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fetch_ruankao.py — 抓取中国计算机技术职业资格网（ruankao.org.cn）的考试与报名通知

流程：抓首页 → 解析「通知公告/工作动态」条目（日期+标题+链接）
     → 按关键词过滤（报名/考试安排/准考证/成绩…）→ 抓详情页提取中文日期区间
     → 输出结构化 JSON（docs/ruankao/notices.json）

特性：仅标准库（urllib+re）、限速 1s/请求、超时重试退避、正则容错解析。
用法：python tools/fetch_ruankao.py [-o 输出路径]
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

BASE = "https://www.ruankao.org.cn"
OUT_DEFAULT = "docs/ruankao/notices.json"

# 命中任一关键词即认为与「考试/报名时间」相关
KEYWORDS = [
    "考试安排", "工作安排", "报名时间", "报名", "考试时间", "准考证",
    "成绩查询", "成绩", "批次安排", "批次", "合格标准", "考试通告",
    "模拟练习", "考试大纲",
]

# 请求头：模拟常规浏览器，避免被简单 UA 过滤拦截
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"
    ),
    "Accept-Language": "zh-CN,zh;q=0.9",
}

FETCH_INTERVAL = 1.0   # 两次请求之间的间隔（秒），礼貌爬取
TIMEOUT = 15           # 单请求超时（秒）
RETRIES = 2            # 失败重试次数


# ---------------------------------------------------------------- 基础抓取
def fetch(url: str) -> str:
    """抓取 URL 并返回解码后的 HTML 文本（限速 + 重试退避 + charset 自适应）。"""
    last_err = None
    for attempt in range(RETRIES + 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
                raw = resp.read()
                charset = "utf-8"
                m = re.search(r"charset=([\w-]+)", resp.headers.get("Content-Type", ""))
                if m:
                    charset = m.group(1)
                time.sleep(FETCH_INTERVAL)  # 礼貌限速
                return raw.decode(charset, errors="replace")
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            last_err = e
            if attempt < RETRIES:
                time.sleep(2 * (attempt + 1))  # 指数退避
    print(f"[WARN] fetch failed: {url} ({last_err})", file=sys.stderr)
    return ""


# ---------------------------------------------------------------- 解析逻辑
# 首页通知条目的常见结构（不同 CMS 略有差异，正则兼容两种排布）：
#   <li>...<span>2026-11-26</span><a href="/xx/xx.html">标题</a></li>
#   <a href="...">标题</a> ... 2026-11-26
# 策略：遍历所有 <a>，取其文本；再在该标签「前 300 字符」中就近找日期。
A_TAG_RE = re.compile(r'<a\b[^>]*?href="([^"#]+)"[^>]*>(.*?)</a>', re.S | re.I)
DATE_RE = re.compile(r"20\d{2}-\d{1,2}-\d{1,2}")
STRIP_RE = re.compile(r"<[^>]+>")
# 匹配「2027年5月22日至(2027年)5月23日」及单日
CN_DATE_RE = re.compile(
    r"(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日"
    r"(?:\s*[至到~—-]\s*(?:(20\d{2})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日)?"
)


def clean_text(fragment: str) -> str:
    """去掉标签、压缩空白，得到纯文本。"""
    return re.sub(r"\s+", " ", STRIP_RE.sub("", fragment)).strip()


def absolutize(href: str) -> str:
    """把相对链接补全为绝对 URL。"""
    if href.startswith("//"):
        return "https:" + href
    if href.startswith("http"):
        return href
    return BASE + (href if href.startswith("/") else "/" + href)


def parse_homepage(html: str) -> list:
    """提取所有「就近带日期」的链接条目（通知/工作动态列表项）。"""
    entries, seen = [], set()
    for m in A_TAG_RE.finditer(html):
        href, title = m.group(1), clean_text(m.group(2))
        # 过滤：太短的（导航/图标）、javascript: 链接
        if len(title) < 6 or href.startswith("javascript"):
            continue
        # 日期优先取 <a> 内文本，否则回看标签前 300 字符（列表项日期常在链接外）
        d = DATE_RE.search(title) or DATE_RE.search(
            html[max(0, m.start() - 300): m.start()])
        if not d:
            continue
        url = absolutize(href)
        if (url, title) in seen:
            continue
        seen.add((url, title))
        entries.append({"title": title, "date": d.group(0), "url": url})
    return entries


def extract_dates(html: str) -> list:
    """详情页正文中提取中文日期/区间，如 '2027年5月22日至5月23日'。"""
    body = re.sub(r"<(script|style)\b.*?</\1>", " ", html, flags=re.S | re.I)
    body = STRIP_RE.sub(" ", body)
    out = []
    for m in CN_DATE_RE.finditer(body):
        s = f"{m.group(1)}年{int(m.group(2))}月{int(m.group(3))}日"
        if m.group(5):  # 区间终点（年份缺省时与起点同年）
            s += f"至{m.group(4) or m.group(1)}年{int(m.group(5))}月{int(m.group(6))}日"
        if s not in out:
            out.append(s)
    return out


def extract_summary(html: str, limit: int = 300) -> str:
    """提取详情页纯文本前 N 字作为摘要。"""
    body = re.sub(r"<(script|style)\b.*?</\1>", " ", html, flags=re.S | re.I)
    return re.sub(r"\s+", " ", STRIP_RE.sub(" ", body)).strip()[:limit]


# ---------------------------------------------------------------- 主流程
def main() -> int:
    ap = argparse.ArgumentParser(description="抓取软考官网考试/报名通知")
    ap.add_argument("-o", "--output", default=OUT_DEFAULT, help="输出 JSON 路径")
    args = ap.parse_args()

    print(f"[1/3] fetching homepage: {BASE}")
    home = fetch(BASE)
    if not home:
        print("[ERROR] homepage unreachable", file=sys.stderr)
        return 1

    entries = parse_homepage(home)
    print(f"[2/3] {len(entries)} dated entries found; filtering keywords...")
    matched = []
    for e in entries:
        hits = [k for k in KEYWORDS if k in e["title"]]
        if not hits:
            continue
        detail_html = fetch(e["url"])  # 逐条抓详情（已限速）
        # 详情页正文头部带真实发布日期（「标题 YYYY-MM-DD 来源：」），
        # 优先采用，修正首页回看日期可能串行的问题
        detail_text = extract_summary(detail_html, 1000)
        d = DATE_RE.search(detail_text)
        if d:
            e["date"] = d.group(0)
        e.update({
            "keywords": hits,
            "dates": extract_dates(detail_html),
            "summary": extract_summary(detail_html),
        })
        matched.append(e)
        print(f"      + {e['date']} {e['title']}  [{','.join(hits)}]")

    result = {
        "source": BASE,
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "count": len(matched),
        "notices": matched,
    }
    os.makedirs(os.path.dirname(args.output) or ".", exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(f"[3/3] wrote {len(matched)} notices -> {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
