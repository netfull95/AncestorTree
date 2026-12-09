"""
@project AncestorTree
@file docs/04-build/game-art/draw_cong.py
@description Detailed front-elevation pixel art of the Phan clan temple gate.
             Reference: Street View photo of the gate (user, 2026-12-01).
             Pure Python (no deps). Outputs 1x PNG + 3x preview.
@version 0.1.0
@updated 2026-12-01
"""

import math
import os
import random
import struct
import sys
import zlib

W, H = 400, 260
G = 238  # ground line
rng = random.Random(7)

SKY_T = (150, 196, 236); SKY_B = (214, 232, 246); CLOUD = (244, 246, 250); CLOUD_D = (218, 224, 232)
GROUND = (178, 174, 164); GROUND_D = (150, 146, 138)
ST = (160, 166, 172); ST_L = (196, 202, 206); ST_LL = (222, 226, 228); ST_D = (118, 122, 128); ST_DD = (86, 88, 94)
PANEL = (228, 230, 228); NAVY = (34, 44, 96)
TILE = (220, 112, 76); TILE_D = (176, 78, 52); TILE_L = (240, 148, 108)
PLASTER = (236, 236, 232); PLASTER_D = (200, 200, 196)
GOLD = (226, 176, 48); GOLD_D = (150, 104, 28); GOLD_L = (252, 224, 120)
INK = (30, 24, 20); RED = (200, 50, 40)
G_D = (40, 92, 48); G_M = (66, 132, 62); G_L = (110, 170, 80)
GRANITE = (150, 150, 152); GRANITE_D = (120, 120, 124)

px = [[(0, 0, 0)] * W for _ in range(H)]


def put(x, y, c):
    if 0 <= x < W and 0 <= y < H:
        px[int(y)][int(x)] = c


def rect(x0, y0, x1, y1, c):
    for y in range(max(0, y0), min(H, y1)):
        for x in range(max(0, x0), min(W, x1)):
            px[y][x] = c


def outline(x0, y0, x1, y1, c):
    rect(x0, y0, x1, y0 + 1, c); rect(x0, y1 - 1, x1, y1, c)
    rect(x0, y0, x0 + 1, y1, c); rect(x1 - 1, y0, x1, y1, c)


def disc(cx, cy, r, c):
    for y in range(int(cy - r), int(cy + r) + 1):
        for x in range(int(cx - r), int(cx + r) + 1):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                put(x, y, c)


def line(x0, y0, x1, y1, c):
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1):
        put(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)


FONT = {
    'N': ["101", "111", "111", "111", "101"], 'H': ["101", "101", "111", "101", "101"],
    'A': ["010", "101", "111", "101", "101"], 'T': ["111", "010", "010", "010", "010"],
    'O': ["111", "101", "101", "101", "111"], 'P': ["111", "101", "111", "100", "100"],
    ' ': ["000", "000", "000", "000", "000"],
}


def text(x, y, s, c):
    for ch in s:
        for j, row in enumerate(FONT[ch]):
            for i, bit in enumerate(row):
                if bit == '1':
                    put(x + i, y + j, c)
        x += 4


def glyph(x, y, seed):
    """Stylised Han character (not real text) in navy, 7x7."""
    r = random.Random(seed)
    for j in range(7):
        for i in range(7):
            if (j in (0, 3, 6) and r.random() < 0.7) or (i in (1, 3, 5) and r.random() < 0.45):
                put(x + i, y + j, NAVY)


