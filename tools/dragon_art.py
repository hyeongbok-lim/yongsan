#!/usr/bin/env python3
"""용 도트 생성기.

벡터 곡선(베지어)으로 용을 그리고 그라데이션으로 음영을 넣은 뒤,
도트 규칙(7단계 명암 양자화 + 베이어 디더링 + 외곽선 + 근육 결)으로 바꿔
src/art/dragonData.js 에 '재질 + 명암' 픽셀 맵 데이터로 저장한다.
게임은 이 데이터를 용 계보별 팔레트로 칠한다(색만 바꾸면 빙룡·독룡…).

사용법: python3 tools/dragon_art.py [미리보기.png]
"""
import sys, math, random, json
import cairocffi as cairo

W, H = 480, 270
# 재질 번호
EMPTY, BODY, MEMB, HORN, BELLY, IVORY, DARK, EYE = 0, 1, 2, 3, 4, 5, 6, 7
LEVELS = 7

val = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)   # 명암(회색)
mat = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)   # 재질(빨강 채널 = 재질 번호 * 30)
cv, cm = cairo.Context(val), cairo.Context(mat)
for c in (cv, cm):
    c.set_antialias(cairo.ANTIALIAS_NONE)

def path(ctx, d):
    """간단한 SVG 경로: M x y, L x y, Q cx cy x y, C c1x c1y c2x c2y x y, Z"""
    t = d.replace(',', ' ').split()
    i = 0
    while i < len(t):
        k = t[i]; i += 1
        if k == 'M': ctx.move_to(float(t[i]), float(t[i+1])); i += 2
        elif k == 'L': ctx.line_to(float(t[i]), float(t[i+1])); i += 2
        elif k == 'Q':
            x0, y0 = ctx.get_current_point(); cx, cy, x, y = map(float, t[i:i+4]); i += 4
            ctx.curve_to(x0 + 2/3*(cx-x0), y0 + 2/3*(cy-y0), x + 2/3*(cx-x), y + 2/3*(cy-y), x, y)
        elif k == 'C': ctx.curve_to(*map(float, t[i:i+6])); i += 6
        elif k == 'Z': ctx.close_path()

def shape(d, m, light=(0.85, 0.25), ang=(-0.5, -0.8), rim=5, rim_v=0.12, hi=True):
    """재질 m으로 채우고, 빛 방향 그라데이션 + 가장자리 그늘(rim) + 윗쪽 하이라이트."""
    cm.new_path(); path(cm, d); cm.set_source_rgb(m * 30 / 255, 0, 0); cm.fill()
    cv.new_path(); path(cv, d)
    x0, y0, x1, y1 = cv.fill_extents()
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; r = max(x1 - x0, y1 - y0) / 2
    g = cairo.LinearGradient(cx + ang[0] * r, cy + ang[1] * r, cx - ang[0] * r, cy - ang[1] * r)
    g.add_color_stop_rgb(0, light[0], light[0], light[0]); g.add_color_stop_rgb(1, light[1], light[1], light[1])
    cv.set_source(g); cv.fill_preserve()
    # 가장자리 그늘: 안쪽으로 굵은 선
    cv.save(); cv.clip_preserve()
    cv.set_line_width(rim * 2); cv.set_source_rgba(rim_v, rim_v, rim_v, 0.75); cv.stroke_preserve()
    if hi:  # 위·왼쪽 가장자리 하이라이트(살짝 아래로 민 선)
        cv.translate(2, 3); cv.set_line_width(2); cv.set_source_rgba(1, 1, 1, 0.35); cv.stroke()
    cv.restore(); cv.new_path()

def stroke(d, m, w, v, cap='round'):
    for c, col in ((cm, (m * 30 / 255, 0, 0)), (cv, (v, v, v))):
        c.new_path(); path(c, d); c.set_line_width(w); c.set_source_rgb(*col)
        c.set_line_cap(cairo.LINE_CAP_ROUND if cap == 'round' else cairo.LINE_CAP_BUTT); c.stroke()

