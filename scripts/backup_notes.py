"""Back up every note from a running instance to a local JSON file.

Exists because free hosting tiers (e.g. Render's free web service) don't
reliably guarantee the SQLite file survives every redeploy. Run this before
pushing changes to a deployed backend, and after, to restore if needed.

Usage:
    python scripts/backup_notes.py --api-base https://your-backend.onrender.com \
        --auth username:password --out backup.json
"""

import argparse
import base64
import json
import urllib.error
import urllib.request
from pathlib import Path


def backup_notes(api_base: str, out_path: Path, auth: str | None) -> None:
    headers = {}
    if auth:
        token = base64.b64encode(auth.encode()).decode()
        headers["Authorization"] = f"Basic {token}"

    request = urllib.request.Request(f"{api_base}/notes", headers=headers)
    try:
        with urllib.request.urlopen(request) as response:
            notes = json.loads(response.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        print(f"Failed to fetch notes: {exc}")
        raise SystemExit(1)

    out_path.write_text(json.dumps(notes, indent=2), encoding="utf-8")
    print(f"Backed up {len(notes)} notes to {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-base", required=True)
    parser.add_argument("--auth", help="username:password, if the instance requires it")
    parser.add_argument("--out", type=Path, default=Path("backup.json"))
    args = parser.parse_args()
    backup_notes(args.api_base, args.out, args.auth)
