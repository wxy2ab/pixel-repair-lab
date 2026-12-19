"""Optional PyTorch BPTT for mistvale-rl-actor.mjs. The caller owns the optimizer."""
import os

import numpy as np
import torch


def gradient(weights, batch, bc, clip=0.2, entropy=0.01):
    """Return active-frame mean metrics and row-major float32 gradients.

    Each row starts at its own fixed initial hidden vector. Right padding
    never contributes a decision, loss, recurrent input or gradient.
    """
    device = torch.device(os.environ.get("MISTVALE_RL_DEVICE", "cuda"))
    active = batch["active"]
    valid = active == 1
    if active.ndim != 2 or not valid.any() or not np.array_equal(active, valid):
        raise ValueError("Expected at least one decision and a binary active mask")
    if (valid[:, 1:] & ~valid[:, :-1]).any():
        raise ValueError("Expected right-padded trajectories")

    # Exclude empty action rows before gather/log_softmax, including when a
    # producer stores -1 for the action in a padded frame.
    full = valid.all()
    def frames(key):
        data = batch[key]
        return data.reshape((-1, *data.shape[2:])) if full else data[valid]

    actions, bias = frames("action"), frames("bias")
    if ((actions < 0) | (actions >= bias.shape[1])).any():
        raise ValueError("Invalid action index")
    if (bias[np.arange(len(actions)), actions] <= -1e9).any():
        raise ValueError("Chosen action is masked")

    def tensor(x, dtype=torch.float32):
        return torch.as_tensor(x, dtype=dtype, device=device)

    with torch.enable_grad():
        params = {k: tensor(weights[k]).requires_grad_() for k in ("W", "R", "K", "V", "F")}
        x = batch["x"] if full else np.where(valid[..., None], batch["x"], np.float32(0))
        hidden = tensor(batch["h"])
        states = []
        for projected in (tensor(x) @ params["W"]).unbind(dim=1):
            hidden = torch.tanh(projected + hidden @ params["R"])
            states.append(hidden)
        flat = torch.stack(states, dim=1).flatten(0, 1)
        if not full:
            flat = flat.index_select(0, tensor(np.flatnonzero(valid), torch.long))
        z = torch.nn.functional.pad(flat, (1, 0), value=1.0)
        context = z @ params["K"]
        embedded = torch.tanh(tensor(frames("f")) @ params["F"])
        logits = torch.bmm(embedded, context.unsqueeze(-1)).squeeze(-1) + tensor(bias)
        logp = torch.log_softmax(logits, dim=-1)
        chosen = logp.gather(1, tensor(actions, torch.long)[:, None]).squeeze(1)
        ent = -(logp.exp() * logp).sum(dim=1).mean()
        prediction = torch.sigmoid(z @ params["V"]).squeeze(-1)
        value = (prediction - tensor(frames("return"))).square().mean()

        if bc:
            policy = -chosen.mean()
            kl = frac = policy.new_zeros(())
        else:
            logratio = chosen - tensor(frames("old"))
            ratio = logratio.exp()
            adv = tensor(frames("adv"))
            clipped = ratio.clamp(1 - clip, 1 + clip)
            policy = -torch.minimum(ratio * adv, clipped * adv).mean()
            with torch.no_grad():
                kl = ((ratio - 1) - logratio).mean()
                frac = ((ratio - 1).abs() > clip).float().mean()
        loss = policy + 0.5 * value - entropy * ent
        gradients = torch.autograd.grad(loss, tuple(params.values()))

    names = ("loss", "policy", "value", "entropy", "kl", "clipfrac")
    stats = dict(zip(names, torch.stack((loss, policy, value, ent, kl, frac)).detach().cpu().tolist()))
    grads = {k: g.detach().contiguous().cpu().numpy() for k, g in zip(params, gradients)}
    if not np.isfinite(list(stats.values())).all() or not all(np.isfinite(g).all() for g in grads.values()):
        raise FloatingPointError("Non-finite RL loss or gradient")
    return stats, grads