def taper(pts, w0, w1, m, v0, v1):
    """굵기가 줄어드는 선(뿔·발톱·가시): 작은 원을 이어 찍는다."""
    seg = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(bx - ax, by - ay) * 2))
        seg += [(ax + (bx - ax) * s / n, ay + (by - ay) * s / n) for s in range(n)]
    for i, (x, y) in enumerate(seg):
        t = i / max(1, len(seg) - 1); r = (w0 + (w1 - w0) * t) / 2; v = v0 + (v1 - v0) * t
        for c, col in ((cm, (m * 30 / 255, 0, 0)), (cv, (v, v, v))):
            c.new_path(); c.arc(x, y, max(0.5, r), 0, 6.3); c.set_source_rgb(*col); c.fill()
        # 그늘진 아래쪽
        cv.new_path(); cv.arc(x + r * 0.35, y + r * 0.35, max(0.4, r * 0.6), 0, 6.3); cv.set_source_rgba(0, 0, 0, 0.25); cv.fill()

def bez(a, c, b, n=24):
    return [((1-t)**2*a[0] + 2*(1-t)*t*c[0] + t*t*b[0], (1-t)**2*a[1] + 2*(1-t)*t*c[1] + t*t*b[1]) for t in [i/n for i in range(n+1)]]

# ───────────── 그림: 뒤 → 앞 ─────────────
# 1) 뒤쪽(왼쪽) 날개: 크게 들어 올린 박쥐 날개
WING = "M 196 128 Q 170 70 128 26 Q 96 10 52 4 Q 40 26 18 38 Q 30 62 6 84 Q 30 104 14 134 Q 50 140 52 172 Q 96 160 126 182 Q 150 158 182 160 Z"
shape(WING, MEMB, light=(0.62, 0.18), ang=(-0.3, -0.9), rim=7, rim_v=0.08, hi=False)
# 날개 막의 주름(손가락뼈 사이 결)
for tip in [(52, 4), (18, 38), (6, 84), (14, 134), (52, 172), (126, 182)]:
    for k in (-0.12, 0.12):
        mx, my = 128 + (tip[0] - 128) * 0.55, 26 + (tip[1] - 26) * 0.55
        stroke(f"M 128 26 Q {mx + k*40} {my + 10} {tip[0] + (128-tip[0])*0.08} {tip[1] + (26-tip[1])*0.08}", MEMB, 1, 0.22)
# 날개 팔뼈 + 손가락뼈
taper(bez((194, 126), (176, 70), (128, 26)), 11, 7, BODY, 0.75, 0.6)
for tip, w in [((52, 4), 5), ((18, 38), 4.5), ((6, 84), 4), ((14, 134), 3.5), ((52, 172), 3)]:
    taper(bez((128, 26), ((128 + tip[0]) / 2 + 4, (26 + tip[1]) / 2 - 8), tip), w, 1.5, BODY, 0.7, 0.4)
taper([(128, 26), (124, 12), (132, 4)], 5, 1, IVORY, 0.9, 0.6)   # 손목 갈고리

# 2) 꼬리: 왼쪽 아래로 휘감김
TAIL = "M 120 214 Q 60 214 30 232 Q 4 250 26 262 Q 52 270 90 258 Q 60 262 44 254 Q 34 246 56 238 Q 90 230 132 236 Z"
shape(TAIL, BODY, light=(0.7, 0.25), rim=4)
taper([(26, 262), (10, 268), (4, 266)], 5, 1, HORN, 0.7, 0.4)

# 3) 뒷다리(왼쪽)
shape("M 96 196 Q 70 210 74 240 Q 80 258 104 262 L 140 262 Q 132 240 140 222 Z", BODY, light=(0.72, 0.22), rim=5)
for x in (100, 112, 124):
    taper(bez((x, 258), (x + 2, 266), (x + 8, 269), 10), 5, 1, IVORY, 0.85, 0.45)

# 4) 몸통: 보물산 위에 엎드린 큰 몸
BODYP = "M 84 200 Q 96 150 170 132 Q 250 120 300 150 Q 340 176 330 226 Q 320 258 270 264 L 130 264 Q 88 252 84 200 Z"
shape(BODYP, BODY, light=(0.82, 0.2), ang=(-0.4, -0.9), rim=8)
# 배 비늘판(아래쪽 띠)
for i in range(7):
    y = 222 + i * 6
    stroke(f"M {150 + i*2} {y} Q 215 {y + 8} {285 - i*3} {y - 2}", BELLY, 4, 0.62 - i * 0.04, cap='butt')
    stroke(f"M {150 + i*2} {y + 2.6} Q 215 {y + 10.6} {285 - i*3} {y + 0.6}", BELLY, 1, 0.3, cap='butt')
# 등 가시(몸통 윗선)
for i, (x, y) in enumerate([(110, 166), (132, 150), (156, 140), (182, 134), (208, 131)]):
    taper([(x, y + 4), (x - 6, y - 10 - (i % 2) * 4)], 7, 1, HORN, 0.78, 0.5)

