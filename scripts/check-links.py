#!/usr/bin/env python3
"""Check internal links in a built Jekyll site.

usage: check-links.py [SITE_DIR] [--site-url https://example.github.io]

Every href/src that points inside the site must resolve to a file in SITE_DIR
(`/foo/` -> foo/index.html, `/foo` -> foo, foo.html or foo/index.html).
Same-page and cross-page #fragments must match an id/name in the target page.
External links are ignored.
"""
import argparse
import html.parser
import pathlib
import posixpath
import sys
import urllib.parse

ATTRS = {"a": "href", "link": "href", "img": "src", "script": "src",
         "source": "src", "iframe": "src", "video": "src", "audio": "src"}
SKIP_SCHEMES = ("mailto:", "tel:", "javascript:", "data:", "blob:")
# Generated at runtime or intentionally not part of the static output.
IGNORE_FILES = {"offline.html"}


class Page(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links, self.ids = [], set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for k in ("id", "name"):
            if a.get(k):
                self.ids.add(a[k])
        attr = ATTRS.get(tag)
        if attr and a.get(attr) and not (tag == "link" and a.get("rel") in ("preconnect", "dns-prefetch")):
            self.links.append((self.getpos()[0], a[attr].strip()))


def resolve(root, path):
    rel = path.lstrip("/")
    cands = [rel] if not rel or rel.endswith("/") else [rel, rel + ".html", rel + "/index.html"]
    cands = [c + "index.html" if c.endswith("/") or not c else c for c in cands]
    for c in cands:
        f = root / c
        if f.is_file():
            return f
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("site", nargs="?", default="_site")
    ap.add_argument("--site-url", default="")
    args = ap.parse_args()
    root = pathlib.Path(args.site).resolve()
    site = urllib.parse.urlsplit(args.site_url) if args.site_url else None

    pages, cache = sorted(root.rglob("*.html")), {}

    def parse(f):
        if f not in cache:
            p = Page()
            p.feed(f.read_text(encoding="utf-8", errors="replace"))
            cache[f] = p
        return cache[f]

    errors = 0
    for f in pages:
        rel = f.relative_to(root).as_posix()
        if rel in IGNORE_FILES:
            continue
        base = "/" + rel
        for line, raw in parse(f).links:
            if raw.startswith(SKIP_SCHEMES) or "{{" in raw or "{%" in raw:
                continue
            u = urllib.parse.urlsplit(raw)
            if u.scheme or u.netloc:
                if not site or u.netloc != site.netloc:
                    continue
            path = urllib.parse.unquote(u.path)
            if not path:
                target = f
            else:
                path = posixpath.normpath(posixpath.join(posixpath.dirname(base), path)) + ("/" if path.endswith("/") else "")
                target = resolve(root, path)
                if not target:
                    print(f"::error file={rel},line={line}::broken link {raw}")
                    errors += 1
                    continue
            frag = urllib.parse.unquote(u.fragment)
            if frag and target.suffix == ".html" and frag not in parse(target).ids:
                print(f"::error file={rel},line={line}::missing anchor {raw}")
                errors += 1

    print(f"checked {len(pages)} pages, {errors} broken link(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
