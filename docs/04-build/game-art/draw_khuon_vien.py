"""
@project AncestorTree
@file docs/04-build/game-art/draw_khuon_vien.py
@description Draft pixel art of the Phan clan temple grounds (top-down 3/4 view).
             Pure Python (no deps). Outputs 1x PNG + 3x preview.
             Reference: Street View May 2023, satellite photo, hand-drawn site plan (v2).
@version 0.4.0
@updated 2026-12-01
"""

import math
import os
import random
import struct
import sys
import zlib

W, H = 576, 768  # 36 x 48 tiles of 16px (portrait site, gate at bottom)
rng = random.Random(42)

# ─── Palette (sampled loosely from reference photos) ─────────────────────────
ROAD = (176, 170, 158); ROAD_D = (150, 144, 134); ROAD_L = (196, 190, 178)
G_DD = (28, 66, 38); G_D = (40, 92, 48); G_M = (62, 128, 60); G_L = (104, 168, 76); G_LL = (150, 200, 96)
BRICK = (192, 96, 70); BRICK_D = (170, 80, 60); BRICK_L = (212, 120, 88)
STONE = (150, 156, 162); STONE_L = (186, 192, 196); STONE_D = (106, 110, 116); STONE_DD = (78, 80, 86)
TILE = (214, 98, 62); TILE_D = (172, 70, 46); TILE_L = (236, 132, 88); TILE_DD = (130, 50, 34)
TILE_OLD = (184, 92, 64); TILE_OLD_D = (146, 68, 48)
CREAM = (238, 224, 190); CREAM_D = (206, 188, 148); WALL_Y = (226, 196, 120); WALL_Y_D = (190, 160, 92)
DOOR = (150, 52, 40); DOOR_D = (110, 36, 28)
GOLD = (232, 182, 52); GOLD_D = (168, 120, 30); GOLD_L = (252, 222, 120)
INK = (36, 28, 26); SKY = (110, 170, 222); WATER = (52, 112, 190); WATER_L = (140, 196, 236)
FLOWER = (244, 192, 40); FLOWER_R = (210, 80, 40); BRONZE = (120, 84, 44); BRONZE_L = (170, 128, 70)
SMOKE = (222, 222, 226); RED = (200, 40, 30); POT = (120, 70, 50); POT_B = (70, 110, 150)

px = [[(0, 0, 0)] * W for _ in range(H)]


# ─── Primitives ───────────────────────────────────────────────────────────────
def put(x, y, c):
    if 0 <= x < W and 0 <= y < H:
        px[y][x] = c


def rect(x0, y0, x1, y1, c):
    for y in range(max(0, y0), min(H, y1)):
        row = px[y]
        for x in range(max(0, x0), min(W, x1)):
            row[x] = c


def noise_rect(x0, y0, x1, y1, base, alts, p=0.12):
    for y in range(max(0, y0), min(H, y1)):
        for x in range(max(0, x0), min(W, x1)):
            px[y][x] = rng.choice(alts) if rng.random() < p else base


def shade(x0, y0, x1, y1, f):
    for y in range(max(0, y0), min(H, y1)):
        for x in range(max(0, x0), min(W, x1)):
            r, g, b = px[y][x]
            px[y][x] = (int(r * f), int(g * f), int(b * f))


def disc(cx, cy, r, c):
    for y in range(int(cy - r), int(cy + r) + 1):
        for x in range(int(cx - r), int(cx + r) + 1):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                put(x, y, c)


def ellipse_shade(cx, cy, rx, ry, f):
    for y in range(int(cy - ry), int(cy + ry) + 1):
        for x in range(int(cx - rx), int(cx + rx) + 1):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 and 0 <= x < W and 0 <= y < H:
                r, g, b = px[y][x]
                px[y][x] = (int(r * f), int(g * f), int(b * f))


def line(x0, y0, x1, y1, c):
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1):
        put(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)


def outline(x0, y0, x1, y1, c):
    rect(x0, y0, x1, y0 + 1, c); rect(x0, y1 - 1, x1, y1, c)
    rect(x0, y0, x0 + 1, y1, c); rect(x1 - 1, y0, x1, y1, c)


