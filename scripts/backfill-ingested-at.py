"""One-off: fill manga_meta.ingested_at for manga synced before the column existed.

The ingest date is the mtime of the manga's first image (page_index 0): the crawler's
download time, which the upload to B2 preserved. Directory mtimes on the mount are all
2000-01-01, so they are not used. Mirrors readIngestedAt in packages/api/src/scripts/sync.ts.

    python3 scripts/backfill-ingested-at.py --db /opt/yomi/db/data.db --root /mnt/hmanga
"""

from __future__ import annotations

import argparse
import os
import sqlite3
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed


def read_mtime_ms(root: str, path: str) -> int:
    return round(os.stat(os.path.join(root, path)).st_mtime_ns / 1_000_000)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Fill manga_meta.ingested_at from the first image's mtime."
    )
    parser.add_argument("--db", default="/opt/yomi/db/data.db")
    parser.add_argument("--root", default="/mnt/hmanga")
    parser.add_argument("--workers", type=int, default=16)
    parser.add_argument("--limit", type=int, default=0, help="only process this many (0 = all)")
    parser.add_argument("--dry-run", action="store_true", help="read but do not write")
    args = parser.parse_args()

    db = sqlite3.connect(args.db, timeout=60)
    db.execute("PRAGMA busy_timeout = 60000")
    columns = {row[1] for row in db.execute("PRAGMA table_info('manga_meta')")}
    has_column = "ingested_at" in columns
    if not has_column and not args.dry_run:
        # Same migration the API runs on start; harmless if it lands first.
        db.execute("ALTER TABLE manga_meta ADD COLUMN ingested_at INTEGER")
        db.commit()
        has_column = True

    where = "WHERE m.ingested_at IS NULL" if has_column else ""
    rows = db.execute(
        f"""
        SELECT m.id, d.path FROM manga_meta m
        JOIN manga_data d ON d.manga_id = m.id AND d.page_index = 0
        {where}
        """
    ).fetchall()
    if args.limit:
        rows = rows[: args.limit]
    total = len(rows)
    print(f"{total} manga without ingested_at", flush=True)

    done = failed = 0
    pending: list[tuple[int, int]] = []
    started = time.monotonic()

    def flush() -> None:
        if pending and not args.dry_run:
            # A sync may have set it meanwhile; never overwrite.
            db.executemany(
                "UPDATE manga_meta SET ingested_at = ? WHERE id = ? AND ingested_at IS NULL",
                pending,
            )
            db.commit()
        pending.clear()

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {
            pool.submit(read_mtime_ms, args.root, path): (manga_id, path) for manga_id, path in rows
        }
        for future in as_completed(futures):
            manga_id, path = futures[future]
            try:
                mtime = future.result()
            except OSError as error:
                failed += 1
                print(f"failed {manga_id} {path}: {error}", file=sys.stderr, flush=True)
                continue
            if args.dry_run and done < 5:
                stamp = time.strftime("%Y-%m-%d %H:%M", time.localtime(mtime / 1000))
                print(f"{manga_id} {stamp} {path}", flush=True)
            pending.append((mtime, manga_id))
            done += 1
            if len(pending) >= 500:
                flush()
            if (done + failed) % 2000 == 0:
                rate = (done + failed) / (time.monotonic() - started)
                print(f"{done + failed}/{total} ok={done} failed={failed} {rate:.0f}/s", flush=True)
    flush()

    print(f"finished: ok={done} failed={failed} in {time.monotonic() - started:.0f}s", flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
