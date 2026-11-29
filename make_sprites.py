import os
from collections import deque
import numpy as np
from PIL import Image

INPUT_DIR = "raw_images"
OUTPUT_DIR = "assets"

SIZE_MAP = {
    "boy": 160,
    "girl": 160,
    "raider_boy": 160,
    "raider_girl": 160,
    "boar": 140,
    "wolf": 140,
    "bear": 160,
    "brown_bear": 200,
    "deer": 140,
    "orca": 160,
    "whale": 240,
    "sea_lion": 165,
    "mamushi": 110,
    "habu": 125,
    "byorei": 150,
    "boss_boar": 240,
    "boss_heart": 240,
    "boss_shell": 240,
    "boss_flame": 240,
    "boss_shakoki": 240,
    "dogu_boar": 128,
    "dogu_heart": 128,
    "dogu_shell": 128,
    "dogu_flame": 128,
    "dogu_shakoki": 128,
    "proj_spear": 96,
    "proj_evo_spear": 128,
    "proj_stone": 64,
    "proj_arrow": 96,
    "proj_evo_bow": 112,
    "hut": 180,
    "tree_broadleaf": 160,
    "tree_conifer": 160,
    "chestnut_full": 140,
    "chestnut_empty": 140,
    "obsidian": 128,
    "canoe_dock": 140,
    "doki": 110,
    "shell": 80,
    "acorn": 80,
    "meat": 80,
    "landmark_sannai": 260,
    "landmark_oyu": 260,
    "landmark_kasori": 260,
    "landmark_kamegaoka": 240,
    "landmark_togariishi": 240,
    "landmark_kaizuka": 240,
    "landmark_wood_circle": 240,
    "landmark_earth_ring": 240,
    "landmark_rock_shelter": 240,
    "landmark_shrine": 240,
    "landmark_rice_paddy": 240,
}

STORY_IMAGES = {"story_prologue", "story_ending"}
TILE_IMAGES = {"tile_grass", "tile_sea", "tile_mountain", "tile_snow"}

INNER_HOLE_TARGETS = {
    "hut",
    "tree_broadleaf",
    "tree_conifer",
    "chestnut_full",
    "chestnut_empty",
    "obsidian",
    "canoe_dock",
    "doki",
    "acorn",
    "mamushi",
    "habu",
    "dogu_boar",
    "dogu_heart",
    "dogu_shell",
    "dogu_flame",
    "dogu_shakoki",
}


def remove_white_bg_clean(
    img: Image.Image,
    threshold: int = 230,
    soft_band: int = 28,
    remove_inner_holes: bool = False
) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w, _ = arr.shape

    min_rgb = np.min(arr[:, :, :3], axis=2)
    is_bg_candidate = min_rgb >= (threshold - soft_band)

    if remove_inner_holes:
        target_mask = is_bg_candidate
    else:
        visited = np.zeros((h, w), dtype=bool)
        q = deque()

        for x in range(w):
            if is_bg_candidate[0, x]:
                visited[0, x] = True
                q.append((0, x))
            if is_bg_candidate[h - 1, x]:
                visited[h - 1, x] = True
                q.append((h - 1, x))
        for y in range(h):
            if is_bg_candidate[y, 0]:
                visited[y, 0] = True
                q.append((y, 0))
            if is_bg_candidate[y, w - 1]:
                visited[y, w - 1] = True
                q.append((y, w - 1))

        dirs = [(-1, 0), (1, 0), (0, -1), (0, 1)]
        while q:
            cy, cx = q.popleft()
            for dy, dx in dirs:
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                    if is_bg_candidate[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
        target_mask = visited

    alpha = arr[:, :, 3].copy()
    bg_min = min_rgb[target_mask]
    new_alpha = np.clip((threshold - bg_min) / float(soft_band), 0.0, 1.0) * 255.0
    alpha[target_mask] = np.minimum(alpha[target_mask], new_alpha)
    arr[:, :, 3] = alpha

    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def trim_and_resize(img: Image.Image, target_size: int) -> Image.Image:
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    w, h = img.size
    scale = (target_size * 0.92) / max(w, h)
    nw, nh = max(1, int(w * scale)), max(1, int(h * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    offset = ((target_size - nw) // 2, (target_size - nh) // 2)
    canvas.paste(resized, offset, resized)
    return canvas


def main():
    os.makedirs(INPUT_DIR, exist_ok=True)
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    files = [f for f in os.listdir(INPUT_DIR) if f.lower().endswith((".png", ".jpg", ".jpeg", ".webp"))]
    if not files:
        print(f"'{INPUT_DIR}/' フォルダに画像を入れてから実行してください。")
        return

    for fname in sorted(files):
        stem = os.path.splitext(fname)[0].lower()
        src_path = os.path.join(INPUT_DIR, fname)
        dst_path = os.path.join(OUTPUT_DIR, f"{stem}.png")
        img = Image.open(src_path)

        if stem in STORY_IMAGES:
            out = img.convert("RGB").resize((960, 540), Image.Resampling.LANCZOS)
            out.save(dst_path, "PNG", optimize=True)
            print(f"[紙芝居] {fname} -> {dst_path} (960x540)")
        elif stem in TILE_IMAGES:
            out = img.convert("RGB").resize((256, 256), Image.Resampling.LANCZOS)
            out.save(dst_path, "PNG", optimize=True)
            print(f"[タイル] {fname} -> {dst_path} (256x256)")
        else:
            target = SIZE_MAP.get(stem, 160)
            remove_holes = stem.startswith("landmark_") or (stem in INNER_HOLE_TARGETS)
            transparent = remove_white_bg_clean(img, remove_inner_holes=remove_holes)
            out = trim_and_resize(transparent, target)
            out.save(dst_path, "PNG", optimize=True)
            mode_label = "穴抜き透過" if remove_holes else "外周透過"
            print(f"[{mode_label}] {fname} -> {dst_path} ({target}x{target})")

    print("\nすべての変換が完了しました！")


if __name__ == "__main__":
    main()