"""Bake local one-shot sprite strips. Run with Python/Pillow and a checkout of
https://github.com/patch-gg/pixelfx at 5294518ce7c72e48b6100a744596e0acf57f2826:
    python scripts/bake-pixelfx.py path/to/pixelfx                    # src/web/assets/pixelfx
    python scripts/bake-pixelfx.py path/to/pixelfx --set hero-towers  # src/web/minigames/hero-towers/pixelfx
Each strip holds 16 square frames side by side.
"""
import argparse
from dataclasses import dataclass
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image, ImageColor


@dataclass(frozen=True)
class Strip:
    source: str  # PixelFX effect id
    width: int  # square crop, in pixels of the exported frame
    tile: int  # frame size in the strip
    at: tuple[int, int] | None = None  # crop centre in the exported frame; None stands the effect on GROUND
    window: tuple[float, float] | None = None  # seconds of the effect to keep; None keeps all of it
    ease: float = 1  # above 1, more of the 16 frames go to the start of the window; below 1, to its end
    opts: dict | None = None  # the effect's own options
    unshade: str | None = None  # a dark color the effect lays over the stand-in body, to lift off again


# Ground strips put the effect's origin, the floor under the target, at (tile / 2, GROUND * tile).
GROUND = 13 / 16
# An empty stand-in character: effects that tint or recolor the body then draw only their own light.
NO_ACTOR = {"mask": {"w": 1, "h": 1, "data": [0]}, "x": 0, "y": -1, "w": 1, "h": 1}

# Keep the action point at the same pixel across frames, including while sparks fly off.
# Each recipe gives the original effect, the square crop and tile sizes, and the crop's center in the exported frame.
default = {
    "impact": Strip("impacts/blunt-hit", 112, 80, (64, 50)),
    "lock": Strip("impacts/parry", 132, 80, (100, 66)),
    "spark": Strip("lightning/zap-hit", 116, 80, (76, 56)),
    "shield": Strip("impacts/shield-block", 104, 80, (61, 65)),
    "pickup": Strip("pickups/collect-burst", 104, 80, (56, 64)),
    "frost": Strip("ice/snowflake-burst", 122, 80, (70, 58)),
    "portal": Strip("spawn/spawn-portal", 156, 80, (104, 95)),
    "success": Strip("ui/confetti", 200, 112, (100, 71)),
}
# Every crop holds all of the effect that the sampled frames show. Widths are multiples of 16 so the ground
# anchor lands on a whole pixel. Long effects keep the part that reads in play and ease through their tails.
hero_towers = {
    "explosion": Strip("explosions/small-explosion", 240, 128, window=(0, 3.2), ease=1.5),
    "blast": Strip("explosions/big-explosion", 304, 128, window=(0, 7.2), ease=1.8),
    "flamepillar": Strip("fire/flame-pillar", 272, 128, window=(0.4, 4.6), ease=1.25),
    "meteor": Strip("fire/meteor", 288, 128, window=(0, 4.6), ease=1.4),
    "fireburst": Strip("fire/fire-ring", 208, 128, window=(0.25, 3.7)),
    "lightning": Strip("lightning/lightning-strike", 288, 128, window=(0.45, 2.8)),
    "thunder": Strip("lightning/thunderclap", 256, 128, window=(0.05, 1.7)),
    "frostnova": Strip("ice/frost-nova", 272, 128, window=(0.15, 3.2)),
    "shatter": Strip("ice/ice-shatter", 256, 128, window=(0.4, 2.5)),
    "quake": Strip("nature/quake", 272, 128, window=(0.05, 2.9)),
    "earthspike": Strip("nature/earth-spike", 256, 128, window=(0.15, 3.3)),
    "roots": Strip("nature/root-snare", 112, 96, window=(0.05, 2.8)),
    "poison": Strip("nature/poison-cloud", 224, 128),  # a seamless loop
    "holy": Strip("holy/holy-pillar", 256, 128, window=(0.15, 3.4)),
    "heal": Strip("holy/heal", 96, 96, window=(0.05, 1.8), opts={"actor": NO_ACTOR}),
    "levelup": Strip("ui/level-up", 160, 96, window=(0.1, 2.8), opts={"actor": NO_ACTOR, "text": ""}),
    "darkblast": Strip("shadow/dark-explosion", 256, 128, window=(0.1, 3.8)),
    # spawn/summon-rise lifts a horned brute out of the floor; this circle and column fit any unit
    "summon": Strip("arcane/magic-circle-cast", 240, 128, window=(0.15, 3.45), ease=0.85),
    "poof": Strip("spawn/poof", 96, 96, window=(0, 1.2)),
    # spawn/soul-rise dims the body it leaves; with no body under it, that shade would float as a dark figure
    "soul": Strip("spawn/soul-rise", 144, 96, window=(0, 3.1), unshade="#0c0f1e"),
    "coins": Strip("spawn/coin-drop", 128, 96, window=(0, 2.95)),
    "firework": Strip("explosions/firework-burst", 272, 128, at=(120, 100), window=(0.3, 2.7)),
    "slash": Strip("melee/spin-slash", 208, 128, window=(0, 0.65)),
    "arcane": Strip("arcane/mana-burst", 176, 128, window=(0.05, 1.5)),
}
# Recipes, output folder, and whether the set is strict: it reports any frame that spills out of its crop and
# posterizes its strips, three times as many as the first eight and mostly larger. The first eight let sparks fly off.
sets = {
    "default": (default, "src/web/assets/pixelfx", False),
    "hero-towers": (hero_towers, "src/web/minigames/hero-towers/pixelfx", True),
}