# 3x5 pixel font for signage (no diacritics)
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


# ─── Composite elements ─────────────────────────────────────────────────────
def tree(cx, cy, r, shadow=True):
    if shadow:
        ellipse_shade(cx + r * 0.35, cy + r * 0.45, r * 1.0, r * 0.6, 0.62)
    blobs = [(cx + rng.uniform(-r * 0.55, r * 0.55), cy + rng.uniform(-r * 0.55, r * 0.55),
              r * rng.uniform(0.45, 0.7)) for _ in range(9)]
    for bx, by, br in blobs:
        disc(bx, by, br, G_D)
    for bx, by, br in blobs:
        disc(bx - br * 0.2, by - br * 0.25, br * 0.72, G_M)
    for bx, by, br in blobs:
        disc(bx - br * 0.4, by - br * 0.45, br * 0.35, G_L)
    for _ in range(int(r * 3)):  # leaf sparkle
        a = rng.uniform(0, math.tau); d = rng.uniform(0, r * 0.9)
        put(int(cx + math.cos(a) * d), int(cy + math.sin(a) * d), rng.choice([G_LL, G_DD]))


def palm(cx, cy, length=28):
    """Areca palm seen from above: long arching fronds with leaflets."""
    ellipse_shade(cx + 8, cy + 10, length * 0.9, length * 0.5, 0.62)
    for k in range(8):
        a = k * math.tau / 8 + 0.35 + rng.uniform(-0.15, 0.15)
        ln = length * rng.uniform(0.85, 1.05)
        ex, ey = cx + math.cos(a) * ln, cy + math.sin(a) * ln * 0.85
        nx, ny = -math.sin(a), math.cos(a)
        steps = int(ln)
        for i in range(2, steps):
            t = i / steps
            x, y = cx + (ex - cx) * t, cy + (ey - cy) * t
            put(int(x), int(y), G_D)
            ll = 5 * math.sin(math.pi * t) + 1  # leaflets widest mid-frond
            for j in range(1, int(ll) + 1):
                put(int(x + nx * j), int(y + ny * j), G_L if j < ll - 1 else G_M)
                put(int(x - nx * j), int(y - ny * j), G_M if j < ll - 1 else G_D)
    disc(cx, cy, 3, (150, 120, 60)); put(cx - 1, cy - 1, GOLD_L); put(cx + 1, cy, (110, 86, 40))


def bonsai(cx, cy):
    ellipse_shade(cx + 3, cy + 5, 9, 4, 0.7)
    rect(cx - 7, cy, cx + 7, cy + 6, POT_B); rect(cx - 7, cy, cx + 7, cy + 1, (110, 150, 190))
    rect(cx - 6, cy + 5, cx + 6, cy + 6, (50, 80, 110))
    for dx, dy, r in [(-4, -3, 4), (3, -5, 4), (0, -8, 3), (5, -1, 3)]:
        disc(cx + dx, cy + dy, r, G_D); disc(cx + dx - 1, cy + dy - 1, r - 1.5, G_M)
    put(cx - 4, cy - 5, G_LL); put(cx + 2, cy - 7, G_LL)


