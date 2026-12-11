import sys, numpy as np, cv2
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = cv2.imread(src)
W = 480; H = round(im.shape[0] * W / im.shape[1])
small = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
# 도트 느낌: 대비 살짝 올리고 64색 팔레트로 양자화(디더링 없이 또렷하게)
small = cv2.convertScaleAbs(small, alpha=1.08, beta=-6)
pil = Image.fromarray(cv2.cvtColor(small, cv2.COLOR_BGR2RGB)).quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
a = np.array(pil)
# 아래 44줄은 게임 동굴 바닥으로 자연스럽게 녹아들게 투명도 그라데이션(베이어 패턴)
B = np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])
for y in range(H - 30, H):
    t = (y - (H - 30)) / 30
    for x in range(W):
        if t > (B[y % 4][x % 4] + 0.5) / 16: a[y, x, 3] = 0
Image.fromarray(a).save(out, optimize=True)
print(W, H)
