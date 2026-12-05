#!/usr/bin/env python3
"""Create a consistent online backup of the SQLite database.

SQLite's backup API copies the database while it is in use, so this can run
against a live API container. Old backups are pruned with --keep.
"""

from __future__ import annotations

import argparse
import os
import sqlite3
import sys
import time
from contextlib import closing
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def default_database() -> Path:
    raw = os.getenv("DATABASE_PATH", "instance/quiet_exchange.db")
    path = Path(raw)
    return path if path.is_absolute() else BACKEND_ROOT / path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", default=str(default_database()), help="source SQLite file")
    parser.add_argument("--output", default=str(BACKEND_ROOT / "backups"), help="backup directory")
    parser.add_argument("--keep", type=int, default=14, help="number of backups to retain (0 keeps all)")
    args = parser.parse_args()

    source = Path(args.database)
    if not source.exists():
        print(f"database not found: {source}", file=sys.stderr)
        return 1

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    destination = output / f"{source.stem}-{time.strftime('%Y%m%d-%H%M%S')}.db"

    with closing(sqlite3.connect(str(source), timeout=10)) as src, closing(sqlite3.connect(str(destination))) as dst:
        src.backup(dst)

    if args.keep > 0:
        backups = sorted(output.glob(f"{source.stem}-*.db"), key=lambda item: item.stat().st_mtime, reverse=True)
        for old in backups[args.keep:]:
            old.unlink(missing_ok=True)

    print(destination)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
