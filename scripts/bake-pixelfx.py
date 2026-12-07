"""Bake local one-shot sprite strips. Run with Python/Pillow and a checkout of
https://github.com/patch-gg/pixelfx at 5294518ce7c72e48b6100a744596e0acf57f2826:
    python scripts/bake-pixelfx.py path/to/pixelfx
"""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image

upstream = Path(sys.argv[1]).resolve()
output = Path(__file__).resolve().parents[1] / "src/web/assets/pixelfx"
output.mkdir(parents=True, exist_ok=True)

# Keep the action point at the same pixel across frames, including while sparks fly off.
# Each recipe specifies the original effect, center in its exported frame, and square crop size.
recipes = {
    "impact": ("impacts/blunt-hit", (64, 50), 112),
    "lock": ("impacts/parry", (100, 66), 132),
    "spark": ("lightning/zap-hit", (76, 56), 116),
    "shield": ("impacts/shield-block", (61, 65), 104),
    "pickup": ("pickups/collect-burst", (56, 64), 104),
    "frost": ("ice/snowflake-burst", (70, 58), 122),
    "portal": ("spawn/spawn-portal", (104, 95), 156),
    "success": ("ui/confetti", (100, 71), 200),
}
frame_count = 16
with TemporaryDirectory() as folder:
    subprocess.run(["node", "tools/render.mjs", *(r[0] for r in recipes.values()),
                    "--sheet", "--no-actor", "--max", "2", "--zoom", "1", "--out", folder],
                   cwd=upstream, check=True)
    for name, (source, (cx, cy), width) in recipes.items():
        path = Path(folder) / source / Path(source).name
        frames = json.loads(path.with_suffix(".json").read_text())["frames"]
        tile = 112 if name == "success" else 80
        strip = Image.new("RGBA", (tile * frame_count, tile))
        with Image.open(path.with_suffix(".png")) as atlas:
            # PixelFX pastes onto transparent black with premultiplied RGB. WebP expects straight alpha.
            sheet = Image.frombytes("RGBa", atlas.size, atlas.tobytes()).convert("RGBA")
            for i in range(frame_count):
                # Leave the final, fully transparent sample outside playback.
                rect = frames[round(i * (len(frames) - 1) / frame_count)]["frame"]
                x, y, w, h = (rect[k] for k in ("x", "y", "w", "h"))
                frame = sheet.crop((x, y, x + w, y + h))
                left, top = cx - width // 2, cy - width // 2
                frame = frame.crop((left, top, left + width, top + width))
                strip.paste(frame.resize((tile, tile), Image.Resampling.NEAREST), (i * tile, 0))
        strip.save(output / f"{name}.webp", lossless=True, method=6)
