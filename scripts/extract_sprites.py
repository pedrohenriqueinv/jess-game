import os
from collections import deque
import numpy as np
from PIL import Image

REF_DIR = r"C:\Users\Pedro\.gemini\antigravity\brain\e0c659fa-f6c9-4a86-8da6-ad5e8ec4c119\.user_uploaded"
OUT_ROOT = r"c:\Users\Pedro\Downloads\jogo\public\assets\sprites"
BG_OUT = r"c:\Users\Pedro\Downloads\jogo\public\assets\backgrounds"

FILES = {
    "stoves": "media_1795621545451_f4c45b23.jpg",
    "foods": "media_1795621552075_51e6030a.jpg",
    "animals": "media_1795621555391_5c1bacd1.jpg",
    "town_map": "media_1795622124610_18aaa420.jpg",
    "utensils": "media_1795622130906_077e1245.jpg",
    "decor": "media_1795622134061_419afd4a.jpg",
    "fridges": "media_1795622137326_82916534.jpg",
    "appliances": "media_1795622153130_6727f2a5.jpg",
    "chefs": "media_1795622202796_c268ba69.jpg",
    "chef_poses": "media_1795622267160_a63ef20e.jpg",
    "benches": "media_1795622228625_e479846e.jpg",
    "mascots": "media_1795622370973_89ce5095.jpg",
    "wardrobe": "media_1795622393888_2e317028.jpg",
    "ui_icons": "media_1795622397862_d8482c35.jpg",
    "staff": "media_1795622407532_688ffdd3.jpg",
    "cafe_foods": "media_1795622431595_6860a4c1.jpg",
}


def flood_fill_bg(rgb: np.ndarray, thresh: float = 34.0) -> tuple[np.ndarray, np.ndarray]:
    h, w, _ = rgb.shape
    f = rgb.astype(np.float32)
    samples = np.array([f[2, 2], f[2, w - 3], f[h - 3, 2], f[h - 3, w - 3]], dtype=np.float32)
    bg_color = np.median(samples, axis=0)
    dist = np.sqrt(np.sum((f - bg_color) ** 2, axis=2))

    is_bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            if dist[y, x] < thresh and not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if dist[y, x] < thresh and not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((y, x))

    while q:
        y, x = q.popleft()
        if y > 0 and not is_bg[y - 1, x] and dist[y - 1, x] < thresh:
            is_bg[y - 1, x] = True
            q.append((y - 1, x))
        if y + 1 < h and not is_bg[y + 1, x] and dist[y + 1, x] < thresh:
            is_bg[y + 1, x] = True
            q.append((y + 1, x))
        if x > 0 and not is_bg[y, x - 1] and dist[y, x - 1] < thresh:
            is_bg[y, x - 1] = True
            q.append((y, x - 1))
        if x + 1 < w and not is_bg[y, x + 1] and dist[y, x + 1] < thresh:
            is_bg[y, x + 1] = True
            q.append((y, x + 1))

    return is_bg, dist


def to_clean_rgba(rgb: np.ndarray, fg_mask: np.ndarray, is_bg: np.ndarray, dist: np.ndarray, thresh: float) -> Image.Image:
    alpha = np.where(fg_mask, 255, 0).astype(np.uint8)
    bg_up = np.zeros_like(is_bg)
    bg_up[1:] = is_bg[:-1]
    bg_dn = np.zeros_like(is_bg)
    bg_dn[:-1] = is_bg[1:]
    bg_lt = np.zeros_like(is_bg)
    bg_lt[:, 1:] = is_bg[:, :-1]
    bg_rt = np.zeros_like(is_bg)
    bg_rt[:, :-1] = is_bg[:, 1:]
    touches_bg = fg_mask & (bg_up | bg_dn | bg_lt | bg_rt)

    halo = touches_bg & (dist < thresh * 2.0)
    ramp = np.clip((dist - thresh * 0.7) / (thresh * 1.4), 0.15, 1.0)
    alpha_f = alpha.astype(np.float32)
    alpha_f[halo] = 255.0 * ramp[halo]
    alpha = np.clip(alpha_f, 0, 255).astype(np.uint8)

    out_rgb = rgb.copy()
    semi = halo & (alpha < 220)
    out_rgb[semi] = np.clip(out_rgb[semi].astype(np.float32) * 0.6, 0, 255).astype(np.uint8)
    return Image.fromarray(np.dstack([out_rgb, alpha]), mode="RGBA")


def find_components(fg: np.ndarray, min_pixels: int = 80):
    h, w = fg.shape
    vis = np.zeros((h, w), dtype=bool)
    comps = []
    for y in range(h):
        for x in range(w):
            if fg[y, x] and not vis[y, x]:
                q = deque([(y, x)])
                vis[y, x] = True
                pts = []
                minx = maxx = x
                miny = maxy = y
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    if cx < minx:
                        minx = cx
                    if cx > maxx:
                        maxx = cx
                    if cy < miny:
                        miny = cy
                    if cy > maxy:
                        maxy = cy
                    if cy > 0 and fg[cy - 1, cx] and not vis[cy - 1, cx]:
                        vis[cy - 1, cx] = True
                        q.append((cy - 1, cx))
                    if cy + 1 < h and fg[cy + 1, cx] and not vis[cy + 1, cx]:
                        vis[cy + 1, cx] = True
                        q.append((cy + 1, cx))
                    if cx > 0 and fg[cy, cx - 1] and not vis[cy, cx - 1]:
                        vis[cy, cx - 1] = True
                        q.append((cy, cx - 1))
                    if cx + 1 < w and fg[cy, cx + 1] and not vis[cy, cx + 1]:
                        vis[cy, cx + 1] = True
                        q.append((cy, cx + 1))
                if len(pts) >= min_pixels:
                    comps.append((miny, minx, maxy, maxx, pts))
    return comps


