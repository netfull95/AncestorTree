"""
@project AncestorTree
@file docs/04-build/game-art/draw_mat_dung.py
@description Side elevation of the whole temple grounds as seen from the road (south).
             Horizontal positions match the top-down site plan (draw_khuon_vien.py v0.3).
             Reuses drawing helpers from draw_cong.py.
@version 0.2.0
@updated 2026-12-01
"""

import math
import os
import random
import sys

import draw_cong as dc

dc.W, dc.H, dc.G = 576, 300, 272
dc.px = [[(0, 0, 0)] * dc.W for _ in range(dc.H)]
W, H, G = dc.W, dc.H, dc.G
rng = random.Random(11)
put, rect, disc, line, outline = dc.put, dc.rect, dc.disc, dc.line, dc.outline

CREAM = (238, 224, 190); CREAM_D = (206, 188, 148)
DOOR = (150, 52, 40); DOOR_D = (110, 36, 28)
TILE_OLD = (190, 96, 66); TILE_OLD_D = (150, 70, 50)
TRUNK = (110, 84, 56); TRUNK_D = (80, 60, 40); PALM_TRUNK = (150, 140, 120)
NET = (40, 110, 80)
WATER = (52, 112, 190); SKY = (110, 170, 222)


def tile_area(x0, x1, top_fn, eave_fn, base=dc.TILE, dark=dc.TILE_D, light=dc.TILE_L):
    for x in range(x0, x1):
        t0, e0 = int(top_fn(x)), int(eave_fn(x))
        for y in range(t0, e0):
            c = light if y - t0 < 2 else base
            if (y - t0) % 3 == 0 or (x + ((y - t0) // 3) * 3) % 6 == 0:
                c = dark
            put(x, y, c)
        rect(x, e0, x + 1, e0 + 3, dc.PLASTER); rect(x, e0 + 3, x + 1, e0 + 5, dc.PLASTER_D)


def scroll(cx, cy, d, size=8):
    """Upturned dragon-scroll ornament at a roof corner."""
    for k in range(size * 2):
        a = k / (size * 2) * math.pi * 1.6
        put(cx + d * (k * 0.45) - d * math.sin(a) * 2, cy - k * 0.55, dc.ST_D)
        put(cx + d * (k * 0.45) - d * math.sin(a) * 2, cy - k * 0.55 - 1, dc.ST_L)
    disc(cx + d * size * 0.9, cy - size * 1.1, 2.5, dc.ST_D); put(cx + d * size * 0.9, cy - size * 1.1, dc.ST_L)


def canopy(cx, cy, r):
    blobs = [(cx + rng.uniform(-r * 0.6, r * 0.6), cy + rng.uniform(-r * 0.45, r * 0.45), r * rng.uniform(0.4, 0.65))
             for _ in range(11)]
    for bx, by, br in blobs:
        disc(bx, by, br, dc.G_D)
    for bx, by, br in blobs:
        disc(bx - br * 0.2, by - br * 0.25, br * 0.7, dc.G_M)
    for bx, by, br in blobs:
        disc(bx - br * 0.4, by - br * 0.45, br * 0.3, dc.G_L)


def palm(x, top, lean=0):
    for y in range(top, G):
        t = (G - y) / (G - top)
        xx = x + lean * t * t
        rect(int(xx) - 1, y, int(xx) + 2, y + 1, PALM_TRUNK if y % 6 else (120, 112, 96))
    xx = x + lean
    for k in range(9):
        a = math.pi + k / 8 * math.pi + rng.uniform(-0.1, 0.1)
        for i in range(26):
            droop = (i / 26) ** 2 * 10
            px_, py_ = xx + math.cos(a) * i, top + math.sin(a) * i * 0.6 + droop
            put(px_, py_, dc.G_D)
            for j in (1, 2, 3):
                put(px_, py_ + j, dc.G_M if j < 3 else dc.G_D)
    disc(xx, top + 4, 3, (200, 180, 110))  # areca nut bunch


def draw():
    for y in range(G):
        t = y / G
        rect(0, y, W, y + 1, tuple(int(dc.SKY_T[i] * (1 - t) + dc.SKY_B[i] * t) for i in range(3)))
    for (cx, cy, r) in [(80, 40, 16), (100, 34, 12), (440, 30, 18), (470, 40, 14), (300, 60, 10)]:
        disc(cx, cy + 3, r, dc.CLOUD_D); disc(cx, cy, r, dc.CLOUD)

    # distant tree line
    for x in range(-10, W + 20, 26):
        r = rng.randint(16, 26)
        disc(x, 196 - rng.randint(0, 16), r, (52, 104, 64)); disc(x - 4, 190 - rng.randint(0, 16), r * 0.6, (74, 132, 76))

    # Kitchen (back) — long, older roof
    rect(84, 200, 456, G, CREAM_D)
    tile_area(76, 464, lambda x: 170 + max(0, abs(x - 270) - 150) * 0.2, lambda x: 200, TILE_OLD, TILE_OLD_D, dc.TILE)

    # Trellis with green shade net (between temple and the east side)
    for x in (384, 416, 448, 470):
        rect(x, 196, x + 2, G, dc.ST_D)
    rect(380, 196, 474, 198, dc.ST_D)
    for x in range(380, 474):
        sag = int(6 * math.sin((x - 380) / 94 * math.pi))
        for y in range(198, 206 + sag):
            if (x + y) % 2 == 0:
                put(x, y, NET)

    # Main temple — gable end facing the road, porch on the right (east)
    rect(96, 196, 330, G, CREAM); rect(96, 196, 330, 202, CREAM_D)
    rect(96, G - 5, 330, G, dc.ST_D)
    rect(202, 222, 220, 246, DOOR); rect(210, 222, 212, 246, DOOR_D); outline(200, 220, 222, 248, CREAM_D)  # side window
    rect(330, 214, 366, G - 2, (214, 128, 96))                                     # porch floor (seen edge-on)
    for cx in (336, 358):
        rect(cx - 3, 200, cx + 3, G - 2, dc.ST_DD); rect(cx - 3, 200, cx - 1, G - 2, dc.ST_D)  # round columns
    rect(342, 206, 352, G - 2, DOOR)                                                # glimpse of a facade door
    # hip-and-gable roof
    apex, base_y, half = 210, 150, 52
    tile_area(80, 376, lambda x: base_y + max(0, abs(x - apex) - half) * 0.26,
              lambda x: 194 - (max(0, abs(x - apex) - 118) ** 2) * 0.01)
    for y in range(104, base_y + 1):  # grey gable triangle
        w = int((y - 104) / (base_y - 104) * half)
        rect(apex - w, y, apex + w + 1, y + 1, dc.ST_L)
        put(apex - w, y, dc.ST_D); put(apex + w, y, dc.ST_D)
    rect(apex - w, base_y, apex + w + 1, base_y + 3, dc.ST)
    rect(apex - 8, 126, apex + 8, 136, (232, 196, 80)); outline(apex - 8, 126, apex + 8, 136, dc.GOLD_D)  # plaque
    for i in range(3):
        rect(apex - 5 + i * 4, 129, apex - 3 + i * 4, 133, (150, 40, 30))
    rect(apex - 3, 140, apex + 3, 144, dc.ST_D)  # vent
    rect(apex - 2, 94, apex + 3, 106, dc.ST); rect(apex - 4, 92, apex + 5, 95, dc.ST_L)  # ridge-end post
    scroll(80, 194, -1, 9); scroll(375, 194, 1, 9)

    # Joss-paper furnace: mini two-tier pagoda near the temple, peeking above the fence
    fx = 112
    rect(fx - 11, 216, fx + 11, G, dc.ST_L); rect(fx - 7, 226, fx + 7, 244, dc.INK)
    rect(fx - 4, 236, fx + 4, 244, (240, 120, 30))
    tile_area(fx - 19, fx + 19, lambda x: 206, lambda x: 216 - (max(0, abs(x - fx) - 12) ** 2) * 0.04)
    rect(fx - 7, 190, fx + 7, 206, dc.ST_L)
    tile_area(fx - 15, fx + 15, lambda x: 182, lambda x: 190 - (max(0, abs(x - fx) - 9) ** 2) * 0.05)
    disc(fx, 178, 2, dc.ST_L); put(fx, 174, dc.GOLD)

    # Big tree in front of the temple's gable, canopy over the fence
    for i in range(3):
        line(160 + i * 4, G, 152 + i * 10, 190, TRUNK)
        line(161 + i * 4, G, 153 + i * 10, 190, TRUNK_D)
    canopy(158, 172, 58)

    # Areca palms beside the gate
    palm(322, 92, -6); palm(352, 104, 4); palm(360, 120, 8)

    # Front fence with painted panels (left of gate)
    rect(32, 232, 340, G, dc.ST); rect(30, 228, 342, 233, dc.ST_L); rect(30, 232, 342, 233, dc.ST_D)
    kinds = ['village', 'flowers', 'hills', 'flowers', 'waterfall']
    for i, x in enumerate(range(40, 330, 60)):
        x0, x1 = x + 4, x + 56
        rect(x0, 238, x1, G - 6, dc.PANEL)
        for yy in range(241, G - 9):
            for xx in range(x0 + 3, x1 - 3):
                t = (yy - 241) / (G - 9 - 241)
                put(xx, yy, SKY if t < 0.45 else WATER if t > 0.65 else dc.G_M)
        if kinds[i] == 'flowers':
            for k in range(4):
                disc(x1 - 10 - k * 6, 248 + (k % 2) * 3, 2, (244, 192, 40))
        elif kinds[i] == 'waterfall':
            rect((x0 + x1) // 2 - 4, 244, (x0 + x1) // 2 + 4, G - 10, (190, 220, 240))
        elif kinds[i] == 'village':
            disc(x0 + 12, 248, 6, dc.G_D); rect(x0 + 24, 250, x0 + 38, 256, dc.TILE)
        outline(x0, 238, x1, G - 6, dc.ST_D)

    # Lotus pillar + phoenix wing beside the gate
    rect(338, 214, 352, G, dc.ST); rect(336, 210, 354, 214, dc.ST_L)
    for k in range(3):
        line(345, 210, 342 + k * 3, 192, dc.ST_LL)
    rect(352, 224, 378, G, dc.ST); rect(356, 230, 374, G - 4, dc.ST_L)
    line(362, 252, 364, 236, dc.ST_D); disc(364, 236, 2, dc.ST_D)

    # Gate (simplified at this scale; see cong-draft for detail)
    rect(378, 196, 394, G, dc.ST); rect(484, 196, 500, G, dc.ST)
    rect(381, 204, 391, G - 6, dc.PANEL); rect(487, 204, 497, G - 6, dc.PANEL)
    for y in range(208, G - 8, 6):
        rect(384, y, 388, y + 3, dc.NAVY); rect(490, y, 494, y + 3, dc.NAVY)
    rect(394, 210, 484, G, (60, 74, 58))
    for x in range(396, 484, 4):
        rect(x, 222, x + 1, G, dc.GOLD_D); put(x, 221, dc.GOLD_L)
    rect(394, 230, 484, 231, dc.GOLD); rect(394, 256, 484, 257, dc.GOLD)
    tile_area(368, 510, lambda x: 186, lambda x: 196 - (max(0, abs(x - 439) - 52) ** 2) * 0.03)
    rect(390, 170, 488, 186, dc.ST_L)
    rect(408, 173, 470, 183, dc.INK); dc.text(410, 176, "NHA THO HO PHAN", dc.GOLD)
    tile_area(380, 498, lambda x: 158, lambda x: 168 - (max(0, abs(x - 439) - 42) ** 2) * 0.03)
    rect(392, 152, 486, 158, dc.ST)
    disc(439, 148, 4, dc.GOLD); put(438, 147, dc.GOLD_L)
    scroll(368, 194, -1, 6); scroll(509, 194, 1, 6); scroll(380, 166, -1, 5); scroll(497, 166, 1, 5)
    rect(500, 232, 546, G, dc.ST); rect(500, 228, 548, 233, dc.ST_L)  # short fence right of gate

    # Road
    rect(0, G, W, H, dc.GROUND)
    for _ in range(140):
        put(rng.randint(0, W), rng.randint(G + 1, H), dc.GROUND_D)
    rect(0, G, W, G + 1, dc.GROUND_D)


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
    draw()
    dc.save_png(os.path.join(out, 'mat-dung-draft-v2.png'))
    dc.save_png(os.path.join(out, 'mat-dung-draft-v2@2x.png'), 2)
    print('ok')
