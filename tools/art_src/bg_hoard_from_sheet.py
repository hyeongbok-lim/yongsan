#!/usr/bin/env python3
"""왼쪽 바닥 + 오른쪽 황금산(초록 배경) 시트 → floor.png, hoard.png(단계별 묶음), hoard.json
사용법: python3 bg_hoard_from_sheet.py sheet.png 출력폴더
"""
import sys, json, numpy as np, cv2
src, outdir = sys.argv[1], sys.argv[2]
im = cv2.imread(src); H, W = im.shape[:2]

def kmeans_q(img, k, mask=None):
    px = (img[mask] if mask is not None else img.reshape(-1, 3)).astype(np.float32)
    _, lab, cen = cv2.kmeans(px, k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 3, cv2.KMEANS_PP_CENTERS)
    out = img.copy()
    q = cen[lab.ravel()].clip(0, 255).astype(np.uint8)
    if mask is not None: out[mask] = q
    else: out = q.reshape(img.shape)
    return out

# ── 바닥: 왼쪽 절반(초록이 시작되기 전까지) ──
g = im[..., 1].astype(int); r = im[..., 2].astype(int); b = im[..., 0].astype(int)
green = (g > 140) & (g > r + 60) & (g > b + 60)
cols = np.where(green.mean(0) > 0.5)[0]; split = cols.min()
floor = im[:, :split - 4]
floor = cv2.bilateralFilter(floor, 7, 30, 7)
fh = round(floor.shape[0] * 480 / floor.shape[1])
floor = cv2.resize(floor, (480, fh), interpolation=cv2.INTER_AREA)
floor = kmeans_q(floor, 32)
cv2.imwrite(f'{outdir}/floor.png', floor)

# ── 황금산: 오른쪽, 초록 제거 → 키 단계별로 ──
right = im[:, split:]; gm = green[:, split:]
a = (~gm).astype(np.uint8) * 255
n, lab, st, _ = cv2.connectedComponentsWithStats((a > 0).astype(np.uint8), 8)
big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); keep = (lab == big)
# 같은 덩어리 근처 조각(왕관 끝 등)도 포함
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 40: keep |= (lab == i)
ys, xs = np.nonzero(keep)
rgb = right[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy(); al = (keep[ys.min():ys.max() + 1, xs.min():xs.max() + 1] * 255).astype(np.uint8)
rr, gg, bb = rgb[..., 2].astype(int), rgb[..., 1].astype(int), rgb[..., 0].astype(int)
rgb[..., 1] = np.where(gg > np.maximum(rr, bb) + 10, np.maximum(rr, bb) + 10, gg).clip(0, 255)  # 초록 번짐 제거
INK = np.array([23, 8, 18], np.uint8)
STAGES = [14, 20, 28, 38, 50, 64, 80, 98, 118, 136]   # 480 격자 기준 높이
sheets, meta, y = [], {}, 0
for h in STAGES:
    w = round(rgb.shape[1] * h / rgb.shape[0])
    pm = rgb.astype(np.float32) * (al[..., None] / 255.0)
    s = cv2.resize(pm, (w, h), interpolation=cv2.INTER_AREA); sa = cv2.resize(al.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
    s = (s / np.maximum(sa[..., None] / 255.0, 1e-3)).clip(0, 255).astype(np.uint8)
    A = sa > 110
    s = kmeans_q(s, 24, A)
    c = np.zeros((h + 2, w + 2, 4), np.uint8); c[1:-1, 1:-1, :3] = s; c[1:-1, 1:-1, 3] = A * 255
    solid = c[..., 3] > 0
    ring = (cv2.dilate(solid.astype(np.uint8), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)) > 0) & ~solid
    c[ring, :3] = INK; c[ring, 3] = 255
    sheets.append(c); meta[h] = [0, y, c.shape[1], c.shape[0]]; y += c.shape[0] + 2
atlas = np.zeros((y, max(c.shape[1] for c in sheets), 4), np.uint8)
for h, c in zip(STAGES, sheets):
    x0, y0, w, hh = meta[h]; atlas[y0:y0 + hh, x0:x0 + w] = c
cv2.imwrite(f'{outdir}/hoard.png', atlas)
json.dump(meta, open(f'{outdir}/hoard.json', 'w'))
print('floor', floor.shape, 'hoard stages', list(meta.items())[-1])
