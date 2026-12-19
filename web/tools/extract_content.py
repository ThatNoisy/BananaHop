#!/usr/bin/env python3
"""Build the browser port's static content manifest from the Godot assets.

The Godot project reads the original Kata ``.kfab``/``.kss`` files at runtime.
A browser should not parse hundreds of XML plists while the game starts, so this
script flattens the parts the port needs into ``web/src/content.json``:

* sprite-atlas frame rectangles (including trimmed-frame offsets),
* every level area referenced by ``Areas.kfab`` plus the seasonal/bonus lists,
* the collision, sound and debris metadata the area parser derives from prefabs.

Run from the repository root:

    python3 web/tools/extract_content.py
"""

from __future__ import annotations

import json
import plistlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets"
OUT = ROOT / "web" / "src" / "content.json"

FLOAT_RE = re.compile(r"[-+]?\d*\.?\d+")

# Ported from Scripts/LevelManager.cs. These are not present in Areas.kfab.
BONUS_AREAS = [
    "areas/midBoostGemsArea.kfab",
    "areas/boostGemsArea.kfab",
    "areas/boostGemsArea2.kfab",
    "areas/boostGemsArea3.kfab",
    "areas/boostGemsArea4.kfab",
    "areas/boostGemsArea5.kfab",
    "areas/boostGemsArea6.kfab",
    "areas/boostGemsArea7.kfab",
    "areas/boostGemsArea8.kfab",
    "areas/boostGemsArea9.kfab",
    "areas/boostGemsArea10.kfab",
    "areas/boostGemsArea11.kfab",
    "areas/boostGemsArea12.kfab",
    "areas/boostGemsArea13.kfab",
    "areas/boostGemsArea14.kfab",
    "areas/boostGemsArea15.kfab",
    "areas/boostGemsArea16.kfab",
    "areas/boostGemsArea17.kfab",
    "areas/heartGemsArea.kfab",
    "areas/smileyGemsArea.kfab",
    "areas/bonus1Area.kfab",
    "areas/bonus2Area.kfab",
    "areas/bonus3Area.kfab",
    "areas/bonus4Area.kfab",
    "areas/bonus5Area.kfab",
    "areas/bonus6Area.kfab",
]
HALLOWEEN_AREAS = [
    "areas/halloween1Area.kfab",
    "areas/halloween2Area.kfab",
    "areas/halloween3Area.kfab",
    "areas/halloween4Area.kfab",
    "areas/halloween5Area.kfab",
    "areas/halloween6Area.kfab",
    "areas/halloween7Area.kfab",
    "areas/halloween8Area.kfab",
    "areas/halloween9Area.kfab",
    "areas/pumpkinArea.kfab",
    "areas/doublePumpkinArea.kfab",
    "areas/bananasPumpkinArea.kfab",
]
CHRISTMAS_AREAS = [
    "areas/xmas1Area.kfab",
    "areas/xmas2Area.kfab",
    "areas/xmas3Area.kfab",
    "areas/xmas4Area.kfab",
    "areas/xmas5Area.kfab",
    "areas/xmas6Area.kfab",
    "areas/xmas7Area.kfab",
    "areas/xmas8Area.kfab",
    "areas/xmas9Area.kfab",
]

# Vite's dev static handler refuses this specific generated path in the sandbox
# (the bytes are fine); serve it under a browser-only name instead.
BROWSER_IMAGE_OVERRIDES = {
    "x_mas/x_mas_animations.png": "x_mas/x_mas_animations_browser.png",
}

REQUIRED_SHEETS = {
    "map_images.kss",
    "pig_frames.kss",
    "monkey_frames_iphone.kss",
    "intro_anim_sprite_sheet.kss",
    "menus/ui_sprite_sheet.kss",
    "store/store_ui.kss",
    "peppergems.kss",
    "pepperPowerUps.plist",
    "halloween/halloween_costume_sprite_sheet.kss",
    "halloween/halloween_sprite_sheet.kss",
    "x_mas/x_mas.kss",
    "x_mas/x_mas_animations.kss",
    "super_hero_costume/super_hero_costume.kss",
    "dd/dd_animations.kss",
    "dd/dd_map.kss",
}


