"""Run a GameFactory Motion configuration with an optional mesh, without GPU inference."""
import argparse
import json
from pathlib import Path

from operators.gen_motion.operator import GenMotionOperator


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("config", type=Path, help="Motion JSON containing a skeleton or rigging settings")
    parser.add_argument("output", type=Path, help="New or empty directory for this clip")
    parser.add_argument("--mesh", type=Path, help="Target mesh for rigging and skinning")
    args = parser.parse_args()
    out = args.output.resolve()
    if out.exists() and (not out.is_dir() or any(out.iterdir())):
        parser.error(f"Choose an empty output directory to avoid replacing files in {out}")
    task = {
        "task_type": "vibe",
        "task_id": "clip",
        "config": json.loads(args.config.read_text(encoding="utf-8-sig")),
    }
    if args.mesh:
        task["target_mesh_path"] = str(args.mesh.resolve(strict=True))
    out.mkdir(parents=True, exist_ok=True)
    result = GenMotionOperator(output_dir=str(out)).run(task)
    for name, path in result.items():
        if name.endswith("_path") and path:
            print(f"{name} = {path}")
    report = json.loads(Path(result["vibe_report_path"]).read_text(encoding="utf-8"))
    if report["metrics"]["failures"]:
        raise SystemExit(f"Motion quality checks failed. Review {result['vibe_report_path']}")
    for name, flag in (("rig_report_path", "ok"), ("skin_report_path", "passed")):
        if result.get(name) and not json.loads(Path(result[name]).read_text(encoding="utf-8"))[flag]:
            raise SystemExit(f"Check failed. Review {result[name]}")


if __name__ == "__main__":
    main()
