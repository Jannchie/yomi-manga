# /// script
# requires-python = ">=3.11"
# dependencies = ["arthash==0.6.2", "pillow>=11"]
# ///
"""One-off: fill manga_meta.cover_hash for manga synced before cover hashes existed.

Reads each cover through the server's image cache (the 480x720 WebP thumbnail the list page
uses), which is far faster than pulling the original from B2. The codec and the 32x48 thumb
must match packages/api/src/lib/cover-hash.ts.

    uv run scripts/backfill-cover-hash.py --db /opt/yomi/db/data.db
"""

from __future__ import annotations

import argparse
import base64
import io
import sqlite3
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlencode

from arthash import Codec, encode
from PIL import Image

CODEC = Codec.circle(n=24)
THUMB = (32, 48)


def cover_url(endpoint: str, path: str) -> str:
    # Same query shape (and key order) the cache warmer uses, so cached thumbnails are hit.
    params = {"fit": "cover", "format": "webp", "h": "720", "path": path, "q": "75", "w": "480"}
    return f"{endpoint}?{urlencode(sorted(params.items()))}"


def compute_hash(endpoint: str, path: str, timeout: float) -> tuple[str, str]:
    url = cover_url(endpoint, path)
    with urllib.request.urlopen(url, timeout=timeout) as response:
        cache = response.headers.get("X-Img-Cache", "-")
        data = response.read()
    with Image.open(io.BytesIO(data)) as image:
        thumb = image.convert("RGB").resize(THUMB, Image.Resampling.LANCZOS)
    hash_bytes = encode(thumb, CODEC)
    return base64.urlsafe_b64encode(hash_bytes).rstrip(b"=").decode("ascii"), cache


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Fill manga_meta.cover_hash from cached cover thumbnails."
    )
    parser.add_argument("--db", default="/opt/yomi/db/data.db")
    parser.add_argument("--endpoint", default="http://127.0.0.1:8082/api/image")
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--limit", type=int, default=0, help="only process this many (0 = all)")
    parser.add_argument("--timeout", type=float, default=120)
    parser.add_argument("--dry-run", action="store_true", help="compute but do not write")
    args = parser.parse_args()

    db = sqlite3.connect(args.db, timeout=60)
    db.execute("PRAGMA busy_timeout = 60000")
    columns = {row[1] for row in db.execute("PRAGMA table_info('manga_meta')")}
    if "cover_hash" not in columns:
        # Same migration the API runs on start; harmless if it lands first.
        db.execute("ALTER TABLE manga_meta ADD COLUMN cover_hash TEXT")
        db.commit()

    query = """
        SELECT m.id, d.path FROM manga_meta m
        JOIN manga_data d ON d.manga_id = m.id AND d.page_index = 0
        WHERE m.cover_hash IS NULL
        ORDER BY m.published_at IS NULL, m.published_at DESC, m.id DESC
    """
    rows = db.execute(query).fetchall()
    if args.limit:
        rows = rows[: args.limit]
    total = len(rows)
    print(f"{total} manga without cover hash", flush=True)

    done = failed = 0
    cache_stats: dict[str, int] = {}
    pending: list[tuple[str, int]] = []
    started = time.monotonic()

    def flush() -> None:
        if pending and not args.dry_run:
            # Only fill still-empty rows: a sync may have written a fresher hash meanwhile.
            db.executemany(
                "UPDATE manga_meta SET cover_hash = ? WHERE id = ? AND cover_hash IS NULL", pending
            )
            db.commit()
        pending.clear()

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {
            pool.submit(compute_hash, args.endpoint, path, args.timeout): (manga_id, path)
            for manga_id, path in rows
        }
        for future in as_completed(futures):
            manga_id, path = futures[future]
            try:
                cover_hash, cache = future.result()
            except Exception as error:  # noqa: BLE001 — report and keep going
                failed += 1
                print(f"failed {manga_id} {path}: {error}", file=sys.stderr, flush=True)
                continue
            cache_stats[cache] = cache_stats.get(cache, 0) + 1
            pending.append((cover_hash, manga_id))
            done += 1
            if len(pending) >= 200:
                flush()
            if (done + failed) % 500 == 0:
                rate = (done + failed) / (time.monotonic() - started)
                print(
                    f"{done + failed}/{total} ok={done} failed={failed} "
                    f"{rate:.1f}/s cache={cache_stats}",
                    flush=True,
                )
    flush()

    elapsed = time.monotonic() - started
    print(f"finished: ok={done} failed={failed} in {elapsed:.0f}s cache={cache_stats}", flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