# 5) 목: 몸에서 S자로 솟아 머리로
NECK = "M 214 150 Q 214 96 262 74 Q 300 58 330 86 Q 350 104 352 126 L 326 132 Q 322 108 304 98 Q 282 90 262 108 Q 246 124 250 156 Z"
shape(NECK, BODY, light=(0.86, 0.26), ang=(-0.6, -0.7), rim=6)
# 목 앞쪽 비늘판(밝은 띠)
for i in range(8):
    t = i / 7
    x, y = 252 + t * 70, 150 - t * 50 + (t ** 2) * 20
    stroke(f"M {x - 7} {y + 2} L {x + 3} {y - 3}", BELLY, 3, 0.66, cap='butt')
# 목 갈기 가시
for i, (x, y) in enumerate([(226, 112), (240, 92), (258, 78), (280, 68), (304, 70)]):
    taper([(x, y + 4), (x - 10, y - 12 - (i % 2) * 5)], 8, 1, HORN, 0.8, 0.5)

# 6) 앞다리(오른쪽): 보물산을 짚은 갈고리 손
shape("M 282 196 Q 312 196 318 226 Q 322 246 340 254 L 342 266 L 286 266 Q 278 240 266 222 Z", BODY, light=(0.8, 0.24), rim=5)
for x in (296, 310, 324, 338):
    taper(bez((x, 260), (x + 4, 268), (x + 10, 269), 10), 6, 1, IVORY, 0.92, 0.45)

# 7) 머리: 옆모습, 오른쪽 아래를 향해 길게 뻗은 주둥이
HEAD = "M 330 92 Q 356 84 376 100 Q 400 112 430 128 Q 458 142 462 160 Q 462 172 446 174 Q 420 176 392 168 Q 370 162 354 158 Q 332 150 326 128 Q 322 106 330 92 Z"
shape(HEAD, BODY, light=(0.9, 0.24), ang=(-0.55, -0.75), rim=5)
# 아래턱(살짝 겹침, 어둡게)
shape("M 356 152 Q 392 166 440 172 Q 452 174 446 180 Q 410 186 378 178 Q 358 172 352 160 Z", BODY, light=(0.5, 0.18), rim=3, hi=False)
# 입선
stroke("M 356 156 Q 400 168 450 170", DARK, 1.6, 0.0)
# 이빨
for x in (396, 410, 424, 438):
    taper([(x, 168), (x + 1, 176)], 3, 1, IVORY, 0.95, 0.7)
taper([(446, 168), (449, 180)], 4, 1, IVORY, 1.0, 0.7)
# 눈썹 능선(무겁게 튀어나온 이마뼈)
shape("M 340 104 Q 362 98 392 112 Q 382 116 366 116 Q 350 116 340 112 Z", BODY, light=(0.5, 0.2), rim=2, hi=False)
stroke("M 342 103 Q 364 96 392 110", BODY, 1.4, 0.95)
# 감은 눈(가늘고 길게) — 깨어나면 게임이 이 자리에 눈빛을 그린다
stroke("M 352 120 Q 366 124 380 120", DARK, 1.8, 0.0)
# 콧구멍 + 콧등 능선
stroke("M 448 152 L 454 155", DARK, 2.2, 0.0)
stroke("M 380 112 Q 420 126 452 146", BODY, 1.2, 0.98)
# 볼 가시(뒤로)
for i, (x, y) in enumerate([(338, 140), (334, 128), (342, 152)]):
    taper([(x, y), (x - 18 - i * 3, y + 4 + i * 2)], 6, 1, HORN, 0.8, 0.45)
# 턱 아래 수염 가시
for i, x in enumerate((364, 376, 388, 400)):
    taper(bez((x, 178), (x - 4, 186 + i), (x - 2, 194 + i * 2), 10), 4, 1, HORN, 0.75, 0.35)

# 8) 뿔: 뒤로 크게 휘어 솟는 두 뿔(앞뿔이 더 크게)
taper(bez((344, 98), (312, 52), (262, 30), 40), 15, 2, HORN, 0.92, 0.5)
taper(bez((356, 94), (338, 46), (300, 22), 40), 12, 2, HORN, 0.72, 0.4)
for t in (0.25, 0.45, 0.65):  # 뿔 마디
    x, y = bez((344, 98), (312, 52), (262, 30), 40)[int(t * 40)]
    cv.new_path(); cv.arc(x, y, 6 * (1 - t) + 1, 0, 6.3); cv.set_source_rgba(0, 0, 0, 0.18); cv.fill()

