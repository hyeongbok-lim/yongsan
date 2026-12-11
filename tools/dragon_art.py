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

W, H = 480, 310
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

# ───────────── 그림: 정면, 머리를 숙인 용 (뒤 → 앞) ─────────────
def mir(d):
    """경로를 좌우 반전(x → 480 - x)"""
    t = d.replace(',', ' ').split(); out = []; i = 0
    while i < len(t):
        k = t[i]; out.append(k); i += 1
        n = {'M': 2, 'L': 2, 'Q': 4, 'C': 6, 'Z': 0}[k]
        for j in range(0, n, 2):
            out += [str(W - float(t[i + j])), t[i + j + 1]]
        i += n
    return ' '.join(out)
def both(d, *a, **k):
    shape(d, *a, **k); shape(mir(d), *a, **k)

# 1) 날개(양쪽으로 펼침): 손목이 위로, 손가락뼈가 아래로 퍼지고 막이 처진다
WING = "M 168 150 Q 140 90 100 36 Q 70 46 40 58 Q 30 84 10 104 Q 26 140 6 178 Q 34 206 26 246 Q 64 250 84 278 Q 120 240 160 236 Z"
both(WING, MEMB, light=(0.66, 0.2), ang=(-0.2, -0.95), rim=8, rim_v=0.1, hi=False)
for s in (0, 1):
    X = (lambda x: x) if s == 0 else (lambda x: W - x)
    taper(bez((X(166), 150), (X(150), 88), (X(100), 36)), 12, 8, BODY, 0.8, 0.62)          # 팔뼈
    for tip, w in [((40, 58), 6), ((10, 104), 5.5), ((6, 178), 5), ((26, 246), 4.5), ((84, 278), 4)]:
        taper(bez((X(100), 36), (X((100 + tip[0]) / 2 + 6), (36 + tip[1]) / 2 - 4), (X(tip[0]), tip[1])), w, 2, BODY, 0.72, 0.42)
    taper([(X(100), 36), (X(96), 20), (X(104), 8)], 7, 1, IVORY, 0.95, 0.55)               # 손목 갈고리

# 2) 어깨·가슴(머리 뒤 큰 덩어리)
both("M 240 120 Q 190 118 160 140 Q 128 170 120 220 Q 118 262 150 292 L 240 296 Z", BODY, light=(0.78, 0.16), ang=(-0.5, -0.85), rim=9)

# 3) 앞발: 어깨에서 바깥 아래로, 바위를 움켜쥔 손
ARM = "M 176 176 Q 132 180 104 214 Q 84 240 70 262 Q 58 282 76 292 L 182 292 Q 176 270 160 258 Q 172 230 198 214 Z"
both(ARM, BODY, light=(0.86, 0.22), ang=(-0.6, -0.8), rim=6)
for s in (0, 1):
    X = (lambda x: x) if s == 0 else (lambda x: W - x)
    # 손가락 마디(위에서 본 둥근 덩어리)
    for i, x in enumerate((84, 112, 140, 166)):
        cm.new_path(); cv.new_path()
        for c, col in ((cm, (BODY * 30 / 255, 0, 0)),):
            c.arc(X(x), 276 - (i in (1, 2)) * 4, 11, 0, 6.3); c.set_source_rgb(*col); c.fill()
        g = cairo.RadialGradient(X(x) - 4, 270 - (i in (1, 2)) * 4, 1, X(x), 276, 12)
        g.add_color_stop_rgb(0, 0.95, 0.95, 0.95); g.add_color_stop_rgb(1, 0.25, 0.25, 0.25)
        cv.arc(X(x), 276 - (i in (1, 2)) * 4, 11, 0, 6.3); cv.set_source(g); cv.fill()
        # 갈고리 발톱(아래로 휘어 바위에 박힘)
        taper(bez((X(x), 282), (X(x) + (-4 if s == 0 else 4), 296), (X(x) + (3 if s == 0 else -3), 308)), 8, 1, IVORY, 0.98, 0.45)

# 4) 목(짧게, 머리가 숙여져 있음)
shape("M 196 90 Q 240 70 284 90 L 300 150 L 180 150 Z", BODY, light=(0.7, 0.22), rim=6)

# 5) 뿔: 정수리 옆에서 바깥 위로 크게 휘는 두 쌍
for s in (0, 1):
    X = (lambda x: x) if s == 0 else (lambda x: W - x)
    pts = bez((X(196), 104), (X(150), 60), (X(128), 4), 44)
    taper(pts, 24, 3, HORN, 0.95, 0.55)
    for t in (0.18, 0.34, 0.5, 0.66):   # 마디 홈
        x, y = pts[int(t * 44)]
        cv.new_path(); cv.arc(x + (3 if s == 0 else -3), y + 1, 9 * (1 - t) + 2, 0, 6.3); cv.set_source_rgba(0, 0, 0, 0.22); cv.fill()
    taper(bez((X(214), 100), (X(196), 66), (X(176), 50), 20), 10, 2, HORN, 0.85, 0.5)   # 작은 뿔

