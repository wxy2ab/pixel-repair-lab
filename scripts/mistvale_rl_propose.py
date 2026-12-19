"""Fit one conditional logit within each command kind on frozen SEARCH menus."""
import base64
import gzip
import hashlib
import io
import json
from collections import defaultdict
from pathlib import Path

from mistvale_rl_worker import HOME, WARM, read, save
import numpy as np

REVISION = "698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc"
KINDS = ("end", "move", "attack", "skill", "promote", "levelHero", "talent", "bond",
         "learn", "order", "recruit", "hireHero", "use", "equip", "unequip", "economy")
WIDTH = 171
TRAIN = (102, 94, 53, 48, 49)


def action_key(a):
    return {k: v for k, v in a.items() if v or k not in ("z", "attack")}


def choice(event, trace, cap):
    """Feature differences from the teacher. Ignore other kinds and all state fields."""
    i, k, r = event["i"], event["k"], event["r"]
    opts, chosen = event["options"], event["chosen"]
    if not (0 <= i < len(trace) and 0 <= chosen < len(opts) and 1 < len(opts) <= cap):
        raise ValueError("Invalid teacher index")
    seat, turn, command = trace[i]
    if (seat, turn) != (k, r) or action_key(opts[chosen]) != action_key(command):
        raise ValueError("Teacher does not match the archived command")
    kind = command["kind"]
    col = 1 + KINDS.index(kind)
    x = np.frombuffer(base64.b64decode(event["f"], validate=True), "<f4").reshape(len(opts), WIDTH)
    same = np.array([a["kind"] == kind for a in opts])
    if not np.array_equal(x[:, col], same) or not np.isfinite(x[same]).all():
        raise ValueError("Invalid candidate features")
    if same.sum() == 1:
        return kind, None
    same[chosen] = False
    return kind, np.vstack((np.zeros(WIDTH), x[same].astype(float) - x[chosen]))


def load(root):
    plan = read(root / "schedule.json")
    if (plan["split"], plan["version"], plan["warm"]) != ("search", REVISION, WARM) or tuple(WARM[:-1]) != TRAIN:
        raise ValueError("Unexpected SEARCH archive")
    groups, totals, receipts = defaultdict(list), defaultdict(int), {}
    for j in TRAIN:
        d = root / "history" / str(j)
        archive = (d / "episode.json").read_bytes()
        episode = json.loads(archive)
        meta = episode["meta"]
        data = (d / "observations.gz").read_bytes()
        checksum = hashlib.sha256(b'"' + base64.b64encode(data) + b'"').hexdigest()
        if (meta["mode"], meta["revision"], meta["j"], meta["cap"], episode["digest"]) != (
                "bc", REVISION, j, plan["cap"], checksum):
            raise ValueError(f"Invalid SEARCH episode {j}")
        receipts[str(j)] = dict(episode=hashlib.sha256(archive).hexdigest(), observations=checksum)
        seen = set()
        with gzip.GzipFile(fileobj=io.BytesIO(data)) as stream:
            for line in stream:
                event = json.loads(line)
                kind, rows = choice(event, episode["data"]["trace"], meta["cap"])
                if event["i"] in seen:
                    raise ValueError("Repeated teacher decision")
                seen.add(event["i"])
                totals[kind] += 1
                if rows is not None:
                    groups[kind].append(rows)
        if len(seen) != episode["stats"]["n"]:
            raise ValueError("Incomplete teacher menus")
    return groups, totals, receipts


def fit(choices, ridge=4.):
    """Ragged softmax, per-feature scaling and damped Newton steps. Row 0 is the teacher."""
    out = np.zeros(WIDTH)
    if not choices:
        return out
    sizes = np.array([len(q) for q in choices])
    starts = np.cumsum(sizes) - sizes
    x = np.concatenate(choices)
    live = np.any(x != 0, axis=0)
    if not live.any():
        return out
    x = x[:, live]
    scale = np.maximum(.125, np.sqrt(np.mean(x*x, axis=0)))
    x /= scale
    w = np.zeros(x.shape[1])

    def evaluate(beta):
        logits = x @ beta
        top = np.maximum.reduceat(logits, starts)
        mass = np.exp(logits - np.repeat(top, sizes))
        sums = np.add.reduceat(mass, starts)
        loss = (top + np.log(sums)).sum() + .5*ridge*(beta @ beta)
        return loss, mass / np.repeat(sums, sizes)

    loss, prob = evaluate(w)
    for _ in range(25):
        weighted = x * prob[:, None]
        means = np.add.reduceat(weighted, starts, axis=0)
        grad = means.sum(axis=0) + ridge*w
        hess = x.T @ weighted - means.T @ means + ridge*np.eye(len(w))
        step = np.linalg.solve(hess, grad)
        gain = grad @ step
        if gain < 1e-9:
            break
        for power in range(20):
            rate = .5**power
            candidate = w - rate*step
            new_loss, new_prob = evaluate(candidate)
            if new_loss <= loss - 1e-4*rate*gain:
                w, loss, prob = candidate, new_loss, new_prob
                break
        else:
            raise ArithmeticError("No descent in conditional logit")
    out[live] = w / scale
    return out


def metrics(choices, w):
    """Tie-averaged inclusion in archived, sampled same-kind menus only."""
    if not choices:
        return {"contested": 0}
    rows = []
    for x in choices:
        scores = x @ w
        high = np.count_nonzero(scores > 1e-10)
        tied = np.count_nonzero(np.abs(scores) <= 1e-10)
        nll = np.logaddexp.reduce(scores)
        rows.append([len(x), np.log(len(x)), nll] + [
            v for k in (1, 3, 8) for v in (min(1., k / len(x)), np.clip((k-high)/tied, 0, 1))])
    fields = ("candidates", "randomNll", "nll", "random1", "top1", "random3", "top3", "random8", "top8")
    return dict(contested=len(rows), **dict(zip(fields, np.mean(rows, axis=0).round(6).tolist())))


def train():
    root = HOME / REVISION
    groups, totals, receipts = load(root)
    source = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    manifest = dict(revision=REVISION, source=source, receipts=receipts)
    fingerprint = hashlib.sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()
    out = root / ("proposal-" + fingerprint[:16])
    weights, reports = {}, {}
    for kind in KINDS:
        w = fit(groups[kind])
        weights[kind] = w.tolist()
        reports[kind] = dict(decisions=totals[kind], **metrics(groups[kind], w))
    save(out / "policy.json", dict(format=1, split="search", width=WIDTH, train=TRAIN,
                                   fingerprint=fingerprint, weights=weights))
    save(out / "stats.json", dict(**manifest, fingerprint=fingerprint, train=TRAIN,
                                  scope="In-sample teacher-included same-kind alternatives", byKind=reports))
    print(out / "policy.json")
    print(json.dumps(reports, allow_nan=False))
    return out


if __name__ == "__main__":
    train()