# ───────────── 도트로 바꾸기 ─────────────
val.flush(); mat.flush()
vb, mb = bytes(val.get_data()), bytes(mat.get_data())
stride = val.get_stride()
V = [[0.0] * W for _ in range(H)]; M = [[0] * W for _ in range(H)]
for y in range(H):
    for x in range(W):
        i = y * stride + x * 4
        M[y][x] = round(mb[i + 2] / 30)          # BGRA: 빨강 채널
        V[y][x] = vb[i + 2] / 255

random.seed(7)
# 근육 결 균열(몸·목·머리 위 짧은 구불선)
for k in range(1400):
    x, y = random.randrange(W), random.randrange(H)
    if M[y][x] != BODY: continue
    a = random.random() * 6.28
    for s in range(random.randint(3, 8)):
        xi, yi = int(x), int(y)
        if not (0 < xi < W - 1 and 0 < yi < H - 1) or M[yi][xi] != BODY: break
        V[yi][xi] *= 0.62
        if M[yi - 1][xi] == BODY: V[yi - 1][xi] = min(1, V[yi - 1][xi] * 1.12)
        a += (random.random() - 0.5) * 1.3; x += math.cos(a); y += math.sin(a)

BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
Q = [[0] * W for _ in range(H)]
for y in range(H):
    for x in range(W):
        if not M[y][x]: continue
        f = max(0, min(0.999, V[y][x])) * (LEVELS - 1)
        k = int(f)
        Q[y][x] = min(LEVELS - 1, k + (1 if (f - k) > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 else 0))

# 외곽선: 빈칸에 닿은 테두리 픽셀을 가장 어둡게(재질 유지)
for y in range(H):
    for x in range(W):
        if not M[y][x] or M[y][x] == DARK: continue
        if any(not (0 <= x + dx < W and 0 <= y + dy < H) or not M[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            Q[y][x] = 0

# ───────────── 저장(RLE) ─────────────
ALPH = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
codes = [ALPH[M[y][x] * 8 + Q[y][x]] if M[y][x] else ALPH[0] for y in range(H) for x in range(W)]
out, i = [], 0
while i < len(codes):
    j = i
    while j < len(codes) and codes[j] == codes[i] and j - i < 4000: j += 1
    n = j - i
    out.append(codes[i] if n < 4 else f"~{n}~{codes[i]}" if True else "")
    if n < 4: out[-1] = codes[i] * n
    i = j
data = "".join(out)
js = f"""// 자동 생성: tools/dragon_art.py 가 만든 용 도트 데이터(재질×8 + 명암 0~6, ~개수~문자 는 반복). 직접 고치지 말고 스크립트를 고친다.
export const DRAGON_W = {W}, DRAGON_H = {H};
export const DRAGON_EYE = {{ x0: 352, x1: 380, y: 121 }};
export const DRAGON_DATA = {json.dumps(data)};
"""
open('src/art/dragonData.js', 'w').write(js)
print('데이터', len(data), '바이트')

# 미리보기(화염룡 팔레트)
if len(sys.argv) > 1:
    from PIL import Image
    def ramp(base, n, lo, hi):
        b = [int(base[i:i+2], 16) for i in (1, 3, 5)]
        out = []
        for i in range(n):
            t = lo + (hi - lo) * i / (n - 1)
            tgt = (10, 4, 16) if t < 0 else (255, 246, 216)
            a = abs(t); out.append(tuple(int(b[c] + (tgt[c] - b[c]) * a) for c in range(3)))
        return out
    P = {BODY: ramp('#a3263c', 7, -0.88, 0.3), MEMB: ramp('#7a1c2e', 7, -0.9, 0.12), HORN: ramp('#e6d6a8', 7, -0.8, 0.2),
         BELLY: ramp('#c07850', 7, -0.8, 0.25), IVORY: ramp('#f0e6cc', 7, -0.7, 0.2), DARK: [(18, 4, 10)] * 7, EYE: ramp('#ffcf3a', 7, -0.5, 0.3)}
    im = Image.new('RGB', (W, H), (13, 8, 24))
    px = im.load()
    for y in range(H):
        for x in range(W):
            if M[y][x]: px[x, y] = P[M[y][x]][Q[y][x]]
    im.resize((W * 2, H * 2), Image.NEAREST).save(sys.argv[1])
