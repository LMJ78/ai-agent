"""把 documents.file_path 从开发机的 Windows 绝对路径改成服务器项目内路径。

用法（在服务器项目根目录、已停 API 的情况下）：
    python scripts/relocate_document_paths.py --apply

它会做三件事：
1. 把反斜杠统一成正斜杠；
2. 从路径里找到 `/data/`，只保留 data 后面的部分；
3. 拼成 <项目根>/data/...，确认文件存在后才写回数据库。

先不加 --apply 跑一次，看看 missing 有多少，再决定是否写回。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.db.base import SessionLocal  # noqa: E402
from app.db.models import Document  # noqa: E402


def target_for(raw: str) -> Path | None:
    normalized = raw.replace("\\", "/")
    marker = "/data/"
    index = normalized.lower().find(marker)
    if index < 0:
        return None
    relative = normalized[index + len(marker):].lstrip("/")
    if not relative:
        return None
    return (ROOT / "data" / relative).resolve()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="真正写回数据库")
    args = parser.parse_args()

    changed = 0
    missing: list[tuple[int, str, str]] = []
    skipped: list[tuple[int, str]] = []

    with SessionLocal() as db:
        documents = db.query(Document).order_by(Document.id).all()
        for doc in documents:
            target = target_for(doc.file_path or "")
            if target is None:
                skipped.append((doc.id, doc.filename))
                continue
            if not target.is_file():
                missing.append((doc.id, doc.filename, str(target)))
                continue

            new_path = target.as_posix()
            if doc.file_path != new_path:
                changed += 1
                if args.apply:
                    doc.file_path = new_path

        if args.apply:
            db.commit()

    print(f"documents: {len(documents)}")
    print(f"{'updated' if args.apply else 'would update'}: {changed}")
    print(f"missing files: {len(missing)}")
    for doc_id, filename, target in missing[:20]:
        print(f"  [{doc_id}] {filename} -> {target}")
    if len(missing) > 20:
        print(f"  ... 还有 {len(missing) - 20} 条")

    if skipped:
        print(f"skipped (路径里没有 /data/): {len(skipped)}")
        for doc_id, filename in skipped[:10]:
            print(f"  [{doc_id}] {filename}")

    if missing:
        print("\n有文件没找到：先把 data/uploads、data/course_materials 完整上传，再重跑。")
        return 1
    if not args.apply:
        print("\n这是预演，没有写数据库。确认后再加 --apply。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