def hip_roof(x0, y0, x1, y1, ridge_y, inset, base=TILE, dark=TILE_D, light=TILE_L, ridge_c=STONE):
    """Top-down 3/4 hip roof. Faces: back (light), front (base), sides (dark)."""
    for y in range(y0, y1):
        for x in range(x0, x1):
            if y < ridge_y:
                t = (y - y0) / max(1, ridge_y - y0)
                lx, rx = x0 + inset * t, x1 - inset * t
                face = 'L' if x < lx else 'R' if x > rx else 'B'
            else:
                t = (y1 - y) / max(1, y1 - ridge_y)
                lx, rx = x0 + inset * t, x1 - inset * t
                face = 'L' if x < lx else 'R' if x > rx else 'F'
            c = {'B': light, 'F': base, 'L': dark, 'R': dark}[face]
            # tile rows + staggered seams
            row = (y - y0) // 3
            if (y - y0) % 3 == 0:
                c = tuple(int(v * 0.82) for v in c)
            elif (x + row * 2) % 5 == 0:
                c = tuple(int(v * 0.9) for v in c)
            put(x, y, c)
    # ridge + hips
    rect(x0 + inset, ridge_y - 1, x1 - inset, ridge_y + 2, ridge_c)
    rect(x0 + inset, ridge_y - 1, x1 - inset, ridge_y, STONE_L)
    for (ax, ay, bx, by) in [(x0, y0, x0 + inset, ridge_y), (x0, y1 - 1, x0 + inset, ridge_y),
                             (x1 - 1, y0, x1 - inset, ridge_y), (x1 - 1, y1 - 1, x1 - inset, ridge_y)]:
        line(ax, ay, bx, by, ridge_c)
    # eave edge
    rect(x0, y1 - 2, x1, y1, TILE_DD)
    # curled corner hooks (dau dao)
    for (cx, cy, d) in [(x0, y0, -1), (x1 - 1, y0, 1), (x0, y1 - 1, -1), (x1 - 1, y1 - 1, 1)]:
        put(cx + d, cy, STONE); put(cx + 2 * d, cy - 1, STONE); put(cx + 2 * d, cy - 2, STONE_L)


def wall_face(x0, y0, x1, y1, base=CREAM, dark=CREAM_D):
    rect(x0, y0, x1, y1, base)
    rect(x0, y0, x1, y0 + 3, dark)  # eave shadow
    rect(x0, y1 - 2, x1, y1, STONE_D)  # plinth