# 6) 머리: 넓은 이마 → 광대 → 아래로 좁아지는 주둥이
HEAD = "M 240 84 Q 290 86 318 112 Q 334 140 322 170 Q 306 200 284 224 Q 266 250 240 258 Q 214 250 196 224 Q 174 200 158 170 Q 146 140 162 112 Q 190 86 240 84 Z"
shape(HEAD, BODY, light=(0.95, 0.24), ang=(-0.35, -0.95), rim=7)
# 오른쪽 면 한 톤 어둡게(정면이지만 빛이 왼쪽 위)
cv.save(); cv.new_path(); path(cv, HEAD); cv.clip(); cv.rectangle(240, 0, 240, 300); cv.set_source_rgba(0, 0, 0, 0.14); cv.fill(); cv.restore()
# 주둥이 윗면(밝은 판) + 콧등 능선
shape("M 240 150 Q 262 170 268 214 Q 258 240 240 246 Q 222 240 212 214 Q 218 170 240 150 Z", BODY, light=(1.0, 0.4), ang=(-0.3, -0.9), rim=3, rim_v=0.3)
stroke("M 240 96 L 240 246", BODY, 1.6, 1.0)
# 이마 비늘 판(마름모 줄)
for i in range(6):
    y = 98 + i * 9
    stroke(f"M {234 - i} {y} L 240 {y + 5} L {246 + i} {y}", BODY, 1.2, 0.35)
# 무거운 눈썹 갑판(V자) + 감은 눈
for s in (0, 1):
    X = (lambda x: x) if s == 0 else (lambda x: W - x)
    d = f"M {X(166)} 126 Q {X(200)} 128 {X(232)} 150 L {X(230)} 158 Q {X(200)} 144 {X(170)} 140 Z"
    shape(d, BODY, light=(0.55, 0.15), ang=(-0.2, -0.98), rim=2, hi=False)
    stroke(f"M {X(166)} 125 Q {X(200)} 127 {X(232)} 149", BODY, 1.5, 0.98)
    stroke(f"M {X(184)} 154 Q {X(204)} 160 {X(222)} 164", DARK, 2.2, 0.0)       # 감은 눈
    stroke(f"M {X(186)} 158 Q {X(204)} 164 {X(220)} 168", BODY, 1, 0.2)
    stroke(f"M {X(228)} 236 L {X(234)} 241", DARK, 2.6, 0.0)                   # 콧구멍
    # 볼 가장자리 가시 프릴(바깥 아래로)
    for i in range(6):
        bx, by = X(160 + i * 6), 150 + i * 14
        taper(bez((bx, by), (X(160 + i * 6 - 16), by + 4), (X(148 + i * 6 - 20), by + 14 + i), 10), 6, 1, HORN, 0.88, 0.4)
    # 위턱 송곳니
    for i, x in enumerate((206, 216, 226)):
        taper([(X(x), 234 - i * 3), (X(x + 1), 248 - i * 2)], 4, 1, IVORY, 1.0, 0.6)
# 정수리 가시 볏
for i, (x, y, h) in enumerate([(240, 84, 22), (226, 90, 14), (254, 90, 14)]):
    taper([(x, y + 6), (x, y - h)], 9, 1, HORN, 0.9, 0.5)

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
for k in range(900):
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
        k = int(f); fr = f - k
        # 띠 경계(0.35~0.65)에서만 디더링 → 넓은 면은 또렷한 덩어리
        up = fr > 0.65 or (0.35 <= fr <= 0.65 and (x + y) % 2 == 0)
        Q[y][x] = min(LEVELS - 1, k + (1 if up else 0))
# 고립 픽셀 정리: 상하좌우가 모두 같은 다른 톤이면 그 톤으로
for _ in range(2):
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if not M[y][x]: continue
            n = [Q[y-1][x], Q[y+1][x], Q[y][x-1], Q[y][x+1]]
            if n[0] == n[1] == n[2] == n[3] != Q[y][x] and all(M[yy][xx] == M[y][x] for yy, xx in ((y-1, x), (y+1, x), (y, x-1), (y, x+1))):
                Q[y][x] = n[0]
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
export const DRAGON_EYES = [{{ x: 184, y: 157, w: 38, tilt: 9 }}, {{ x: 258, y: 157, w: 38, tilt: -9 }}];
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
