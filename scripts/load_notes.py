"""Bulk-ingest every .txt file in a folder as a note via the running API.

Usage:
    python scripts/load_notes.py <folder> [--api-base http://127.0.0.1:8000]
"""

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path


def load_notes(folder: Path, api_base: str) -> None:
    files = sorted(folder.glob("*.txt"))
    if not files:
        print(f"No .txt files found in {folder}")
        sys.exit(1)

    ingested, failed = 0, 0
    for path in files:
        text = path.read_text(encoding="utf-8").strip()
        if not text:
            continue
        body = json.dumps({"text": text}).encode("utf-8")
        request = urllib.request.Request(
            f"{api_base}/notes",
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request) as response:
                result = json.load(response)
                print(f"ingested #{result['id']}: {path.name}")
                ingested += 1
        except urllib.error.URLError as exc:
            print(f"FAILED {path.name}: {exc}")
            failed += 1

    print(f"\n{ingested} ingested, {failed} failed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Folder of .txt files to ingest as notes")
    parser.add_argument("--api-base", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    load_notes(args.folder, args.api_base)