def dilate_disk(mask: np.ndarray, radius: float) -> np.ndarray:
    """Pure-numpy Euclidean disk dilation."""
    r = int(np.ceil(radius))
    h, w = mask.shape
    out = np.zeros((h, w), dtype=bool)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= radius * radius + 1e-6:
                y0_src = max(0, -dy)
                y1_src = min(h, h - dy)
                x0_src = max(0, -dx)
                x1_src = min(w, w - dx)
                out[y0_src + dy:y1_src + dy, x0_src + dx:x1_src + dx] |= mask[y0_src:y1_src, x0_src:x1_src]
    return out


def save_sprite(img: Image.Image, out_path: str, max_dim: int, center_x_px: float | None = None):
    bbox = img.getbbox()
    if bbox is None:
        raise RuntimeError(f"Empty sprite for {out_path}")
    bx0, by0, bx1, by1 = bbox
    cropped = img.crop(bbox)
    pad = 2
    cw, ch = cropped.size
    if center_x_px is not None:
        # Align specified horizontal anchor (in pre-crop coordinates) to exact canvas center
        rel_cx = center_x_px - bx0
        half_w = int(np.ceil(max(rel_cx, cw - rel_cx))) + pad
        canvas_w = half_w * 2
        canvas_h = ch + pad * 2
        paste_x = int(round(half_w - rel_cx))
        padded = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        padded.paste(cropped, (paste_x, pad))
    else:
        padded = Image.new("RGBA", (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
        padded.paste(cropped, (pad, pad))

    w, h = padded.size
    if max(w, h) > max_dim:
        scale = max_dim / float(max(w, h))
        padded = padded.resize((max(1, int(round(w * scale))), max(1, int(round(h * scale)))), Image.Resampling.LANCZOS)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    padded.save(out_path, "PNG")


def extract_grid(
    src_path: str,
    out_dir: str,
    names: list[list[str | None]],
    max_dim: int,
    thresh: float = 30.0,
    crop_box: tuple[int, int, int, int] | None = None,
    keep_all_centered: bool = False,
):
    im = Image.open(src_path).convert("RGB")
    if crop_box is not None:
        im = im.crop(crop_box)
    rgb_full = np.array(im)
    H, W, _ = rgb_full.shape
    rows = len(names)
    cols = len(names[0])

    for r in range(rows):
        y0 = int(round(r * H / rows))
        y1 = int(round((r + 1) * H / rows))
        for c in range(cols):
            name = names[r][c]
            if not name:
                continue
            x0 = int(round(c * W / cols))
            x1 = int(round((c + 1) * W / cols))
            cell = rgb_full[y0:y1, x0:x1]
            is_bg, dist = flood_fill_bg(cell, thresh=thresh)
            fg = ~is_bg
            comps = find_components(fg, min_pixels=60)
            if not comps:
                raise RuntimeError(f"No component in {src_path} cell ({r},{c}) -> {name}")
            ch, cw = fg.shape
            main = max(comps, key=lambda cp: len(cp[4]))
            m_cy = (main[0] + main[2]) / 2.0
            m_cx = (main[1] + main[3]) / 2.0
            mask = np.zeros(fg.shape, dtype=bool)
            for miny, minx, maxy, maxx, pts in comps:
                cy = (miny + maxy) / 2.0
                cx = (minx + maxx) / 2.0
                near_edge = minx <= 1 or miny <= 1 or maxx >= cw - 2 or maxy >= ch - 2
                if (miny, minx, maxy, maxx) == main[:4] or (
                    keep_all_centered
                    and not near_edge
                    and len(pts) >= 70
                    and abs(cy - m_cy) < ch * 0.44
                    and abs(cx - m_cx) < cw * 0.44
                ) or (
                    not keep_all_centered
                    and not near_edge
                    and len(pts) >= 160
                    and abs(cy - m_cy) < ch * 0.36
                    and abs(cx - m_cx) < cw * 0.42
                ):
                    ys = np.array([p[0] for p in pts])
                    xs = np.array([p[1] for p in pts])
                    mask[ys, xs] = True
            rgba = to_clean_rgba(cell, mask, is_bg, dist, thresh)
            out_path = os.path.join(out_dir, f"{name}.png")
            save_sprite(rgba, out_path, max_dim)


def extract_sheet_by_components(
    src: str,
    out_dir: str,
    names_matrix: list[list[str]],
    row_splits: list[int] | int,
    thresh: float,
    max_dim: int,
    min_pixels: int = 2500,
):
    """Full-image exterior flood-fill + connected-component extraction across N rows.
    Never slices a sprite outline at an arbitrary grid line."""
    rgb = np.array(Image.open(src).convert("RGB"))
    is_bg, dist = flood_fill_bg(rgb, thresh=thresh)
    fg = ~is_bg
    comps = find_components(fg, min_pixels=min_pixels)

    splits = [row_splits] if isinstance(row_splits, int) else list(row_splits)
    num_rows = len(names_matrix)
    assert len(splits) == num_rows - 1, f"Expected {num_rows - 1} row splits, got {len(splits)}"

    rows: list[list] = [[] for _ in range(num_rows)]
    for cp in comps:
        cy = (cp[0] + cp[2]) / 2.0
        r_idx = 0
        for sp in splits:
            if cy >= sp:
                r_idx += 1
        rows[r_idx].append(cp)

    for r_idx in range(num_rows):
        rows[r_idx].sort(key=lambda c: (c[1] + c[3]) / 2.0)
        assert len(rows[r_idx]) == len(names_matrix[r_idx]), (
            f"{src} row {r_idx} mismatch: {len(rows[r_idx])} vs {len(names_matrix[r_idx])}"
        )

    for r_idx, row_comps in enumerate(rows):
        for c_idx, (miny, minx, maxy, maxx, pts) in enumerate(row_comps):
            mask = np.zeros(fg.shape, dtype=bool)
            ys = np.array([p[0] for p in pts])
            xs = np.array([p[1] for p in pts])
            mask[ys, xs] = True
            y0 = max(0, miny - 3)
            y1 = min(rgb.shape[0], maxy + 4)
            x0 = max(0, minx - 3)
            x1 = min(rgb.shape[1], maxx + 4)
            rgba = to_clean_rgba(rgb[y0:y1, x0:x1], mask[y0:y1, x0:x1], is_bg[y0:y1, x0:x1], dist[y0:y1, x0:x1], thresh)
            out_path = os.path.join(out_dir, f"{names_matrix[r_idx][c_idx]}.png")
            save_sprite(rgba, out_path, max_dim)


def extract_staff_clustered(src: str, out_dir: str, names: list[str], thresh: float = 24.0, max_dim: int = 220):
    """Extract staff characters via full-image connected-component clustering so overlapping
    horizontal extents (fox waiter's tray + steam, bear's soap bubbles) stay 100% intact."""
    rgb = np.array(Image.open(src).convert("RGB"))
    is_bg, dist = flood_fill_bg(rgb, thresh=thresh)
    fg = ~is_bg
    comps = find_components(fg, min_pixels=25)

    mains = [c for c in comps if len(c[4]) >= 20000]
    mains.sort(key=lambda c: (c[1] + c[3]) / 2.0)
    assert len(mains) == len(names), f"Staff main count mismatch: {len(mains)} vs {len(names)}"

    # Build subsampled point clouds for fast exact Euclidean nearest-main assignment
    main_pts = []
    clusters: list[list] = []
    for c in mains:
        pts_arr = np.array(c[4][::8], dtype=np.float32)
        main_pts.append(pts_arr)
        clusters.append([c])

    main_ids = {id(c) for c in mains}
    for c in comps:
        if id(c) in main_ids:
            continue
        sub_pts = np.array(c[4][::2], dtype=np.float32)
        best_i = -1
        best_d2 = 1e12
        for i, mpts in enumerate(main_pts):
            # Pairwise squared distance between sub_pts and mpts
            diff = sub_pts[:, None, :] - mpts[None, :, :]
            d2 = float(np.min(np.sum(diff * diff, axis=2)))
            if d2 < best_d2:
                best_d2 = d2
                best_i = i
        if best_i >= 0 and best_d2 <= 70.0 * 70.0:
            clusters[best_i].append(c)

    for idx, name in enumerate(names):
        mask = np.zeros(fg.shape, dtype=bool)
        miny, minx = rgb.shape[0], rgb.shape[1]
        maxy, maxx = 0, 0
        for c in clusters[idx]:
            miny = min(miny, c[0])
            minx = min(minx, c[1])
            maxy = max(maxy, c[2])
            maxx = max(maxx, c[3])
            ys = np.array([p[0] for p in c[4]])
            xs = np.array([p[1] for p in c[4]])
            mask[ys, xs] = True
        y0 = max(0, miny - 3)
        y1 = min(rgb.shape[0], maxy + 4)
        x0 = max(0, minx - 3)
        x1 = min(rgb.shape[1], maxx + 4)
        rgba = to_clean_rgba(rgb[y0:y1, x0:x1], mask[y0:y1, x0:x1], is_bg[y0:y1, x0:x1], dist[y0:y1, x0:x1], thresh)
        save_sprite(rgba, os.path.join(out_dir, f"{name}.png"), max_dim)


def draw_line_mask(mask: np.ndarray, y0: int, x0: int, y1: int, x1: int, thickness: int = 2):
    steps = max(abs(y1 - y0), abs(x1 - x0), 1) * 2
    h, w = mask.shape
    for i in range(steps + 1):
        t = i / float(steps)
        yy = int(round(y0 + (y1 - y0) * t))
        xx = int(round(x0 + (x1 - x0) * t))
        for dy in range(-thickness, thickness + 1):
            for dx in range(-thickness, thickness + 1):
                ny, nx = yy + dy, xx + dx
                if 0 <= ny < h and 0 <= nx < w:
                    mask[ny, nx] = True


def fill_anger_puff(rgb_full: np.ndarray, mask_full: np.ndarray, is_bg_full: np.ndarray,
                    p0: tuple[int, int], p1: tuple[int, int], seed: tuple[int, int]):
    """Close the open bottom mouth of an anger puff cloud between p0 and p1, flood-fill
    the interior from seed, and paint it crisp opaque white."""
    h, w, _ = rgb_full.shape
    luma = rgb_full.mean(axis=2)
    barrier = luma < 150
    draw_line_mask(barrier, p0[0], p0[1], p1[0], p1[1], thickness=2)

    sy, sx = seed
    assert not barrier[sy, sx], f"Anger puff seed {seed} hit barrier!"
    filled = np.zeros((h, w), dtype=bool)
    q = deque([(sy, sx)])
    filled[sy, sx] = True
    count = 0
    while q:
        cy, cx = q.popleft()
        count += 1
        assert count < 2500, f"Anger puff fill escaped! seed={seed}"
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not filled[ny, nx] and not barrier[ny, nx]:
                filled[ny, nx] = True
                q.append((ny, nx))

    mask_full[filled] = True
    is_bg_full[filled] = False
    # Paint crisp warm-white interior while preserving anti-aliased edge pixels near dark outline
    bright = filled & (luma > 215)
    rgb_full[bright] = np.array([255, 253, 248], dtype=np.uint8)


def extract_mascots_fixed(src: str, out_dir: str, thresh: float = 24.0, max_dim: int = 200):
    rgb = np.array(Image.open(src).convert("RGB"))
    is_bg, dist = flood_fill_bg(rgb, thresh=thresh)
    fg = ~is_bg

    names = [
        ["staff_subchef", "cat_thought", "cat_angry", "cat_yum"],
        ["mascot_mouse_chef", "mouse_thought", "mouse_angry", "mouse_yum"],
    ]
    row_bounds = [(0, 336), (336, 682)]
    col_bounds = [(0, 255), (255, 516), (516, 758), (758, 1024)]

    # Exact puff closing coordinates on the 1024x682 mascots sheet
    puff_specs = {
        "cat_angry": ((94, 704), (104, 726), (80, 722)),
        "mouse_angry": ((415, 709), (425, 727), (402, 724)),
    }

    for r, (y0, y1) in enumerate(row_bounds):
        for c, (x0, x1) in enumerate(col_bounds):
            name = names[r][c]
            cell_rgb = rgb[y0:y1, x0:x1].copy()
            cell_bg = is_bg[y0:y1, x0:x1].copy()
            cell_dist = dist[y0:y1, x0:x1].copy()
            cell_fg = ~cell_bg

            comps = find_components(cell_fg, min_pixels=60)
            assert comps, f"No component for mascot {name}"
            ch, cw = cell_fg.shape
            mask = np.zeros(cell_fg.shape, dtype=bool)
            for miny, minx, maxy, maxx, pts in comps:
                near_edge = minx <= 1 or miny <= 1 or maxx >= cw - 2 or maxy >= ch - 2
                if not near_edge or len(pts) > 5000:
                    ys = np.array([p[0] for p in pts])
                    xs = np.array([p[1] for p in pts])
                    mask[ys, xs] = True

            if name in puff_specs:
                p0_g, p1_g, seed_g = puff_specs[name]
                p0 = (p0_g[0] - y0, p0_g[1] - x0)
                p1 = (p1_g[0] - y0, p1_g[1] - x0)
                seed = (seed_g[0] - y0, seed_g[1] - x0)
                fill_anger_puff(cell_rgb, mask, cell_bg, p0, p1, seed)

            rgba = to_clean_rgba(cell_rgb, mask, cell_bg, cell_dist, thresh)
            save_sprite(rgba, os.path.join(out_dir, f"{name}.png"), max_dim)


def remove_ground_shadow_and_trapped_bg(cell: np.ndarray, is_bg: np.ndarray, dist: np.ndarray, thresh: float = 24.0):
    """Remove un-outlined beige/tan ground shadow around boots AND open up any trapped cream
    background triangle between legs, while stopping strictly at dark #2B1B17 outlines."""
    h, w, _ = cell.shape
    f = cell.astype(np.float32)
    samples = np.array([f[2, 2], f[2, w - 3], f[h - 3, 2], f[h - 3, w - 3]], dtype=np.float32)
    bg_color = np.median(samples, axis=0)
    shadow_color = np.array([204.0, 175.0, 152.0], dtype=np.float32)

    # Distance from each pixel to the line segment connecting bg_color and shadow_color
    v = shadow_color - bg_color
    vv = float(np.dot(v, v))
    diff = f - bg_color
    t = np.clip(np.sum(diff * v, axis=2) / vv, -0.1, 1.35)
    proj = bg_color + t[:, :, None] * v
    dist_seg = np.sqrt(np.sum((f - proj) ** 2, axis=2))

    luma = f.mean(axis=2)
    r_ch, g_ch, b_ch = f[:, :, 0], f[:, :, 1], f[:, :, 2]

    # Find vertical extent of non-bg foreground
    ys, _ = np.where(~is_bg)
    if len(ys) == 0:
        return is_bg, dist
    max_y = int(ys.max())
    shadow_y_min = max(0, max_y - 46)

    # Shadow candidate: warm beige/tan near bg-to-shadow ramp, NOT dark outline, NOT saturated yellow/red/blue
    can_eat_shadow = (
        (luma >= 140.0)
        & (b_ch >= 118.0)
        & ((r_ch - b_ch) <= 72.0)
        & ((r_ch - g_ch) >= 0.0)
        & (dist_seg < 26.0)
    )
    can_eat_bg = dist < thresh

    new_bg = is_bg.copy()
    q: deque[tuple[int, int]] = deque()
    # Seed from existing exterior bg pixels in the lower region (y >= shadow_y_min - 45 so leg gap opens cleanly)
    seed_y_min = max(0, max_y - 95)
    by, bx = np.where(is_bg[seed_y_min:, :])
    for y, x in zip(by + seed_y_min, bx):
        q.append((int(y), int(x)))

    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if seed_y_min <= ny < h and 0 <= nx < w and not new_bg[ny, nx]:
                if can_eat_bg[ny, nx] or (ny >= shadow_y_min and can_eat_shadow[ny, nx]):
                    new_bg[ny, nx] = True
                    q.append((ny, nx))

    eff_dist = dist.copy()
    eff_dist[shadow_y_min:, :] = np.minimum(dist[shadow_y_min:, :], dist_seg[shadow_y_min:, :])
    return new_bg, eff_dist


def compute_feet_center_x(fg_mask: np.ndarray) -> float:
    """Compute horizontal midpoint of the boots/feet in the bottom 15% of the chef silhouette."""
    ys, xs = np.where(fg_mask)
    min_y, max_y = int(ys.min()), int(ys.max())
    foot_band = fg_mask & (np.arange(fg_mask.shape[0])[:, None] >= max_y - int((max_y - min_y) * 0.14))
    _, fxs = np.where(foot_band)
    if len(fxs) == 0:
        return float((xs.min() + xs.max()) / 2.0)
    return float((fxs.min() + fxs.max()) / 2.0)


def extract_chef_poses(src: str, out_dir: str, thresh: float = 24.0, max_dim: int = 220):
    """Extract official Idle, Walking, and Celebrating poses from the 2x3 pose sheet,
    excluding bottom label pills & ground shadows, keeping golden rays on Celebrating,
    and aligning bottom-center feet nicely."""
    rgb = np.array(Image.open(src).convert("RGB"))
    # Exact empty gaps verified on 1024x682 sheet:
    # Row 0 chars: y=8..276, gap y=277..278, pills y=279..323
    # Row 1 chars: y=336..610, gap y=611..615, pills y=616..664
    # Col gaps: x=0..62, x=317..377, x=616..677, x=957..1023
    specs = [
        ("idle",        (60, 0,   345, 277), False),
        ("walking",     (345, 0,  645, 277), False),
        ("celebrating", (650, 328, 960, 613), True),
    ]
    for name, (x0, y0, x1, y1), keep_rays in specs:
        cell = rgb[y0:y1, x0:x1]
        is_bg, dist = flood_fill_bg(cell, thresh=thresh)
        is_bg, eff_dist = remove_ground_shadow_and_trapped_bg(cell, is_bg, dist, thresh=thresh)
        fg = ~is_bg
        comps = find_components(fg, min_pixels=40)
        assert comps, f"No component for chef pose {name}"
        main = max(comps, key=lambda c: len(c[4]))
        mask = np.zeros(fg.shape, dtype=bool)

        # Keep main body component; for celebrating also keep golden starburst rays
        for miny, minx, maxy, maxx, pts in comps:
            if (miny, minx, maxy, maxx) == main[:4]:
                ys = np.array([p[0] for p in pts])
                xs = np.array([p[1] for p in pts])
                mask[ys, xs] = True
            elif keep_rays and len(pts) >= 50:
                ys = np.array([p[0] for p in pts])
                xs = np.array([p[1] for p in pts])
                # Verify it is golden yellow ray (R > 200, G > 140, B < 130)
                sub = cell[ys, xs].astype(np.float32)
                if sub[:, 0].mean() > 200 and sub[:, 1].mean() > 140 and sub[:, 2].mean() < 130:
                    mask[ys, xs] = True

        # Re-mark any dropped components as background
        final_bg = ~mask
        feet_cx = compute_feet_center_x(mask)
        rgba = to_clean_rgba(cell, mask, final_bg, eff_dist, thresh)
        save_sprite(rgba, os.path.join(out_dir, f"{name}.png"), max_dim, center_x_px=feet_cx)


def remove_steak_plate_from_chef(cell: np.ndarray, main_mask: np.ndarray, is_bg: np.ndarray, eff_dist: np.ndarray, thresh: float):
    """Surgically erase ONLY the oval white plate + steak + plate outline on the chef's right side,
    preserving 100% of her head, hair, hat, torso, outstretched peach arm & palm, and the crisp
    #2B1B17 outline along her cheek/hair and the top & fingertip of her outstretched palm."""
    h, w, _ = cell.shape
    f = cell.astype(np.float32)
    r, g, b = f[:, :, 0], f[:, :, 1], f[:, :, 2]
    luma = f.mean(axis=2)

    ys_fg, xs_fg = np.where(main_mask)
    fg_y0, fg_y1 = int(ys_fg.min()), int(ys_fg.max())
    fg_x0, fg_x1 = int(xs_fg.min()), int(xs_fg.max())
    fg_h = fg_y1 - fg_y0

    # 1. Locate the bright neutral-white porcelain rim of the plate on the far right side
    search_x0 = max(fg_x0, fg_x1 - 92)
    search_y0 = fg_y0 + int(fg_h * 0.30)
    search_y1 = fg_y0 + int(fg_h * 0.62)

    yy_grid, xx_grid = np.mgrid[0:h, 0:w]
    in_search = (
        main_mask
        & (xx_grid >= search_x0)
        & (xx_grid <= fg_x1)
        & (yy_grid >= search_y0)
        & (yy_grid <= search_y1)
    )
    white_cand = in_search & (luma > 205.0) & ((r - b) < 35.0)
    w_comps = find_components(white_cand, min_pixels=80)
    assert w_comps, "Could not locate white plate rim in chef skin!"
    white_rim = max(w_comps, key=lambda c: len(c[4]))
    w_y0, w_x0, w_y1, w_x1, _ = white_rim

    # 2. Define the tight plate+steak zone
    #    - Horizontally: from (w_x0 - 5) to fg_x1
    #    - Vertically: from (w_y0 - 26) (clears top of steak while staying well below diner hat brim!)
    #      down to (w_y1 + 8) (covers plate's lower dark outline)
    pz_x0 = max(0, w_x0 - 5)
    pz_y0 = max(0, w_y0 - 26)
    pz_y1 = min(h - 1, w_y1 + 8)

    in_plate_zone = (
        main_mask
        & (xx_grid >= pz_x0)
        & (xx_grid <= fg_x1)
        & (yy_grid >= pz_y0)
        & (yy_grid <= pz_y1)
    )

    # 3. Identify peach arm/palm interior pixels cleanly!
    #    Her outstretched forearm & palm sit directly underneath w_y1 (or connect from left of pz_x0).
    is_peach_skin = (
        main_mask
        & (r > 195.0)
        & (g > 130.0)
        & (g < 220.0)
        & (b > 95.0)
        & (b < 190.0)
        & ((r - b) > 34.0)
        & (yy_grid >= w_y1 - 2)
        & (yy_grid <= w_y1 + 35)
    )

    # 4. Identify ALL kept non-plate interior pixels:
    #    - Everything outside in_plate_zone (head, hair, hat, face, torso, sleeves, legs, boots, lower arm)
    #    - Plus peach palm skin pixels that might reach up to w_y1
    #    - Plus any non-white hair/cheek pixels along the leftmost 4px strip [pz_x0 .. w_x0 - 1]
    #      that are NOT bright white plate rim
    plate_core = (
        main_mask
        & (xx_grid >= w_x0 - 1)
        & (xx_grid <= fg_x1)
        & (yy_grid >= pz_y0)
        & (yy_grid <= w_y1 + 1)
        & (~is_peach_skin)
    )
    # Dark ink pixels (outline) vs non-ink interior
    is_ink = main_mask & (luma < 90.0)
    # Also exclude white/light-gray plate rim pixels touching w_x0 - 3..w_x0
    plate_white_ext = in_plate_zone & (luma > 185.0) & ((r - b) < 35.0) & (~is_peach_skin)

    # Kept interior = everything in main_mask that is NOT in plate_core, NOT plate_white_ext,
    # and NOT dark ink inside the plate zone
    kept_interior = (main_mask & (~in_plate_zone)) | is_peach_skin
    # Also keep any non-ink body/cheek/hair pixels in the thin left margin [pz_x0 .. w_x0 - 2]
    left_margin_body = (
        in_plate_zone
        & (xx_grid < w_x0 - 1)
        & (~is_ink)
        & (~plate_white_ext)
    )
    kept_interior |= left_margin_body

    # 4b. Now that the plate wall is gone, flood-fill from the erased plate region into any
    #     newly-exposed trapped cream background pocket (between cheek, neck/sleeve, and plate!)
    #     stopping strictly at dark #2B1B17 outlines or non-background colors!
    samples_bg = np.array([f[2, 2], f[2, w - 3], f[h - 3, 2], f[h - 3, w - 3]], dtype=np.float32)
    bg_color = np.median(samples_bg, axis=0)
    dist_bg = np.sqrt(np.sum((f - bg_color) ** 2, axis=2))
    erased_seed = main_mask & (~kept_interior)
    trapped_bg = np.zeros((h, w), dtype=bool)
    q_trap: deque[tuple[int, int]] = deque()
    sy_arr, sx_arr = np.where(erased_seed)
    for sy_i, sx_i in zip(sy_arr, sx_arr):
        q_trap.append((int(sy_i), int(sx_i)))
    visited_trap = erased_seed.copy()
    while q_trap:
        cy, cx = q_trap.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited_trap[ny, nx]:
                if kept_interior[ny, nx] and dist_bg[ny, nx] < 32.0 and luma[ny, nx] > 160.0:
                    visited_trap[ny, nx] = True
                    trapped_bg[ny, nx] = True
                    q_trap.append((ny, nx))
    kept_interior = kept_interior & (~trapped_bg)

    # 5. Preserve exact crisp ~3.8px dark #2B1B17 ink outline ONLY where it borders kept_interior!
    #    This automatically keeps:
    #    - The right outline of her cheek, hair, and sleeve/shoulder
    #    - The top & fingertip outline of her outstretched peach palm
    #    And automatically erases 100% of the plate's outer dark outline and steak's dark outline!
    outline_halo = dilate_disk(kept_interior, radius=3.8)
    ink_keep = is_ink & outline_halo & (~plate_white_ext) & (~trapped_bg)
    new_mask = kept_interior | ink_keep

    # 6. Keep ONLY the main connected component (drops any 1-2px isolated specks)
    comps = find_components(new_mask, min_pixels=500)
    assert comps, "Plate removal left empty chef!"
    body = max(comps, key=lambda c: len(c[4]))
    clean_mask = np.zeros_like(new_mask)
    bys = np.array([p[0] for p in body[4]])
    bxs = np.array([p[1] for p in body[4]])
    clean_mask[bys, bxs] = True

    # 7. Clean anti-aliased de-fringing on the newly exposed edge where the white plate / trapped bg touched
    erased_plate = main_mask & (~clean_mask)
    erased_neighbor = dilate_disk(erased_plate, radius=1.5) & clean_mask
    out_rgb = cell.copy()
    out_bg = is_bg | erased_plate
    eff_dist_plate = np.minimum(eff_dist, dist_bg)

    # Compute clean RGBA; darken any bright white plate fringe on the newly exposed dark outline
    rgba = to_clean_rgba(out_rgb, clean_mask, out_bg, eff_dist_plate, thresh)
    arr = np.array(rgba)
    fringe = erased_neighbor & (luma > 95.0) & (~kept_interior)
    if np.any(fringe):
        arr[fringe, 0] = 43
        arr[fringe, 1] = 27
        arr[fringe, 2] = 23
        arr[fringe, 3] = np.clip((220.0 - luma[fringe]) * 1.8, 40, 220).astype(np.uint8)
    return Image.fromarray(arr, mode="RGBA"), clean_mask


def extract_chefs_and_skins(src: str, sets_dir: str, skins_dir: str, thresh: float = 24.0, max_dim: int = 220):
    """Extract both:
    - public/assets/sprites/chefs/set_*.png (full outfit with plate for Wardrobe cards, unclipped!)
    - public/assets/sprites/chef_skins/*.png (plate + steak + steam cleanly removed, shadow-free,
      bottom-center feet aligned nicely for live gameplay rendering!)."""
    rgb = np.array(Image.open(src).convert("RGB"))
    # Exact empty gutters on 1024x682 sheet:
    # empty rows: [(0, 5), (314, 325), (668, 681)] -> split y=320
    # empty cols: [(0, 111), (357, 388), (642, 669), (945, 1023)] -> splits x=372, x=655
    cells = [
        ("diner",  (100, 0,   372, 320)),
        ("retro",  (372, 0,   655, 320)),
        ("cafe",   (655, 0,   960, 320)),
        ("pizza",  (100, 320, 372, 678)),
        ("pastry", (372, 320, 655, 678)),
        ("beach",  (655, 320, 960, 678)),
    ]

    for name, (x0, y0, x1, y1) in cells:
        cell = rgb[y0:y1, x0:x1]
        is_bg, dist = flood_fill_bg(cell, thresh=thresh)

        # A. Keep chefs/set_*.png intact (and unclipped!) for Wardrobe preview cards
        fg_set = ~is_bg
        comps_set = find_components(fg_set, min_pixels=80)
        assert comps_set, f"No component for set_{name}"
        mask_set = np.zeros(fg_set.shape, dtype=bool)
        for miny, minx, maxy, maxx, pts in comps_set:
            if len(pts) >= 400:
                ys = np.array([p[0] for p in pts])
                xs = np.array([p[1] for p in pts])
                mask_set[ys, xs] = True
        rgba_set = to_clean_rgba(cell, mask_set, ~mask_set, dist, thresh)
        save_sprite(rgba_set, os.path.join(sets_dir, f"set_{name}.png"), max_dim)

        # B. Plate-free, steam-free, shadow-free chef_skins/*.png
        is_bg_clean, eff_dist = remove_ground_shadow_and_trapped_bg(cell, is_bg, dist, thresh=thresh)
        fg_clean = ~is_bg_clean
        comps_clean = find_components(fg_clean, min_pixels=1000)
        assert comps_clean, f"No body component for chef_skin {name}"
        main = max(comps_clean, key=lambda c: len(c[4]))
        main_mask = np.zeros(fg_clean.shape, dtype=bool)
        ys = np.array([p[0] for p in main[4]])
        xs = np.array([p[1] for p in main[4]])
        main_mask[ys, xs] = True

        rgba_skin, clean_mask = remove_steak_plate_from_chef(cell, main_mask, is_bg_clean, eff_dist, thresh)
        feet_cx = compute_feet_center_x(clean_mask)
        save_sprite(rgba_skin, os.path.join(skins_dir, f"{name}.png"), max_dim, center_x_px=feet_cx)


def main():
    def p(key: str) -> str:
        return os.path.join(REF_DIR, FILES[key])

    # 1. Town Map background
    os.makedirs(BG_OUT, exist_ok=True)
    tm = Image.open(p("town_map")).convert("RGB")
    tm.save(os.path.join(BG_OUT, "town_map.jpg"), "JPEG", quality=88, optimize=True)

    # 2. Stoves (2x3)
    extract_sheet_by_components(
        p("stoves"),
        os.path.join(OUT_ROOT, "stoves"),
        [["stove_old", "stove_red2", "stove_blue4"], ["griddle_orange", "oven_pizza", "stove_mint2"]],
        row_splits=330,
        thresh=34.0,
        max_dim=240,
    )

    # 3. Animals (2x4)
    extract_sheet_by_components(
        p("animals"),
        os.path.join(OUT_ROOT, "animals"),
        [["cat_orange", "cat_grey", "mouse", "bunny"], ["duck", "bear", "fox", "dog"]],
        row_splits=340,
        thresh=30.0,
        max_dim=220,
    )

    # 4. Foods 4x5 (original)
    rgb_full = np.array(Image.open(p("foods")).convert("RGB"))
    row_bounds = [(0, 160), (154, 278), (274, 404), (400, 576)]
    col_bounds = [(0, 214), (208, 418), (414, 612), (608, 808), (804, 1024)]
    food_names = [
        ["raw_tomato", "raw_lettuce", "raw_carrot", "raw_steak", "raw_potato"],
        ["prep_tomato", "prep_lettuce", "prep_carrot", "raw_patty", "prep_potato"],
        ["cooked_steak", "cooked_patty", "dish_fries", "dish_soup", "dish_salad"],
        ["dish_burger", "dish_steak_salad", "dish_pizza_margherita", "dish_coffee", "dish_cake"],
    ]
    for r, (y0, y1) in enumerate(row_bounds):
        for c, (x0, x1) in enumerate(col_bounds):
            cell_rgb = rgb_full[y0:y1, x0:x1]
            is_bg, dist = flood_fill_bg(cell_rgb, thresh=30.0)
            fg = ~is_bg
            comps = find_components(fg, min_pixels=80)
            ch, cw = fg.shape
            main = max(comps, key=lambda cp: len(cp[4]))
            m_cy, m_cx = (main[0] + main[2]) / 2.0, (main[1] + main[3]) / 2.0
            mask = np.zeros(fg.shape, dtype=bool)
            for miny, minx, maxy, maxx, pts in comps:
                cy, cx = (miny + maxy) / 2.0, (minx + maxx) / 2.0
                near_edge = minx <= 1 or miny <= 1 or maxx >= cw - 2 or maxy >= ch - 2
                if (miny, minx, maxy, maxx) == main[:4] or (
                    not near_edge and len(pts) >= 200 and abs(cy - m_cy) < ch * 0.36 and abs(cx - m_cx) < cw * 0.42
                ):
                    ys = np.array([pt[0] for pt in pts])
                    xs = np.array([pt[1] for pt in pts])
                    mask[ys, xs] = True
            rgba = to_clean_rgba(cell_rgb, mask, is_bg, dist, 30.0)
            save_sprite(rgba, os.path.join(OUT_ROOT, "foods", f"{food_names[r][c]}.png"), 160)

    # 5. Cafe & Bakery Foods (3x4) — full-image components so cake slice strawberry is NEVER clipped!
    extract_sheet_by_components(
        p("cafe_foods"),
        os.path.join(OUT_ROOT, "foods"),
        [
            ["dish_espresso", "dish_latte", "dish_iced_coffee", "dish_lemonade"],
            ["dish_croissant", "dish_cinnamon_roll", "dish_donut", "dish_cookie"],
            ["dish_cake_slice", "dish_muffin", "dish_fruit_tart", "dish_cupcake"],
        ],
        row_splits=[270, 484],
        thresh=24.0,
        max_dim=160,
        min_pixels=5000,
    )

    # 6. Staff (1x4 clustered on full image so fox waiter tray + steam are 100% intact) + Mascots (fixed anger puffs)
    extract_staff_clustered(
        p("staff"),
        os.path.join(OUT_ROOT, "staff"),
        ["staff_waiter", "staff_helper", "staff_dishwasher", "staff_host"],
        thresh=24.0,
        max_dim=220,
    )
    extract_mascots_fixed(
        p("mascots"),
        os.path.join(OUT_ROOT, "staff"),
        thresh=24.0,
        max_dim=200,
    )

    # 7. Wardrobe items (3x4)
    extract_grid(
        p("wardrobe"),
        os.path.join(OUT_ROOT, "wardrobe"),
        [
            ["hat_toque", "hat_beret", "hat_diner", "hat_bandana"],
            ["apron_red", "apron_mint", "apron_lilac", "apron_gold"],
            ["acc_glasses", "acc_star_pin", "acc_tomato_pin", "acc_scarf"],
        ],
        max_dim=160,
        thresh=30.0,
    )

    # 8. Official Chef Poses (idle, walking, celebrating) + 6 Official Chef Outfits (sets + plate-free skins)
    extract_chef_poses(
        p("chef_poses"),
        os.path.join(OUT_ROOT, "chef_poses"),
        thresh=24.0,
        max_dim=220,
    )
    extract_chefs_and_skins(
        p("chefs"),
        os.path.join(OUT_ROOT, "chefs"),
        os.path.join(OUT_ROOT, "chef_skins"),
        thresh=24.0,
        max_dim=220,
    )

    # 9. Appliances (2x3)
    extract_grid(
        p("appliances"),
        os.path.join(OUT_ROOT, "appliances"),
        [
            ["espresso", "blender", "mixer"],
            ["fryer", "dishwasher", "warming_oven"],
        ],
        max_dim=220,
        thresh=28.0,
    )

    # 10. Prep & Assembly Benches (2x3)
    extract_grid(
        p("benches"),
        os.path.join(OUT_ROOT, "benches"),
        [
            ["bench_wood", "bench_red2", "bench_blue_bar"],
            ["bench_pizza", "bench_salad", "bench_cake"],
        ],
        max_dim=220,
        thresh=30.0,
    )

    # 11. Fridges & Storage (2x3)
    extract_grid(
        p("fridges"),
        os.path.join(OUT_ROOT, "fridges"),
        [
            ["fridge_mint", "fridge_pro", "rack_veggies"],
            ["pantry_wood", "chiller_drawers", "freezer_purple"],
        ],
        max_dim=220,
        thresh=30.0,
    )

    # 12. Decor & Furniture (2x4) — full-image components so table_diner tabletop is 100% opaque & unclipped!
    extract_sheet_by_components(
        p("decor"),
        os.path.join(OUT_ROOT, "decor"),
        [
            ["table_diner", "table_cafe", "chair_wood", "booth_retro"],
            ["planter_box", "lamp_red", "wall_clock", "jukebox"],
        ],
        row_splits=256,
        thresh=22.0,
        max_dim=200,
        min_pixels=5000,
    )

    # 13. Utensils (3x4) — full-image components so plate_stack is 100% opaque & unclipped!
    extract_sheet_by_components(
        p("utensils"),
        os.path.join(OUT_ROOT, "utensils"),
        [
            ["cutting_board", "ladle", "spatula", "tongs"],
            ["whisk", "colander", "rolling_pin", "pizza_cutter"],
            ["serving_tray", "kitchen_timer", "oven_mitt", "plate_stack"],
        ],
        row_splits=[274, 495],
        thresh=22.0,
        max_dim=160,
        min_pixels=5000,
    )

    # 14. UI Icons (3x4 inside wooden frame)
    extract_grid(
        p("ui_icons"),
        os.path.join(OUT_ROOT, "ui"),
        [
            [None, None, None, "ui_hourglass"],
            ["ui_prep", "ui_cook", "ui_ready", "ui_fire"],
            ["burnt_food", "ui_coin", "ui_tip_jar", "ui_locked_shop"],
        ],
        max_dim=160,
        thresh=28.0,
        crop_box=(28, 92, 996, 738),
        keep_all_centered=True,
    )

    # Copy burnt_food to foods/ as well for convenience
    burnt_src = Image.open(os.path.join(OUT_ROOT, "ui", "burnt_food.png"))
    burnt_src.save(os.path.join(OUT_ROOT, "foods", "burnt_food.png"), "PNG")

    # Verify all generated PNGs
    total = 0
    for root, _, files in os.walk(OUT_ROOT):
        for f in files:
            if f.endswith(".png"):
                fp = os.path.join(root, f)
                im = Image.open(fp)
                assert im.mode == "RGBA", f"{fp} not RGBA"
                w, h = im.size
                assert w > 16 and h > 16, f"{fp} too small: {im.size}"
                assert im.getpixel((0, 0))[3] == 0, f"{fp} top-left not transparent"
                total += 1

    # Strict regression assertions for previously buggy sprites
    td = np.array(Image.open(os.path.join(OUT_ROOT, "decor", "table_diner.png")))
    assert (td[int(td.shape[0] * 0.38):int(td.shape[0] * 0.44), int(td.shape[1] * 0.30):int(td.shape[1] * 0.70), 3] == 255).all(), (
        "table_diner tabletop has transparent holes!"
    )
    ps = np.array(Image.open(os.path.join(OUT_ROOT, "utensils", "plate_stack.png")))
    assert (ps[int(ps.shape[0] * 0.25):int(ps.shape[0] * 0.55), int(ps.shape[1] * 0.25):int(ps.shape[1] * 0.75), 3] == 255).all(), (
        "plate_stack has transparent holes!"
    )
    print(f"ALL {total} SPRITES + town_map.jpg EXTRACTED AND VERIFIED!")


if __name__ == "__main__":
    main()
