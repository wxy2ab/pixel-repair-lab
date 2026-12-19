"""Read-only verification for the 2026-12-19 Mistvale transfer."""

import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "training/mistvale/handoff-20261219.json"


def verify_file(path, expected):
    with path.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest()
    if actual != expected:
        raise ValueError(f"SHA-256 mismatch for {path}\nexpected {expected}\nactual   {actual}")


def verify_restore(index):
    # Delay the NumPy dependency until after the ZIP can be verified.
    from mistvale_rl_worker import stamp
    from mistvale_rl_zone import load

    version = stamp()
    if version != index["rlVersion"]:
        raise ValueError(
            f"RL source bytes differ ({version}). Restore the original scripts and "
            "games/mistvale JS files from the ZIP in a clean checkout, preserving line endings."
        )
    print("RL source version", version)
    for name, sha in index["assets"].items():
        verify_file(ROOT / name, sha)
    for report in index["reports"].values():
        path = ROOT / report["path"]
        verify_file(path, report["sha256"])
        if json.loads(path.read_bytes()) != report["data"]:
            raise ValueError(f"Report content differs from index for {path}")
    print(f"Verified {len(index['assets'])} assets and {len(index['reports'])} reports")

    zone = index["reports"]["zone180"]["data"]
    _, x, _, _, maps = load(zone["through"])
    if len(x) != zone["n"] or len(set(maps)) != zone["through"]:
        raise ValueError("Incomplete SEARCH landing data")
    print(f"Verified {len(maps)} SEARCH maps and {len(x)} landings")

    # Check progress only. Never open the unfinished DEV results.
    arena = ROOT / index["arena"]
    games = sum(1 for _ in (arena / "games").glob("*.json.gz"))
    done = sum(1 for _ in arena.glob("done-*.json"))
    if done < index["completedMaps"] or games < index["games"]:
        raise ValueError(f"Incomplete DEV archive ({done} maps, {games} games)")
    print(f"DEV progress only: {done} maps, {games} games")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--zip", type=Path, help="Check the ZIP itself before extraction")
    args = parser.parse_args()
    index = json.loads(INDEX.read_bytes())
    if args.zip:
        verify_file(args.zip, index["sha256"])
        print(f"Verified {args.zip} by SHA-256")
    else:
        verify_restore(index)


if __name__ == "__main__":
    main()
