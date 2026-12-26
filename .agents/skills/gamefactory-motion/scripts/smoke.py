"""Offline GameFactory Motion check. Run with the GameFactory Python environment."""
import argparse
import json
from pathlib import Path
import sys

import numpy as np
import trimesh


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path, help="GameFactory-3A checkout")
    parser.add_argument("output", type=Path, help="Directory for the test mesh, motion, and QA reports")
    args = parser.parse_args()
    sys.path.insert(0, str(args.repo.resolve()))
    from operators.gen_motion.operator import GenMotionOperator
    from operators.gen_motion.funcs.vibe_motion_utils.motion_utils.asset import accessor, read_glb
    from test.test_vibe_rigging import motion_config

    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    # A closed, unrigged spring antenna. The upstream fixture fits three joints from two views.
    profile = [(0, -1), (.30, -1), (.30, -.88), (.15, -.84)]
    profile += [(.12, y) for y in np.linspace(-.7, .55, 18)]
    profile += [(.18, .60), (.22, .70), (.22, .80), (.16, .94), (.08, .99), (0, 1)]
    antenna = trimesh.creation.revolve(profile, sections=16)
    antenna.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, [1, 0, 0]))
    source = out / "antenna.obj"
    antenna.export(source)

    config = motion_config(fitted=True, skinned=True)
    config["rhythm"].update(duration=2, fps=24)
    config["export"]["glb"]["interpolation"] = "LINEAR"
    config["program"]["action"] = "antenna_sway"
    config["program"]["parts"]["support"].update(operator="rotation", params={
        "space": "parent", "weights": [0, 1, 0],
        "pitch": {"initial": 0}, "twist": {"initial": 0},
        "roll": {"keys": [0, .5, 1, 1.5, 2], "values": [0, 30, 0, -30, 0]},
    })
    (out / "antenna.json").write_text(json.dumps(config, indent=2), encoding="utf-8")
    # The upstream auto-mapper looks for human hips. This mechanical rig has a single chain.
    bones = ["spine.0", "spine.1", "spine.2"]
    mapping = {
        "root_bones": {"source": bones[0], "puppeteer": bones[0]},
        "bone_map": {name: name for name in bones},
        "retarget_chains": {},
    }
    (out / "mapping.json").write_text(json.dumps(mapping, indent=2), encoding="utf-8")
    result = GenMotionOperator(output_dir=str(out)).run({
        "task_type": "vibe", "task_id": "sway", "target_mesh_path": str(source), "config": config,
    })

    def report(kind):
        return json.loads(Path(result[kind + "_report_path"]).read_text(encoding="utf-8"))

    rig, skin, motion = report("rig"), report("skin"), report("vibe")
    if not rig["ok"] or not skin["passed"] or motion["metrics"]["failures"]:
        raise RuntimeError(f"Check rig, skin and motion reports under {out}")
    frames = motion["export"]["frames_checked"]
    bvh = Path(result["motion_bvh_path"]).read_text(encoding="utf-8")
    rows = bvh.split("MOTION", 1)[1].strip().splitlines()[2:]
    poses = np.array([row.split() for row in rows], dtype=float)
    if frames != 49 or len(rows) != frames or not np.isfinite(poses).all() or np.ptp(poses, axis=0).max() < 1:
        raise ValueError("Missing or static BVH animation")

    glb = Path(result["animated_glb_path"])
    doc, data = read_glb(glb.read_bytes())
    attrs = doc["meshes"][0]["primitives"][0]["attributes"]
    weights = accessor(doc, data, attrs["WEIGHTS_0"])
    if not np.allclose(weights.sum(axis=1), 1) or len(doc["skins"][0]["joints"]) != 3:
        raise ValueError("Invalid GLB skin")
    anim = doc["animations"][0]
    rotations = [accessor(doc, data, anim["samplers"][c["sampler"]]["output"])
                 for c in anim["channels"] if c["target"]["path"] == "rotation"]
    if max(np.ptp(q, axis=0).max() for q in rotations) < .1:
        raise ValueError("Static GLB animation")
    print(f"Motion OK: {len(weights)} vertices, {frames} frames, {glb}")


if __name__ == "__main__":
    main()