def load_plist(rel: str):
    path = ASSETS / rel
    if not path.is_file():
        return None
    try:
        with path.open("rb") as handle:
            return plistlib.load(handle)
    except Exception as exc:  # pragma: no cover - reports bad source assets
        print(f"warning: cannot parse {rel}: {exc}")
        return None


def behavior_data(node: dict, name: str) -> dict:
    """Return the innermost data dictionary for a Kata behavior."""
    behavior = (node.get("behaviors") or {}).get(name)
    if not isinstance(behavior, dict):
        return {}
    data = behavior.get("data")
    if not isinstance(data, dict):
        return {}
    inner = data.get("data")
    return inner if isinstance(inner, dict) else data


def prefab_name(node: dict) -> str | None:
    data = behavior_data(node, "kPrefabBehavior")
    name = data.get("prefabFileName")
    return str(name) if name else None


def spatial_data(node: dict) -> dict:
    return behavior_data(node, "kSpatialBehavior")


def image_data(node: dict) -> tuple[str | None, str | None]:
    data = behavior_data(node, "kImageBehavior")
    frame = data.get("frameName")
    sheet = data.get("spriteSheetFileName")
    return (str(frame) if frame else None, str(sheet) if sheet else None)


def floats(value: str | None) -> list[float]:
    if not value:
        return []
    return [float(v) for v in FLOAT_RE.findall(value)]


def frame_rect(value: str | None) -> list[int]:
    values = floats(value)
    if len(values) < 4:
        return [0, 0, 0, 0]
    return [round(v) for v in values[:4]]


def parse_size(value: str | None) -> list[int]:
    values = floats(value)
    if len(values) >= 4:
        values = values[2:4]
    if len(values) < 2:
        return [0, 0]
    return [round(values[0]), round(values[1])]


def normalize_sheet(sheet: str | None) -> str | None:
    if not sheet:
        return None
    if sheet.lower().endswith(".plist"):
        alternative = sheet[:-6] + ".kss"
        if (ASSETS / alternative).is_file():
            return alternative
    return sheet


def sprite_sheets() -> dict:
    sheets: dict[str, dict] = {}
    paths = sorted(list(ASSETS.rglob("*.kss")) + list(ASSETS.rglob("*.plist")))
    for path in paths:
        rel = path.relative_to(ASSETS).as_posix()
        plist = load_plist(rel)
        if not isinstance(plist, dict) or not isinstance(plist.get("frames"), dict):
            continue

        frames: dict[str, list] = {}
        for name, info in plist["frames"].items():
            if not isinstance(info, dict):
                continue
            rect = frame_rect(info.get("textureRect") or info.get("frame"))
            if rect[2] <= 0 or rect[3] <= 0:
                continue
            source = parse_size(info.get("spriteSourceSize") or info.get("sourceSize"))
            if source[0] <= 0 or source[1] <= 0:
                source = [rect[2], rect[3]]
            color = frame_rect(
                info.get("spriteColorRect") or info.get("sourceColorRect")
            )
            trimmed = bool(info.get("spriteTrimmed", info.get("trimmed", False)))
            frames[name] = [
                rect[0],
                rect[1],
                rect[2],
                rect[3],
                source[0],
                source[1],
                color[0],
                color[1],
                1 if trimmed else 0,
            ]

        if not frames:
            continue
        image = path.with_suffix(".png").relative_to(ASSETS).as_posix()
        image = BROWSER_IMAGE_OVERRIDES.get(image, image)
        sheets[rel] = {
            "image": image,
            "frames": frames,
        }
    return sheets


def frame_size(sheets: dict, sheet: str | None, frame: str | None) -> tuple[float, float]:
    if not sheet or not frame:
        return (48.0, 48.0)
    sheet_data = sheets.get(sheet)
    if not sheet_data:
        return (48.0, 48.0)
    value = sheet_data["frames"].get(frame)
    if not value:
        return (48.0, 48.0)
    return (float(value[4]), float(value[5]))


