#!/usr/bin/env python3
"""Fail on empty or malformed posts / knowledge-base docs.

Checks every _posts/*.md and docs/**/*.md (except the excluded wiki dir):
  * file starts with a YAML front matter block
  * front matter has a non-empty `title`
  * body has at least MIN_CHARS non-whitespace characters

Paths listed in scripts/content-allowlist.txt are reported but do not fail.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MIN_CHARS = 50
SKIP_DIRS = ("docs/架构师知识库/wiki/",)
ALLOWLIST = ROOT / "scripts" / "content-allowlist.txt"

FM_RE = re.compile(r"\A---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|\Z)(.*)\Z", re.S)
TITLE_RE = re.compile(r"^title:[ \t]*(.*)$", re.M)


def load_allowlist():
    if not ALLOWLIST.exists():
        return set()
    lines = ALLOWLIST.read_text(encoding="utf-8").splitlines()
    return {l.strip() for l in lines if l.strip() and not l.lstrip().startswith("#")}


def check(path):
    text = path.read_text(encoding="utf-8-sig")
    m = FM_RE.match(text)
    if not m:
        return "missing front matter"
    title = TITLE_RE.search(m.group(1))
    if not title or not title.group(1).strip().strip("'\""):
        return "missing title"
    body = re.sub(r"\s+", "", m.group(2))
    if len(body) < MIN_CHARS:
        return f"body too short ({len(body)} < {MIN_CHARS} chars)"
    return None


def main():
    allow = load_allowlist()
    files = sorted(ROOT.glob("_posts/*.md")) + sorted(ROOT.glob("docs/**/*.md"))
    errors, warned, checked = [], [], 0
    for f in files:
        rel = f.relative_to(ROOT).as_posix()
        if rel.startswith(SKIP_DIRS):
            continue
        checked += 1
        problem = check(f)
        if not problem:
            continue
        (warned if rel in allow else errors).append((rel, problem))

    for rel, problem in warned:
        print(f"::warning file={rel}::allowlisted, {problem}")
    for rel, problem in errors:
        print(f"::error file={rel}::{problem}")
    print(f"checked {checked} files, {len(errors)} error(s), {len(warned)} allowlisted")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
