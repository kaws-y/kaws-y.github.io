#!/usr/bin/env python3
"""Validate the 软考 question bank in _data/ruankao_quiz/*.yml.

Checks: required fields, unique ids, 4 options, valid answer letters,
non-empty stem/explanation, and that the linked chapter document exists.
"""
import pathlib
import sys

try:
    import yaml
except ImportError:  # pragma: no cover
    sys.exit("PyYAML is required: pip install pyyaml")

ROOT = pathlib.Path(__file__).resolve().parent.parent
QUIZ_DIR = ROOT / "_data" / "ruankao_quiz"
LETTERS = "ABCD"


def main() -> int:
    errors, ids, chapters, total = [], {}, {}, 0
    files = sorted(QUIZ_DIR.glob("*.yml"))
    if not files:
        print("no quiz files found, skipping")
        return 0
    for path in files:
        rel = path.relative_to(ROOT).as_posix()
        try:
            data = yaml.safe_load(path.read_text(encoding="utf-8"))
        except yaml.YAMLError as exc:
            errors.append(f"{rel}: invalid YAML: {exc}")
            continue
        if not isinstance(data, dict):
            errors.append(f"{rel}: top level must be a mapping")
            continue
        ch = data.get("chapter")
        if not isinstance(ch, int):
            errors.append(f"{rel}: 'chapter' must be an integer")
        elif ch in chapters:
            errors.append(f"{rel}: chapter {ch} duplicates {chapters[ch]}")
        else:
            chapters[ch] = rel
        if not str(data.get("title") or "").strip():
            errors.append(f"{rel}: missing 'title'")
        doc = data.get("doc")
        if not doc or not (ROOT / doc).is_file():
            errors.append(f"{rel}: 'doc' file not found: {doc}")
        qs = data.get("questions")
        if not isinstance(qs, list) or not qs:
            errors.append(f"{rel}: 'questions' must be a non-empty list")
            continue
        for i, q in enumerate(qs, 1):
            where = f"{rel} #{i}"
            if not isinstance(q, dict):
                errors.append(f"{where}: question must be a mapping")
                continue
            qid = q.get("id")
            where = f"{rel} {qid or '#' + str(i)}"
            if not qid:
                errors.append(f"{where}: missing 'id'")
            elif qid in ids:
                errors.append(f"{where}: duplicate id (also in {ids[qid]})")
            else:
                ids[qid] = rel
            if q.get("level", 1) not in (1, 2, 3):
                errors.append(f"{where}: 'level' must be 1, 2 or 3")
            for key in ("q", "explain"):
                if not str(q.get(key) or "").strip():
                    errors.append(f"{where}: empty '{key}'")
            opts = q.get("options")
            if not isinstance(opts, list) or len(opts) != 4 or not all(str(o).strip() for o in opts):
                errors.append(f"{where}: 'options' must be 4 non-empty strings")
            ans = q.get("answer")
            letters = ans if isinstance(ans, list) else [ans]
            if not letters or any(a not in LETTERS for a in letters) or len(set(letters)) != len(letters):
                errors.append(f"{where}: invalid 'answer' {ans!r}")
            total += 1
    for e in errors:
        print(f"::error::{e}" if "GITHUB_ACTIONS" in __import__("os").environ else e)
    print(f"{len(files)} files, {total} questions, {len(errors)} error(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