def obstacle_sound(prefab: str, obs: dict) -> str | None:
    sound = obs.get("destructableSoundEffect")
    if sound:
        return str(sound)
    key = prefab.lower()
    if "cake" in key:
        return "cake.wav"
    if "camp" in key or "fire" in key:
        return "campfire.wav"
    if "cone" in key or "hazard" in key:
        return "cone.wav"
    if "egg" in key or "easter" in key:
        return "egg.wav"
    if "candy" in key:
        return "halloween_candy.wav"
    if "scarecrow" in key:
        return "halloween_scarecrow.wav"
    if "spider" in key:
        return "halloween_spider.wav"
    if "zombieroll" in key:
        return "witch.wav"
    if "zombie" in key:
        return "halloween_zombie.wav"
    if "witch" in key:
        return "witch.wav"
    if "tomb" in key:
        return "bones.wav"
    if "hamster" in key:
        return "hamster.wav"
    if "sand" in key:
        return "sand.wav"
    if "stone" in key:
        return "stonehead.wav"
    if "toxic" in key or "waste" in key:
        return "toxicwaste.wav"
    if "fence" in key or "gate" in key:
        return "fence.wav"
    if "bush" in key:
        return "bush.wav"
    if "pumpkin" in key:
        return "pumpkin.wav"
    if "hay" in key:
        return "hay.wav"
    if "cactus" in key:
        return "splat8.wav"
    return None


def explosion_prefab(prefab: str, obs: dict) -> str | None:
    explicit = obs.get("explosionPrefabFileName")
    if explicit:
        return str(explicit)
    key = prefab.lower()
    mappings = [
        ("cake", "obstacles/cake_explode.kfab"),
        ("camp", "obstacles/campfire_explode.kfab"),
        ("fire", "obstacles/campfire_explode.kfab"),
        ("egg", "obstacles/easterEgg_explode.kfab"),
        ("easter", "obstacles/easterEgg_explode.kfab"),
        ("hamster", "obstacles/hamster_explode.kfab"),
        ("cone", "obstacles/hazardCone_explode.kfab"),
        ("hazard", "obstacles/hazardCone_explode.kfab"),
        ("hay", "obstacles/haystack_explode.kfab"),
        ("sand", "obstacles/sandCastle_explode.kfab"),
        ("scarecrow", "obstacles/scarecrow_explode.kfab"),
        ("scat", "obstacles/scat_explode.kfab"),
        ("stone", "obstacles/stoneHead_explode.kfab"),
        ("toxic", "obstacles/toxicWaste_explode.kfab"),
        ("waste", "obstacles/toxicWaste_explode.kfab"),
        ("trex", "obstacles/tRex_explode.kfab"),
        ("t_rex", "obstacles/tRex_explode.kfab"),
        ("unicorn", "obstacles/unicorn_explode.kfab"),
        ("witch", "obstacles/witch_explode.kfab"),
        ("zombie", "obstacles/zombie_explode.kfab"),
        ("spider", "obstacles/spider_explode.kfab"),
        ("candycane", "obstacles/xmasCandyCane_explode.kfab"),
        ("lamp", "obstacles/xmasLamp_explode.kfab"),
        ("presents", "obstacles/xmasPresents_explode.kfab"),
        ("snowman", "obstacles/xmasSnowMan_explode.kfab"),
        ("tree", "obstacles/xmasTree_explode.kfab"),
        ("pumpkin", "obstacles/pumpkin_explode.kfab"),
        ("bush", "obstacles/bush_explode.kfab"),
        ("fence", "obstacles/fence_explode.kfab"),
        ("gate", "obstacles/fence_explode.kfab"),
        ("barrel", "obstacles/barrelCactus_explode.kfab"),
        ("prickley", "obstacles/prickleyPearCactus_explode.kfab"),
        ("saguaro", "obstacles/saguaro_explode.kfab"),
    ]
    for token, path in mappings:
        if token in key:
            return path
    return None