def unshade(frame, color):
    """Lift a translucent layer of a dark color off the faint pixels (alpha up to 120) that it outweighs.
    What remains is light, with its brightest channel as its alpha, the way PixelFX exports light."""
    shade = ImageColor.getrgb(color)
    pixels = []
    for *rgb, a in frame.getdata():
        if 0 < a <= 120:
            rest = [max(0, c - s) for c, s in zip(rgb, shade)]
            light = max(rest)
            if light < 204:  # mostly shade
                rgb, a = [c * 255 // light for c in rest] if light else rgb, a * light // 255
        pixels.append((*rgb, a))
    frame.putdata(pixels)
    return frame


def posterize(strip):
    """Round colors in coarser steps the fainter they show. On screen no pixel moves by more than about 4%,
    and the files shrink to about a third."""
    alpha = strip.getchannel("A")
    color = strip.convert("RGB")
    for low, high, step in ((0, 64, 64), (64, 128, 32), (128, 224, 16), (224, 256, 8)):
        band = alpha.point(lambda a: 255 if low <= a < high else 0)
        color = Image.composite(color.point(lambda v: min(255, v // step * step + step // 2)), color, band)
    color.putalpha(alpha.point(lambda a: 0 if a < 8 else 255 if a >= 248 else a // 8 * 8 + 4))
    return color


parser = argparse.ArgumentParser()
parser.add_argument("pixelfx", type=Path, help="PixelFX checkout")
parser.add_argument("--set", choices=sets, default="default", help="recipe set to bake")
args = parser.parse_args()
recipes, folder_name, strict = sets[args.set]
upstream = args.pixelfx.resolve()
output = Path(__file__).resolve().parents[1] / folder_name
output.mkdir(parents=True, exist_ok=True)

frame_count = 16
with TemporaryDirectory() as folder:
    # Options apply to a whole render call, so each distinct set of options renders into its own folder.
    groups = {}
    for strip in recipes.values():
        groups.setdefault(json.dumps(strip.opts, sort_keys=True) if strip.opts else "", []).append(strip.source)
    for i, (opts, sources) in enumerate(groups.items()):
        subprocess.run(["node", "tools/render.mjs", *sources, *(["--opts", opts] if opts else []),
                        "--sheet", "--no-actor", "--max", "2", "--zoom", "1", "--out", str(Path(folder) / str(i))],
                       cwd=upstream, check=True)
    group_of = {opts: i for i, opts in enumerate(groups)}
    for name, r in recipes.items():
        group = group_of[json.dumps(r.opts, sort_keys=True) if r.opts else ""]
        path = Path(folder) / str(group) / r.source / Path(r.source).name
        meta = json.loads(path.with_suffix(".json").read_text())
        frames, fx = meta["frames"], meta["meta"]["pixelfx"]
        if r.at:
            left, top = r.at[0] - r.width // 2, r.at[1] - r.width // 2
        else:
            left, top = fx["pivot"][0] - r.width // 2, fx["pivot"][1] - round(r.width * GROUND)
        if r.window:
            first, last = r.window[0] * fx["fps"], r.window[1] * fx["fps"]
        else:
            # Leave the final, fully transparent sample of a one-shot outside playback. A loop wraps to its start.
            first, last = 0, len(frames) - (0 if fx["loop"] else 1)
        crop = (left, top, left + r.width, top + r.width)
        strip = Image.new("RGBA", (r.tile * frame_count, r.tile))
        with Image.open(path.with_suffix(".png")) as atlas:
            # PixelFX pastes onto transparent black with premultiplied RGB. WebP expects straight alpha.
            sheet = Image.frombytes("RGBa", atlas.size, atlas.tobytes()).convert("RGBA")
            for i in range(frame_count):
                index = round(first + (last - first) * (i / frame_count) ** r.ease)
                rect = frames[index]["frame"]
                x, y, w, h = (rect[k] for k in ("x", "y", "w", "h"))
                frame = sheet.crop((x, y, x + w, y + h))
                if r.unshade:
                    frame = unshade(frame, r.unshade)
                shown = strict and frame.getchannel("A").point(lambda a: 255 if a >= 16 else 0).getbbox()
                if shown and not (crop[0] <= shown[0] and crop[1] <= shown[1] and shown[2] <= crop[2] and shown[3] <= crop[3]):
                    print(f"{name}: frame {index} shows {shown}, outside the crop {crop}")
                frame = frame.crop(crop)
                strip.paste(frame.resize((r.tile, r.tile), Image.Resampling.NEAREST), (i * r.tile, 0))
        (posterize(strip) if strict else strip).save(output / f"{name}.webp", lossless=True, method=6)