def door(x, y, w=8, h=14):
    rect(x, y, x + w, y + h, DOOR); rect(x, y, x + w, y + 1, DOOR_D)
    rect(x + w // 2, y + 1, x + w // 2 + 1, y + h, DOOR_D)
    put(x + w // 2 - 2, y + h // 2, GOLD); put(x + w // 2 + 2, y + h // 2, GOLD)


def column(x, y0, y1):
    rect(x, y0, x + 3, y1, STONE); rect(x, y0, x + 1, y1, STONE_L)


def panel_painting(x0, y0, x1, y1, kind):
    """Painted landscape panels on the front fence (as in the photos)."""
    rect(x0, y0, x1, y1, STONE_L)
    ix0, iy0, ix1, iy1 = x0 + 3, y0 + 3, x1 - 3, y1 - 3
    for y in range(iy0, iy1):
        for x in range(ix0, ix1):
            # rounded-corner mask
            cx = min(x - ix0, ix1 - 1 - x); cy = min(y - iy0, iy1 - 1 - y)
            if cx + cy < 3:
                continue
            t = (y - iy0) / max(1, iy1 - iy0)
            put(x, y, SKY if t < 0.45 else WATER if t > 0.62 else G_M)
    mid = (ix0 + ix1) // 2
    if kind == 'waterfall':
        rect(mid - 6, iy0 + 6, mid + 6, iy1 - 3, WATER_L)
        for x in range(mid - 6, mid + 6, 2):
            put(x, iy1 - 4, (255, 255, 255))
        disc(ix1 - 8, iy0 + 7, 4, G_D)
    elif kind == 'flowers':
        for i in range(4):
            disc(ix1 - 10 - i * 5, iy0 + 9 + (i % 2) * 3, 2, FLOWER)
        for i in range(3):
            put(ix0 + 8 + i * 4, iy0 + 5, FLOWER_R); put(ix0 + 9 + i * 4, iy0 + 6, FLOWER_R)
    elif kind == 'village':  # banyan tree, communal house, pond
        disc(ix0 + 12, iy0 + 8, 6, G_D); disc(ix0 + 11, iy0 + 7, 4, G_M)
        rect(ix0 + 11, iy0 + 12, ix0 + 13, iy0 + 16, (110, 80, 50))
        rect(ix0 + 22, iy0 + 9, ix0 + 34, iy0 + 13, TILE); rect(ix0 + 23, iy0 + 13, ix0 + 33, iy0 + 16, CREAM)
    else:  # hills
        for i in range(3):
            disc(ix0 + 8 + i * 9, iy0 + 9, 5, G_D)
    outline(x0, y0, x1, y1, STONE)


def incense_burner(cx, cy):
    ellipse_shade(cx + 4, cy + 8, 14, 5, 0.7)
    rect(cx - 12, cy, cx + 12, cy + 8, STONE); rect(cx - 12, cy, cx + 12, cy + 2, STONE_L)
    rect(cx - 12, cy + 7, cx + 12, cy + 8, STONE_D)
    disc(cx, cy - 2, 7, BRONZE); disc(cx - 1, cy - 3, 5, BRONZE_L); disc(cx, cy - 3, 3, (60, 40, 24))
    put(cx - 7, cy - 4, BRONZE); put(cx + 7, cy - 4, BRONZE)  # handles
    for dx in (-1, 0, 1):
        put(cx + dx, cy - 5, RED); put(cx + dx, cy - 4, (90, 60, 30))
    for i, (sx, sy) in enumerate([(0, -8), (1, -10), (0, -12), (-1, -14), (0, -16), (1, -18), (2, -20)]):
        put(cx + sx, cy + sy, SMOKE)
        if i % 2:
            put(cx + sx + 1, cy + sy, (200, 200, 206))


def stone_pillar(x, y_top, y_bot, w=12, lotus=True, couplet=True):
    ellipse_shade(x + w // 2 + 3, y_bot, w, 3, 0.7)
    rect(x, y_top, x + w, y_bot, STONE); rect(x, y_top, x + 2, y_bot, STONE_L)
    rect(x + w - 2, y_top, x + w, y_bot, STONE_D)
    rect(x - 1, y_top, x + w + 1, y_top + 3, STONE_L)  # cap
    if couplet:
        rect(x + 3, y_top + 6, x + w - 3, y_bot - 4, STONE_L)
        for yy in range(y_top + 8, y_bot - 6, 4):
            rect(x + 4, yy, x + w - 4, yy + 2, INK)
    if lotus:
        disc(x + w // 2, y_top - 4, 3, STONE_L); put(x + w // 2, y_top - 8, STONE_L)
        put(x + w // 2 - 1, y_top - 7, STONE_L); put(x + w // 2 + 1, y_top - 7, STONE_L)


# ─── Scene (v2: layout from user's hand-drawn site plan) ─────────────────────
def hip_roof_v(x0, y0, x1, y1, ridge_x, inset, gable=True):
    """Top-down 3/4 roof with ridge running north-south (vertical on map)."""
    for y in range(y0, y1):
        for x in range(x0, x1):
            if x < ridge_x:
                t = (x - x0) / max(1, ridge_x - x0)
                face = 'N' if y < y0 + inset * t else 'S' if y > y1 - inset * t else 'W'
            else:
                t = (x1 - x) / max(1, x1 - ridge_x)
                face = 'N' if y < y0 + inset * t else 'S' if y > y1 - inset * t else 'E'
            c = {'W': TILE_L, 'E': TILE, 'N': TILE_D, 'S': TILE_D}[face]
            col = (x - x0) // 3
            if (x - x0) % 3 == 0:
                c = tuple(int(v * 0.82) for v in c)
            elif (y + col * 2) % 5 == 0:
                c = tuple(int(v * 0.9) for v in c)
            put(x, y, c)
    rect(ridge_x - 1, y0 + inset, ridge_x + 2, y1 - inset, STONE)
    rect(ridge_x - 1, y0 + inset, ridge_x, y1 - inset, STONE_L)
    for (ax, ay, bx, by) in [(x0, y0, ridge_x, y0 + inset), (x1 - 1, y0, ridge_x, y0 + inset),
                             (x0, y1 - 1, ridge_x, y1 - inset), (x1 - 1, y1 - 1, ridge_x, y1 - inset)]:
        line(ax, ay, bx, by, STONE)
    if gable:  # small grey gable triangles at both ridge ends (hip-and-gable roof)
        for gy, d in ((y0 + inset, 1), (y1 - inset, -1)):
            for k in range(8):
                rect(ridge_x - 8 + k, gy + d * k, ridge_x + 9 - k, gy + d * k + 1, STONE_L if k % 3 else STONE)
            put(ridge_x, gy - d * 2, GOLD)  # ridge-end finial
    rect(x1 - 2, y0, x1, y1, TILE_DD); rect(x0, y1 - 2, x1, y1, TILE_DD)
    for (cx, cy, dx, dy) in [(x0, y0, -1, -1), (x1 - 1, y0, 1, -1), (x0, y1 - 1, -1, 1), (x1 - 1, y1 - 1, 1, 1)]:
        put(cx + dx, cy, STONE); put(cx + 2 * dx, cy - 1, STONE); put(cx + 2 * dx, cy - 2, STONE_L)  # dragon tips


def water_jar_pond(x0, y0, x1, y1):
    """'Ang nuoc + ca': stone basin with fish and a big glazed water jar."""
    ellipse_shade((x0 + x1) // 2 - 4, y1 + 2, (x1 - x0) // 2 + 4, 5, 0.7)
    rect(x0, y0, x1, y1, STONE); rect(x0, y0, x1, y0 + 2, STONE_L); rect(x0, y1 - 2, x1, y1, STONE_D)
    rect(x0 + 4, y0 + 4, x1 - 4, y1 - 6, WATER)
    for _ in range(30):
        put(rng.randint(x0 + 4, x1 - 5), rng.randint(y0 + 4, y1 - 7), WATER_L)
    for (fx, fy) in [(x0 + 10, y0 + 12), (x0 + 22, y0 + 30), (x0 + 14, y0 + 44), (x0 + 30, y0 + 18)]:
        rect(fx, fy, fx + 4, fy + 2, (240, 120, 40)); put(fx + 4, fy, (250, 170, 80))
    disc(x0 + 14, y0 - 8, 10, (90, 70, 56)); disc(x0 + 13, y0 - 9, 8, (128, 96, 70))
    disc(x0 + 14, y0 - 8, 6, WATER); put(x0 + 11, y0 - 11, WATER_L)
    # lily pads
    for (lx, ly) in [(x1 - 12, y0 + 10), (x1 - 10, y1 - 16)]:
        disc(lx, ly, 3, G_M); put(lx, ly, FLOWER_R)


def joss_furnace(cx, base_y):
    """'Hoa vang': small two-tier pagoda-shaped furnace (seen at the fence corner)."""
    ellipse_shade(cx + 5, base_y + 2, 20, 5, 0.66)
    wall_face(cx - 12, base_y - 20, cx + 12, base_y, STONE_L, STONE)
    rect(cx - 5, base_y - 14, cx + 5, base_y - 4, INK)
    rect(cx - 3, base_y - 8, cx + 3, base_y - 4, (240, 120, 30)); put(cx, base_y - 10, (250, 200, 60))
    hip_roof(cx - 20, base_y - 34, cx + 20, base_y - 20, base_y - 28, 8)
    wall_face(cx - 8, base_y - 44, cx + 8, base_y - 34, STONE_L, STONE)
    hip_roof(cx - 14, base_y - 56, cx + 14, base_y - 44, base_y - 51, 6)
    disc(cx, base_y - 58, 2, STONE_L); put(cx, base_y - 61, GOLD)
    put(cx + 2, base_y - 66, SMOKE); put(cx + 1, base_y - 70, SMOKE); put(cx + 3, base_y - 74, SMOKE)


def stone_benches(x0, x1, y):
    """Row of stone benches along the temple's gable wall, facing the gate."""
    for x in range(x0, x1, 30):
        ellipse_shade(x + 14, y + 10, 14, 3, 0.7)
        rect(x + 2, y + 4, x + 6, y + 9, STONE_D); rect(x + 20, y + 4, x + 24, y + 9, STONE_D)  # legs
        rect(x, y, x + 26, y + 5, STONE); rect(x, y, x + 26, y + 1, STONE_L)  # slab
        rect(x + 26, y - 2, x + 30, y + 9, BRICK_D); rect(x + 26, y - 2, x + 30, y - 1, BRICK_L)  # brick block


def shade_net(x0, y0, x1, y1):
    """Green shade net stretched over the trellis."""
    for y in range(y0, y1):
        for x in range(x0, x1):
            if (x + y) % 3 == 0:
                r, g, b = px[y][x]
                px[y][x] = ((r + 30) // 2, (g + 110) // 2, (b + 70) // 2)
            elif (x - y) % 4 == 0:
                put(x, y, (34, 96, 70))


def draw():
    noise_rect(0, 0, W, H, G_D, [G_DD, G_M], 0.2)
    # Road in front of the gate (bottom)
    noise_rect(0, 730, W, H, ROAD, [ROAD_D, ROAD_L], 0.1)
    rect(0, 730, W, 732, ROAD_D)

    CX0, CY0, CX1, CY1 = 40, 40, 536, 702
    for y in range(CY0, CY1):
        for x in range(CX0, CX1):
            c = BRICK
            if y % 12 == 0 or x % 12 == 0:
                c = BRICK_D
            elif (x % 12 == 1 or y % 12 == 1) and rng.random() < 0.5:
                c = BRICK_L
            elif rng.random() < 0.04:
                c = BRICK_L
            px[y][x] = c
    noise_rect(CX0, CY0, CX0 + 30, CY1 - 160, G_M, [G_D, G_L], 0.3)  # left garden strip
    for (x0, y0, x1, y1) in [(CX0 - 8, CY0 - 8, CX1 + 8, CY0), (CX0 - 8, CY0 - 8, CX0, CY1),
                             (CX1, CY0 - 8, CX1 + 8, CY1)]:
        rect(x0, y0, x1, y1, WALL_Y); outline(x0, y0, x1, y1, WALL_Y_D)
    for y in range(CY0, CY1, 36):  # grey posts on the yellow side wall
        rect(CX0 - 9, y, CX0 + 1, y + 6, STONE); rect(CX0 - 9, y, CX0 + 1, y + 1, STONE_L)

    # Kitchen (bep) along the back wall, facing south
    ellipse_shade(270, 182, 180, 9, 0.7)
    wall_face(92, 150, 448, 178)
    for x in range(110, 440, 40):
        door(x, 158, 8, 14)
    hip_roof(84, 56, 456, 152, 92, 26, TILE_OLD, TILE_OLD_D, TILE)

    # Main temple: ridge north-south, gable end faces the gate (south),
    # facade + porch face east toward the water jar & fish basin.
    ellipse_shade(240, 522, 150, 12, 0.66)
    ellipse_shade(372, 360, 14, 150, 0.7)
    # east porch (hien): brick floor, round grey columns, 3 double doors
    rect(330, 214, 366, 500, (214, 128, 96))
    for y in range(214, 500, 12):
        rect(330, y, 366, y + 1, BRICK_D)
    rect(326, 236, 330, 478, CREAM_D)  # facade wall edge under the eave
    for i, dy in enumerate((262, 340, 418)):
        rect(322, dy, 330, dy + 34, DOOR); rect(322, dy + 16, 330, dy + 18, DOOR_D)
        put(325, dy + 14, GOLD); put(325, dy + 20, GOLD)
    rect(366, 214, 372, 500, STONE); rect(366, 214, 367, 500, STONE_L)  # porch step
    # south gable wall (visible in 3/4 view): cream, one red window
    wall_face(96, 478, 330, 510)
    rect(198, 486, 222, 500, DOOR); rect(209, 486, 211, 500, DOOR_D)
    hip_roof_v(84, 196, 362, 484, 210, 46)
    for y in (230, 300, 380, 460):  # porch columns peeking from under the eave
        disc(356, y, 3, STONE); put(355, y - 1, STONE_L)
    # dragon pair + pearl on the ridge
    disc(210, 340, 4, GOLD); disc(209, 339, 2, GOLD_L)
    for d in (-1, 1):
        for k in range(12):
            put(210, 340 + d * (7 + k), STONE_DD if k % 2 else STONE_L)

    # Water jar + fish basin against the east wall, facing the temple facade
    water_jar_pond(486, 300, 530, 372)

    # Joss-paper furnace (hoa vang): mini pagoda close to the temple's south-west corner
    joss_furnace(112, 600)

    # Stone bench row along the gable wall, facing the gate
    stone_benches(100, 320, 530)

    # Trellis near the temple's south-east corner (seen in photos)
    for x in range(384, 448, 16):
        line(x, 470, x, 540, STONE_D)
    for y in range(470, 548, 12):
        line(384, y, 432, y, STONE_D)
    for _ in range(60):
        put(rng.randint(384, 434), rng.randint(470, 540), rng.choice([G_M, G_L, G_D]))
    shade_net(380, 476, 470, 540)

    for (bx, by) in [(400, 260), (400, 420), (470, 600)]:
        bonsai(bx, by)

    # Big tree + two areca palms near the front fence (from photos)
    # Big longan-like tree between temple and fence, canopy spilling over the wall
    tree(200, 640, 58)
    # Three areca palms just left of the gate
    palm(352, 664, 26)
    palm(322, 630, 30)
    palm(360, 600, 28)

    for (tx, ty, r) in [(60, 14, 26), (200, 10, 24), (400, 14, 28), (540, 20, 26), (566, 200, 24),
                        (566, 480, 24), (14, 260, 24), (14, 560, 22)]:
        tree(tx, ty, r, shadow=False)

    # Front fence with painted panels
    FY0, FY1 = 702, 730
    rect(CX0 - 8, FY0 - 4, CX1 + 8, FY0, STONE_L)
    rect(CX0 - 8, FY0, CX1 + 8, FY1, STONE)
    rect(CX0 - 8, FY1 - 2, CX1 + 8, FY1, STONE_D)
    kinds = ['village', 'flowers', 'hills', 'flowers', 'waterfall']
    for i, x in enumerate(range(CX0, 330, 64)):
        panel_painting(x + 4, FY0 + 3, x + 60, FY1 - 3, kinds[i % len(kinds)])
    # rounded corner where the front fence meets the side wall
    for y in range(FY0 - 16, FY1):
        for x in range(CX0 - 8, CX0 + 12):
            dx, dy = x - (CX0 + 12), y - (FY0 - 16)
            if dx * dx + dy * dy > 20 * 20 and x < CX0 + 12 and y < FY0 + 4:
                put(x, y, G_D)
    for k in range(0, 90, 3):
        a = math.radians(90 + k)
        put(int(CX0 + 12 + math.cos(a) * 20), int(FY0 - 16 + math.sin(a) * 20) + 16, STONE_L)
    stone_pillar(338, 688, FY1)
    rect(352, 694, 376, FY1 - 2, STONE_L); outline(352, 694, 376, FY1 - 2, STONE_D)
    for k in range(10):
        put(363 + int(math.sin(k * 0.6) * 3), 698 + k * 2, STONE_D)

    # Gate (two-tier roof, sign) near bottom-right
    GX0, GX1 = 378, 500
    ellipse_shade(446, FY1 + 4, 70, 6, 0.7)
    stone_pillar(GX0 + 2, 676, FY1, 14, lotus=False)
    stone_pillar(GX1 - 16, 676, FY1, 14, lotus=False)
    rect(GX0 + 16, 684, GX1 - 16, FY1, (70, 60, 50))
    for x in range(GX0 + 17, GX1 - 16, 4):
        rect(x, 686, x + 1, FY1, GOLD_D)
    rect(GX0 + 16, 688, GX1 - 16, 689, GOLD); rect(GX0 + 16, 712, GX1 - 16, 713, GOLD)
    hip_roof(GX0 - 10, 662, GX1 + 10, 678, 668, 10)
    rect(GX0 + 10, 650, GX1 - 10, 662, STONE)
    rect(GX0 + 16, 652, GX1 - 16, 660, INK)
    text(GX0 + 31, 654, "NHA THO HO PHAN", GOLD)
    hip_roof(GX0 + 2, 632, GX1 - 2, 652, 640, 10)
    disc((GX0 + GX1) // 2, 636, 3, GOLD)
    stone_pillar(GX1 + 4, 692, FY1, 10)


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
    save_png(os.path.join(out, 'khuon-vien-draft-v4.png'))
    save_png(os.path.join(out, 'khuon-vien-draft-v4@2x.png'), 2)
    print('ok')