def fragments_for(prefab: str, obs: dict) -> list[list[str]]:
    rel = explosion_prefab(prefab, obs)
    if not rel:
        return []
    root = load_plist(rel)
    if not isinstance(root, dict):
        return []
    fragments: list[list[str]] = []
    for child in root.get("children", []):
        if not isinstance(child, dict) or child.get("name") != "kPhysics":
            continue
        for physics_child in child.get("children", []):
            if not isinstance(physics_child, dict):
                continue
            frame, sheet = image_data(physics_child)
            if frame:
                fragments.append([frame, normalize_sheet(sheet) or sheet])
    return fragments


def classify(prefab: str, node: dict, sheets: dict) -> dict:
    behavior = node.get("behaviors") or {}
    frame, sheet = image_data(node)
    sheet = normalize_sheet(sheet)
    obs = behavior_data(node, "kbmObstacleBehavior")
    item = behavior_data(node, "kbmSceneItemBehavior")
    key = prefab.lower()

    is_terrain = "bmTerrainBehavior" in behavior
    obstacle_tokens = (
        "obstacle", "fence", "bush", "cactus", "pumpkin", "campfire",
        "easteregg", "hamster", "hay", "hazard", "sandcastle", "scarecrow",
        "scat", "spider", "stonehead", "trex", "unicorn", "waste", "candy",
        "ghost", "zombie", "witch", "tombstone", "xmas", "gate", "camp",
        "cake", "cone", "egg", "snow", "present", "tree", "lamp", "t_rex",
    )
    is_obstacle = bool(obs) or any(token in key for token in obstacle_tokens)
    is_pickup = (
        not is_obstacle
        and (
            "itemPickupBonus" in behavior
            or any(
                token in key
                for token in ("powerup", "banana", "coin", "pepper", "gem", "diamond")
            )
        )
    )

    pickup_type = "none"
    if is_pickup:
        if "banana" in key:
            pickup_type = "ripe" if "ripe" in key else "banana"
        elif "coin" in key:
            pickup_type = "coin"
        elif "pepper" in key or "boost" in key:
            pickup_type = "pepper"
        elif "gem" in key or "diamond" in key:
            pickup_type = "gem"

    bounds = obs or item
    width = float(bounds.get("boundsWidth", 0) or 0)
    height = float(bounds.get("boundsHeight", 0) or 0)
    if width <= 0 or height <= 0:
        width, height = frame_size(sheets, sheet, frame)
    if not frame:
        for token, fallback_frame, fallback_sheet in (
            ("biggem", "biggem.png", "peppergems.kss"),
            ("smallpinkgem", "smallpinkgem.png", "peppergems.kss"),
            ("smallgem", "smallgem.png", "peppergems.kss"),
            ("gem", "diamond.png", "peppergems.kss"),
            ("diamond", "diamond.png", "peppergems.kss"),
        ):
            if token in key:
                frame, sheet = fallback_frame, fallback_sheet
                break

    return {
        "prefab": prefab,
        "frame": frame,
        "sheet": sheet,
        "isObstacle": is_obstacle,
        "isPickup": is_pickup,
        "isTerrain": is_terrain,
        "pickupType": pickup_type,
        "boundsW": width,
        "boundsH": height,
        "boundsXOff": float(bounds.get("boundsXOffset", 0) or 0),
        "boundsYOff": float(bounds.get("boundsYOffset", 0) or 0),
        "sound": obstacle_sound(prefab, obs) if is_obstacle else None,
        "fragments": fragments_for(prefab, obs) if is_obstacle else [],
    }


