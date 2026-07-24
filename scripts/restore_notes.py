"""Restore notes from a JSON file produced by backup_notes.py into a running
instance. Re-ingests each note's text (embeddings are recomputed fresh, since
they're deterministic for the same model + text) — cluster_id from the
backup is ignored; run POST /cluster afterward if you want topics again.

Usage:
    python scripts/restore_notes.py backup.json --api-base https://your-backend.onrender.com \
        --auth username:password
"""

import argparse
import base64
import json
import urllib.error
import urllib.request
from pathlib import Path


def restore_notes(backup_path: Path, api_base: str, auth: str | None) -> None:
    notes = json.loads(backup_path.read_text(encoding="utf-8"))

    headers = {"Content-Type": "application/json"}
    if auth:
        token = base64.b64encode(auth.encode()).decode()
        headers["Authorization"] = f"Basic {token}"

    restored, failed = 0, 0
    for note in notes:
        body = json.dumps({"text": note["text"]}).encode("utf-8")
        request = urllib.request.Request(
            f"{api_base}/notes", data=body, headers=headers, method="POST"
        )
        try:
            with urllib.request.urlopen(request) as response:
                result = json.loads(response.read().decode("utf-8"))
                print(f"restored #{result['id']}")
                restored += 1
        except urllib.error.URLError as exc:
            print(f"FAILED to restore a note: {exc}")
            failed += 1

    print(f"\n{restored} restored, {failed} failed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backup_file", type=Path)
    parser.add_argument("--api-base", required=True)
    parser.add_argument("--auth", help="username:password, if the instance requires it")
    args = parser.parse_args()
    restore_notes(args.backup_file, args.api_base, args.auth)