def couplet(x0, y0, x1, y1, seed):
    rect(x0, y0, x1, y1, PANEL); outline(x0, y0, x1, y1, ST_D)
    cx = (x0 + x1) // 2 - 3
    n = max(1, (y1 - y0 - 6) // 11)
    for k in range(n):
        glyph(cx, y0 + 4 + k * 11, seed * 31 + k)


def plaque(x0, y0, w=12, h=8):
    rect(x0, y0, x0 + w, y0 + h, (250, 250, 246)); outline(x0, y0, x0 + w, y0 + h, ST_D)
    put(x0 + w // 2, y0 + h - 3, RED); put(x0 + w // 2 - 1, y0 + h - 2, RED); put(x0 + w // 2 + 1, y0 + h - 2, RED)
    rect(x0 + 2, y0 + 2, x0 + w - 2, y0 + 3, ST_D)


def pillar(x0, x1, top, seed, plaques=True):
    rect(x0, top, x1, G, ST)
    rect(x0, top, x0 + 2, G, ST_L); rect(x1 - 3, top, x1, G, ST_D)
    rect(x0 - 1, G - 4, x1 + 1, G, ST_D)  # plinth
    couplet(x0 + 6, top + 16, x1 - 6, G - 16, seed)
    if plaques:
        plaque((x0 + x1) // 2 - 6, top + 5)
        plaque((x0 + x1) // 2 - 6, G - 14)


def roof_tier(x0, x1, y_top, y_eave, lift, curl):
    """Front view of a curved tile roof tier with upturned corners + scroll ornaments."""
    w = x1 - x0
    for x in range(x0, x1):
        t = min(x - x0, x1 - 1 - x) / (w * 0.22)
        off = int(lift * (1 - min(1.0, t)) ** 2)
        top = y_top - off // 2
        eave = y_eave - off
        for y in range(top, eave):
            row = (y - top) // 3
            c = TILE_L if y - top < 2 else TILE
            if (y - top) % 3 == 0:
                c = TILE_D
            elif (x + row * 3) % 6 == 0:
                c = TILE_D
            put(x, y, c)
        rect(x, eave, x + 1, eave + 3, PLASTER)          # eave fascia
        rect(x, eave + 3, x + 1, eave + 6, PLASTER_D)    # underside
        if x % 6 < 3:
            put(x, eave + 6, PLASTER_D)                   # scalloped trim
        put(x, top - 1, ST_L)
    # dragon-scroll ornaments at the upturned corners
    for d, cx in ((-1, x0), (1, x1 - 1)):
        by = y_eave - lift
        for k in range(curl):
            a = k / curl * math.pi * 1.4
            rx = cx + d * (2 + k * 0.6) - d * math.sin(a) * 3
            ry = by - k * 0.9
            put(rx, ry, ST_D); put(rx, ry - 1, ST_L)
        disc(cx + d * (curl * 0.6), by - curl * 0.9, 3, ST_D)
        disc(cx + d * (curl * 0.6), by - curl * 0.9, 1.5, ST_L)


def draw():
    # sky + clouds
    for y in range(G):
        t = y / G
        c = tuple(int(SKY_T[i] * (1 - t) + SKY_B[i] * t) for i in range(3))
        rect(0, y, W, y + 1, c)
    for (cx, cy, r) in [(60, 30, 18), (84, 24, 14), (330, 40, 20), (356, 30, 16), (380, 48, 12), (220, 70, 10)]:
        disc(cx, cy + 3, r, CLOUD_D); disc(cx, cy, r, CLOUD)
    # background foliage behind the wall
    for (cx, cy, r) in [(30, 130, 26), (110, 120, 22), (330, 110, 24), (380, 126, 20), (240, 104, 16)]:
        disc(cx, cy, r, G_D); disc(cx - 4, cy - 4, r * 0.7, G_M); disc(cx - 8, cy - 8, r * 0.3, G_L)
    # concrete block wall on the right (continues along the lane)
    rect(352, 146, W, G, ST_L)
    for y in range(146, G, 8):
        rect(352, y, W, y + 1, ST)
        for x in range(352 + (4 if (y // 8) % 2 else 0), W, 12):
            rect(x, y, x + 1, y + 8, ST)
    # ground
    rect(0, G, W, H, GROUND)
    for _ in range(80):
        put(rng.randint(0, W), rng.randint(G + 1, H), GROUND_D)
    rect(0, G, W, G + 1, GROUND_D)

    # ── Left lotus pillar (cot bup sen) ──
    pillar(16, 56, 128, 1, plaques=False)
    plaque(30, G - 14)
    rect(12, 118, 60, 128, ST_L); rect(12, 126, 60, 128, ST_D)           # capital
    rect(18, 108, 54, 118, ST); rect(18, 108, 54, 110, ST_LL)
    rect(24, 98, 48, 108, ST_L); rect(28, 94, 44, 98, ST)                 # stacked base for the bud
    for k in range(5):  # white flame/lotus bud petals
        a = (k - 2) * 0.32
        for i in range(30):
            x = 36 + math.sin(a) * i * 0.55 + math.sin(i * 0.25) * (k - 2) * 0.6
            y = 94 - i
            put(x, y, ST_LL if i % 4 else ST_L)
            put(x + 1, y, (240, 242, 244))
    put(36, 62, ST_LL)

    # ── Wing wall with arched relief panel (phoenix/crane + lotus) ──
    rect(56, 146, 150, G, ST); rect(54, 140, 152, 146, ST_L); rect(54, 145, 152, 146, ST_D)
    rect(66, 160, 140, G - 6, ST_L)
    for x in range(66, 140):  # arch top
        dy = int(10 * math.sqrt(max(0, 1 - ((x - 103) / 37) ** 2)))
        rect(x, 160 - dy, x + 1, 160, ST_L)
        put(x, 159 - dy, ST_D)
    rect(72, 158, 134, 212, PANEL); outline(72, 158, 134, 212, ST_D)
    # crane relief: body, neck, head, tail feathers, lotus stems
    for i in range(18):
        put(96 + math.sin(i * 0.35) * 3, 172 + i, ST_D)                    # neck
    disc(98, 170, 2, ST_D); put(101, 170, ST_DD)                           # head + beak
    for (cx, cy, r) in [(100, 196, 7), (106, 199, 5)]:
        disc(cx, cy, r, ST); disc(cx - 1, cy - 1, r - 2, ST_L)             # body
    for k in range(5):
        line(104, 200, 112 + k * 2, 208 - k, ST_D)                          # tail
    line(98, 202, 96, 210, ST_DD); line(102, 202, 104, 210, ST_DD)         # legs
    for (sx, h) in [(118, 40), (124, 34), (88, 30)]:
        line(sx, 210, sx + 2, 210 - h, ST_D); disc(sx + 2, 210 - h, 2, ST_D)  # lotus stems
    for x in range(72, 134):  # granite base
        for y in range(212, G - 6):
            put(x, y, GRANITE if rng.random() < 0.7 else GRANITE_D)

    # ── Main pillars ──
    pillar(148, 190, 98, 2)
    pillar(282, 324, 98, 3)

    # ── Iron gate (bronze, spear tips, central scroll) ──
    rect(190, 110, 282, G, (60, 74, 58))
    for _ in range(140):
        put(rng.randint(190, 281), rng.randint(110, G - 1), rng.choice([G_D, G_M, (80, 70, 60)]))
    for x in range(192, 281, 5):
        rect(x, 128, x + 1, G, GOLD_D)
        put(x, 126, GOLD); put(x, 125, GOLD_L)                               # spear tips
    for y in (132, 182, 228):
        rect(190, y, 282, y + 2, GOLD)
    for (cx, cy) in [(236, 160), (236, 206)]:
        for k in range(18):  # ornamental scrolls
            a = k * 0.5
            put(cx + math.cos(a) * (k * 0.5), cy + math.sin(a) * (k * 0.5), GOLD_L)
            put(cx - math.cos(a) * (k * 0.5), cy + math.sin(a) * (k * 0.5), GOLD)
    rect(236, 132, 237, G, GOLD)  # centre seam

    # ── Two-tier roof (chong diem) ──
    roof_tier(128, 344, 80, 96, 12, 12)
    # middle band: sign + square rosette blocks
    rect(158, 56, 314, 82, ST_L); rect(158, 80, 314, 82, ST_D)
    for bx in (164, 292):
        rect(bx, 60, bx + 16, 76, ST); outline(bx, 60, bx + 16, 76, ST_D)
        disc(bx + 8, 68, 5, ST_LL); disc(bx + 8, 68, 3, ST_D); put(bx + 8, 68, ST_LL)
    rect(186, 60, 286, 76, INK); outline(185, 59, 287, 77, GOLD_D)
    text(206, 65, "NHA THO HO PHAN", GOLD)
    roof_tier(148, 324, 36, 54, 10, 10)
    # ridge + ridge-end posts + sun medallion with flame surround
    rect(166, 26, 306, 33, ST); rect(166, 26, 306, 28, ST_L)
    for px0 in (162, 300):
        rect(px0, 10, px0 + 10, 33, ST); rect(px0 - 1, 8, px0 + 11, 12, ST_L); rect(px0 + 7, 12, px0 + 10, 33, ST_D)
    for k in range(14):  # flame/cloud scrolls around the sun
        a = math.pi + k / 13 * math.pi
        put(236 + math.cos(a) * 14, 24 + math.sin(a) * 9, ST_D)
        put(236 + math.cos(a) * 11, 24 + math.sin(a) * 7, ST_L)
    disc(236, 20, 6, GOLD_D); disc(236, 20, 5, GOLD); disc(234, 18, 2, GOLD_L)

    # ── Small right pillar + painted wing (bonsai) ──
    rect(324, 150, 336, G, ST); rect(322, 144, 338, 150, ST_L); rect(333, 150, 336, G, ST_D)
    couplet(326, 158, 334, G - 6, 4)
    rect(336, 158, 352, G, ST_L)
    rect(338, 168, 350, G - 8, (120, 180, 220))
    line(344, G - 10, 343, 182, (110, 80, 50)); disc(342, 180, 4, G_D); disc(347, 186, 3, G_M)

    # soft shadow at the foot of the gate
    for x in range(10, 352):
        for y in range(G, G + 4):
            r, g, b = px[y][x]
            px[y][x] = (int(r * 0.8), int(g * 0.8), int(b * 0.8))


def save_png(path, scale=1):
    w, h = W * scale, H * scale
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        row = px[y // scale]
        for x in range(w):
            raw.extend(row[x // scale])

    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
    data += chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(data)


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
    draw()
    save_png(os.path.join(out, 'cong-draft-v1.png'))
    save_png(os.path.join(out, 'cong-draft-v1@3x.png'), 3)
    print('ok')