def parse_area(rel: str, sheets: dict) -> list[dict]:
    root = load_plist(rel)
    if not isinstance(root, dict):
        return []

    items: list[dict] = []
    for child in root.get("children", []):
        if not isinstance(child, dict):
            continue
        prefab = prefab_name(child)
        if not prefab:
            continue
        prefab_node = load_plist(prefab)
        if not isinstance(prefab_node, dict):
            continue

        spatial = spatial_data(child)
        cx = float(spatial["x"]) if "x" in spatial else None
        cy = float(spatial["y"]) if "y" in spatial else None
        scale_x = float(spatial.get("scaleX", 1) or 1)
        scale_y = float(spatial.get("scaleY", 1) or 1)

        children = prefab_node.get("children") or []
        if children:
            for prefab_child in children:
                if not isinstance(prefab_child, dict):
                    continue
                frame, sheet = image_data(prefab_child)
                if not frame:
                    continue
                child_spatial = spatial_data(prefab_child)
                px = float(child_spatial.get("x", 0) or 0)
                py = float(child_spatial.get("y", 0) or 0)
                items.append(
                    {
                        "prefab": prefab,
                        "x": (cx or 0.0) + px,
                        "y": (cy or 0.0) + py,
                        "scaleX": float(child_spatial.get("scaleX", scale_x) or 1),
                        "scaleY": float(child_spatial.get("scaleY", scale_y) or 1),
                        "frame": frame,
                        "sheet": normalize_sheet(sheet),
                        "isObstacle": False,
                        "isPickup": False,
                        "isTerrain": True,
                        "pickupType": "none",
                        "boundsW": 40.0,
                        "boundsH": 40.0,
                        "boundsXOff": 0.0,
                        "boundsYOff": 0.0,
                        "sound": None,
                        "fragments": [],
                    }
                )
            continue

        info = classify(prefab, prefab_node, sheets)
        prefab_spatial = spatial_data(prefab_node)
        px = float(prefab_spatial.get("x", 0) or 0)
        py = float(prefab_spatial.get("y", 0) or 0)
        info["x"] = cx if cx is not None else px
        info["y"] = cy if cy is not None else py
        info["scaleX"] = scale_x
        info["scaleY"] = scale_y
        items.append(info)

    return items


def main() -> None:
    sheets = sprite_sheets()
    areas_root = load_plist("Areas.kfab")
    if not isinstance(areas_root, dict):
        raise SystemExit("Areas.kfab is missing or unreadable")
    cc = behavior_data(areas_root, "kCCNodeBehavior")

    difficulty_times = [float(v) for v in cc.get("difficultyTimes", [])]
    potential = [
        [[str(path) for path in subgroup] for subgroup in group]
        for group in cc.get("potentialPrefabItems", [])
    ]

    area_paths = {
        path
        for group in potential
        for subgroup in group
        for path in subgroup
    }
    area_paths.update(BONUS_AREAS)
    area_paths.update(HALLOWEEN_AREAS)
    area_paths.update(CHRISTMAS_AREAS)
    area_paths.update({"areas/lowArea.kfab", "areas/emptyLowArea.kfab", "areas/bushArea.kfab"})
    area_paths = {path for path in area_paths if (ASSETS / path).is_file()}

    areas = {path: parse_area(path, sheets) for path in sorted(area_paths)}

    used_sheets = set(REQUIRED_SHEETS)
    for items in areas.values():
        for item in items:
            if item["sheet"]:
                used_sheets.add(item["sheet"])
            for fragment in item["fragments"]:
                if fragment[1]:
                    used_sheets.add(fragment[1])

    missing_sheets = sorted(sheet for sheet in used_sheets if sheet not in sheets)
    for sheet in missing_sheets:
        print(f"warning: referenced sheet has no frame data: {sheet}")

    content = {
        "logicalWidth": 480,
        "logicalHeight": 320,
        "groundY": 240,
        "baseSpeed": 250,
        "pixelsPerDistancePoint": 25,
        "difficultyTimes": difficulty_times,
        "potentialAreas": potential,
        "bonusAreas": BONUS_AREAS,
        "halloweenAreas": HALLOWEEN_AREAS,
        "christmasAreas": CHRISTMAS_AREAS,
        "defaultFallbackAreas": [
            "areas/bushArea.kfab",
            "areas/lowArea.kfab",
            "areas/fenceArea.kfab",
            "areas/bananasArea.kfab",
        ],
        "singleBushFallback": ["areas/bushArea.kfab"],
        "areas": areas,
        "sheets": sheets,
        "requiredSheets": sorted(used_sheets),
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(content, separators=(",", ":"), sort_keys=True) + "\n",
        encoding="utf-8",
    )
    print(
        f"wrote {OUT.relative_to(ROOT)}: {len(areas)} areas, "
        f"{len(sheets)} sheets, {OUT.stat().st_size / 1024:.0f} KiB"
    )


if __name__ == "__main__":
    main()
