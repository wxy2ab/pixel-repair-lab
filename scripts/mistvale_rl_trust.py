"""Read-only PPO policy audit on the SEARCH menus used to fit a generation."""
import argparse
import hashlib
from pathlib import Path

from mistvale_rl_worker import SCRIPTS, read, save
from mistvale_rl_fit import dataset, make_batch, unpack
from mistvale_rl_numpy import forward
import numpy as np


def _distribution(logp):
    # Renormalize in double precision so very small drift is not dominated
    # by residual float32 errors in the sum of probabilities.
    lp = logp.astype(np.float64)
    lp -= np.logaddexp.reduce(lp, axis=-1, keepdims=True)
    if not np.isfinite(lp).all():
        raise ValueError("Non-finite menu distribution")
    return lp, np.exp(lp)


def _measure(old, new, parts, verify):
    if not parts or any(not seq for seq in parts):
        raise ValueError("Empty decision sequence")
    kl = tv = peak = 0.
    n = changed = 0
    for pos in range(0, len(parts), 8):
        seqs = parts[pos:pos+8]
        batch = make_batch(seqs, old["R"].shape[0])
        active = batch["active"] == 1
        before, values = forward(old, batch)[3:]
        after = forward(new, batch)[3]
        if verify:
            chosen = np.take_along_axis(before, batch["action"][..., None], axis=2)[..., 0]
            saved = np.array([r[8] for seq in seqs for r in seq])
            if not (np.allclose(chosen[active], batch["old"][active], rtol=0, atol=1e-4)
                    and np.allclose(values[active], saved, rtol=0, atol=1e-4)):
                raise ValueError("Parent predictions disagree with rollout")
        lp, p = _distribution(before[active])
        lq, q = _distribution(after[active])
        distances = .5 * np.abs(p - q).sum(axis=1)
        kl += float((p * (lp - lq)).sum())
        changed += int(np.count_nonzero(lp.argmax(axis=1) != lq.argmax(axis=1)))
        tv += float(distances.sum())
        peak = max(peak, float(distances.max()))
        n += len(p)
    return dict(kl=max(0., kl/n), changed=changed/n, tv=tv/n, maxTV=peak, n=n)


def drift(old, new, parts):
    """Full candidate KL(old || new), top-one change rate and total variation.

    Both networks start each recorded truncation window at its logged hidden
    state. Means weight each active decision once, independently of padding.
    """
    return _measure(old, new, parts, False)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def checked_path(base, relative):
    path = (base / relative).resolve()
    if not path.is_relative_to(base):
        raise ValueError("Path outside the SEARCH archive")
    return path


def audit_arm(folder, plan, arm, row, schedule, parent):
    root = folder.parent.parent
    dest = folder / arm
    if (row != read(dest / "result.json") or row["arm"] != arm or row["i"] != int(folder.name)
            or row["parent"] != parent or row["child"] != (dest / "policy.json").relative_to(root).as_posix()):
        raise ValueError(f"Inconsistent policy lineage for {arm}")
    parent_file = checked_path(root, parent)
    parent_hash = digest(parent_file)
    stats = read(dest / "stats.json")
    games = row["games"]
    if (stats["mode"] != "ppo" or not stats["policySignal"] or stats["parent"] != parent_hash
            or stats["episodes"] != len(games) or stats["backend"] != plan["backend"]):
        raise ValueError(f"Wrong parent or learner for {arm}")
    if [[g["j"], g["start"]] for g in games] != schedule:
        raise ValueError(f"Schedule mismatch for {arm}")
    paths, receipts = [], []
    for g in games:
        if g["j"] in plan["reserved"]:
            raise ValueError("Diagnostic map in training")
        path = checked_path(root, g["path"])
        item = read(path / "episode.json")
        meta, data = item["meta"], item["data"]
        if (meta["revision"] != plan["worker"] or path in paths or
                any(g[k] != meta[k] for k in ("j", "seed", "start")) or
                any(g[k] != item["stats"][k] for k in ("j", "n", "prefix", "hash", "winner", "reason")) or
                g["hash"] != data["hash"] or g["winner"] != data["result"]["winner"]):
            raise ValueError(f"Episode mismatch for {arm} on map {g['j']}")
        receipts.append(dict(j=g["j"], episode=digest(path / "episode.json"), observations=item["digest"]))
        paths.append(path)
    model = read(parent_file)
    old, new = unpack(model), unpack(read(dest / "policy.json"))
    if any(old[k].shape != new[k].shape or not np.isfinite(new[k]).all() for k in old):
        raise ValueError(f"Invalid child network for {arm}")
    # dataset checks the original JS model digest, gzip digest, trace seats,
    # command indices and number of decisions of each unmodified episode.
    rows, parts = dataset(paths, model, False)
    if len(rows) != row["n"] or sum(r[4] for r in rows) != stats["positive"]:
        raise ValueError(f"Decision or reward mismatch for {arm}")
    result = _measure(old, new, parts, True)
    return dict(**result, parent=parent_hash, child=digest(dest / "policy.json"),
                optimizer=digest(dest / "optimizer.npz"), stats=digest(dest / "stats.json"),
                episodes=receipts)


def audit(folder):
    folder = Path(folder).resolve()
    loop = folder.parent
    i = int(folder.name)
    plan = read(loop / "plan.json")
    if (i < 0 or plan["split"] != "search" or plan["variant"] != loop.name
            or plan["worker"] != loop.parent.name):
        raise ValueError("Expected a SEARCH loop generation")
    summary = read(folder / "summary.json")
    schedule = read(folder / "schedule.json")
    if set(summary) != set(plan["arms"]) or set(schedule) != set(summary):
        raise ValueError("Missing arm")
    previous = read(loop / str(i-1) / "summary.json") if i else {}
    arms, skipped = {}, []
    for arm in plan["arms"]:
        row = summary[arm]
        parent = previous[arm]["child"] if i else plan["parents"][arm]
        if not row["signal"]:
            if row["child"] != parent or row["parent"] != parent:
                raise ValueError("Untrained arm changed policy")
            skipped.append(arm)
            continue
        arms[arm] = audit_arm(folder, plan, arm, row, schedule[arm], parent)
    files = ("trust", "fit", "numpy", "worker")
    version = hashlib.sha256(b"".join((SCRIPTS / f"mistvale_rl_{k}.py").read_bytes() for k in files)).hexdigest()
    report = dict(version=version, split="search", generation=i, plan=digest(loop / "plan.json"),
                  summary=digest(folder / "summary.json"), schedule=digest(folder / "schedule.json"),
                  scope="Full archived candidate distributions at logged window starts. Decision-weighted.",
                  arms=arms, skipped=skipped)
    out = folder / ("trust-" + version[:16] + ".json")
    save(out, report)
    return out, report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("generation", type=Path)
    out, report = audit(parser.parse_args().generation)
    print(out)
    for arm, group in report["arms"].items():
        print(arm, {k: v for k, v in group.items() if k != "episodes"})
    print("No update", report["skipped"])
