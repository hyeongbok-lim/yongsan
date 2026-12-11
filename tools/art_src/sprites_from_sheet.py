#!/usr/bin/env python3
"""3×3 몬스터 시트(초록 배경) → 게임용 도트 스프라이트 묶음(atlas).
칸마다 자르기 → 초록 제거·번짐 제거 → 게임 크기로 축소 → 20색 양자화 → 1px 외곽선.
사용법: python3 sprites_from_sheet.py sheet.png out.png out.json
"""
import sys, json, numpy as np, cv2
src, out_png, out_json = sys.argv[1:4]
NAMES = ['gob', 'rat', 'shd', 'bur', 'sac', 'sha', 'gold', 'hero', 'sq']
HEIGHT = {'gob': 36, 'rat': 26, 'shd': 38, 'bur': 34, 'sac': 42, 'sha': 40, 'gold': 34, 'hero': 54, 'sq': 46}  # 480 격자 기준 키(px)
COLS = 3
# 다른 시트: 4번째 인자로 {"cols":2,"names":[...],"height":{...}} JSON
if len(sys.argv) > 4:
    L = json.loads(sys.argv[4]); COLS = L['cols']; NAMES = L['names']; HEIGHT = L['height']
INK = np.array([23, 8, 18], np.uint8)  # #120817 (BGR)

im = cv2.imread(src); H, W = im.shape[:2]
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
b, g, r = [im[..., i].astype(int) for i in range(3)]
green = (g > 140) & (g > r + 60) & (g > b + 60)
alpha_full = (~green).astype(np.uint8) * 255
# 초록 번짐 제거: 초록이 다른 채널보다 튀면 깎는다
spill = g > np.maximum(r, b) + 10
im2 = im.copy(); im2[..., 1] = np.where(spill, np.maximum(r, b) + 10, g).clip(0, 255)

atlas_items, x_cursor = [], 0
cells = []
for k, name in enumerate(NAMES):
    rows = (len(NAMES) + COLS - 1) // COLS
    cy, cx = divmod(k, COLS)
    x0, x1, y0, y1 = cx * W // COLS, (cx + 1) * W // COLS, cy * H // rows, (cy + 1) * H // rows
    a = alpha_full[y0:y1, x0:x1]
    # 작은 잡티 제거(반짝이 별은 남김)
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 0).astype(np.uint8), 8)
    keep = np.zeros_like(a)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] >= 30: keep[lab == i] = 255
    ys, xs = np.nonzero(keep)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    rgb = im2[y0:y1, x0:x1][by0:by1, bx0:bx1]; al = keep[by0:by1, bx0:bx1]
    th = HEIGHT[name]; tw = max(1, round((bx1 - bx0) * th / (by1 - by0)))
    # 알파를 곱해서 줄여야 가장자리에 초록이 안 섞인다
    pm = (rgb.astype(np.float32) * (al[..., None] / 255.0))
    s_rgb = cv2.resize(pm, (tw, th), interpolation=cv2.INTER_AREA)
    s_a = cv2.resize(al.astype(np.float32), (tw, th), interpolation=cv2.INTER_AREA)
    s_rgb = (s_rgb / np.maximum(s_a[..., None] / 255.0, 1e-3)).clip(0, 255)
    A = s_a > 110
    # 20색 양자화(불투명 픽셀만)
    px = s_rgb[A].reshape(-1, 3).astype(np.float32)
    kk = min(20, len(px))
    _, lab2, cen = cv2.kmeans(px, kk, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 3, cv2.KMEANS_PP_CENTERS)
    q = np.zeros((th, tw, 3), np.uint8); q[A] = cen[lab2.ravel()].clip(0, 255).astype(np.uint8)
    # 1px 외곽선(바깥)
    pad = 1
    canvas = np.zeros((th + 2 * pad, tw + 2 * pad, 4), np.uint8)
    canvas[pad:pad + th, pad:pad + tw, :3] = q; canvas[pad:pad + th, pad:pad + tw, 3] = A * 255
    solid = canvas[..., 3] > 0
    dil = cv2.dilate(solid.astype(np.uint8), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)) > 0
    ring = dil & ~solid
    canvas[ring, :3] = INK; canvas[ring, 3] = 255
    cells.append((name, canvas))

hmax = max(c.shape[0] for _, c in cells)
total_w = sum(c.shape[1] + 2 for _, c in cells)
atlas = np.zeros((hmax, total_w, 4), np.uint8)
meta = {}
for name, c in cells:
    h, w = c.shape[:2]
    atlas[0:h, x_cursor:x_cursor + w] = c
    meta[name] = [x_cursor, 0, w, h]
    x_cursor += w + 2
cv2.imwrite(out_png, atlas)
json.dump(meta, open(out_json, 'w'))
print(meta)
