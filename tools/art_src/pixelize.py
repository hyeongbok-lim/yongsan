#!/usr/bin/env python3
"""목업(밑그림) → 진짜 도트: 낮은 격자로 줄이고, 32색 팔레트, 고립 픽셀 정리, 외곽선 강조.
사용법: python3 pixelize.py 입력.png 출력.png 격자폭(240|480) [팔레트.json]
"""
import sys, json, numpy as np, cv2
src, out, gw = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = cv2.imread(src)
im = cv2.bilateralFilter(im, 9, 40, 9)                     # 결은 살리고 잡티는 누름
gh = round(im.shape[0] * gw / im.shape[1])
small = cv2.resize(im, (gw, gh), interpolation=cv2.INTER_AREA).astype(np.float32)
# 32색 팔레트(k-means)
Z = small.reshape(-1, 3)
_, lab, cen = cv2.kmeans(Z, 32, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 4, cv2.KMEANS_PP_CENTERS)
cen = np.clip(cen, 0, 255).astype(np.uint8)
idx = lab.reshape(gh, gw)
# 명암 순서 정렬(밝기)
order = np.argsort(cen.sum(1)); rank = np.empty_like(order); rank[order] = np.arange(32)
# 고립 픽셀 정리: 8이웃 다수결(같은 색이 5개 이상이면 그 색)
for _ in range(2):
    pad = np.pad(idx, 1, mode='edge'); new = idx.copy()
    for y in range(gh):
        for x in range(gw):
            nb = pad[y:y+3, x:x+3].ravel(); nb = np.delete(nb, 4)
            v, c = np.unique(nb, return_counts=True)
            if c.max() >= 6 and v[c.argmax()] != idx[y, x] and (idx[y, x] not in nb[[1, 3, 4, 6]]):
                new[y, x] = v[c.argmax()]
    idx = new
img = cen[idx]
# 외곽선: 밝기 차이가 큰 경계에서 어두운 쪽 픽셀을 가장 어두운 팔레트 색으로
lum = img.astype(int).sum(2)
darkest = cen[order[0]]
edge = np.zeros_like(lum, bool)
for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
    sh = np.roll(np.roll(lum, dy, 0), dx, 1)
    edge |= (sh - lum > 230)
img[edge] = (img[edge] * 0.45 + darkest * 0.55).astype(np.uint8)
scale = 480 // gw
big = cv2.resize(img, (gw * scale, gh * scale), interpolation=cv2.INTER_NEAREST)
rgba = cv2.cvtColor(big, cv2.COLOR_BGR2BGRA)
# 아래쪽 30줄: 동굴 바닥으로 녹아들게(체커 패턴으로 투명)
H = rgba.shape[0]; B = np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])
for y in range(H - 30, H):
    t = (y - (H - 30)) / 30
    for x in range(rgba.shape[1]):
        if t > (B[(y // scale) % 4][(x // scale) % 4] + 0.5) / 16: rgba[y, x, 3] = 0
cv2.imwrite(out, rgba)
if len(sys.argv) > 4:
    json.dump([('#%02x%02x%02x' % tuple(int(v) for v in cen[i][::-1])) for i in order], open(sys.argv[4], 'w'))
print(gw, gh, '→', rgba.shape[1], rgba.shape[0])
